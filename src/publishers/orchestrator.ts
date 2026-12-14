import { File } from 'expo-file-system';
import type { LocalPostHubDb } from '@/storage/localDatabase';
import type { CredentialStore } from '@/storage/credentialStore';
import type { PostItem, SocialPlatform } from '@/types/index';
import { publishToLinkedIn } from '@/publishers/linkedin';
import { publishToX } from '@/publishers/twitter';
import { publishToFacebook, publishToInstagram } from '@/publishers/meta';
import { publishToSubstack } from '@/publishers/substack';

export function computeOverallPostStatus(
  platforms: SocialPlatform[],
  channelStates: Partial<Record<SocialPlatform, string>>
): string {
  if (platforms.length === 0) return 'FAILED';
  const terminalOk = new Set(['PUBLISHED', 'DRAFT_CREATED']);
  let okCount = 0;
  let draftOnlyCount = 0;
  let failedCount = 0;

  for (const p of platforms) {
    const st = channelStates[p] || 'FAILED';
    if (st === 'PUBLISHED') okCount += 1;
    else if (st === 'DRAFT_CREATED') {
      okCount += 1;
      draftOnlyCount += 1;
    } else if (!terminalOk.has(st)) {
      failedCount += 1;
    }
  }

  if (failedCount === 0 && draftOnlyCount === platforms.length) return 'DRAFT_CREATED';
  if (failedCount === 0) return 'PUBLISHED';
  if (okCount > 0) return 'PARTIALLY_PUBLISHED';
  return 'FAILED';
}

async function readLocalImageBytes(localUri?: string): Promise<Uint8Array | null> {
  if (!localUri || !localUri.startsWith('file://')) return null;
  try {
    const file = new File(localUri);
    if (!file.exists) return null;
    return await file.bytes();
  } catch {
    return null;
  }
}

export class PublishOrchestrator {
  constructor(
    private readonly db: LocalPostHubDb,
    private readonly credStore: CredentialStore
  ) {}

  async publishPost(postId: string, onlyUnpublished = false): Promise<PostItem> {
    const post = this.db.getPost(postId);
    if (!post) throw new Error(`Post ${postId} not found.`);
    const creds = await this.credStore.load();
    const appSettings = this.db.getAppSettings();

    const platforms = post.platforms ?? [];
    const localUri = post.mediaUrls?.find((u) => u.startsWith('file://'));
    const publicUrl = post.image_url?.startsWith('https://') ? post.image_url : undefined;
    const imageBytes = await readLocalImageBytes(localUri);

    const channelStates: Partial<Record<SocialPlatform, string>> = {
      ...(post.channel_states ?? {}),
    };
    const channelErrors: Partial<Record<SocialPlatform, string>> = {
      ...(post.channel_errors ?? {}),
    };
    const channelIds: Record<string, string> = {};
    let permalink = post.permalink ?? undefined;

    await Promise.all(
      platforms.map(async (platform) => {
        if (onlyUnpublished && channelStates[platform] === 'PUBLISHED') {
          return;
        }
        try {
          if (platform === 'linkedin') {
            const res = await publishToLinkedIn({
              creds,
              text: post.post_text || post.content || '',
              imageBytes,
            });
            channelStates.linkedin = 'PUBLISHED';
            delete channelErrors.linkedin;
            channelIds.linkedin_post_id = res.id;
            if (res.refreshedAccessToken) {
              await this.credStore.save({
                linkedin_access_token: res.refreshedAccessToken,
                ...(res.refreshedRefreshToken
                  ? { linkedin_refresh_token: res.refreshedRefreshToken }
                  : {}),
              });
            }
          } else if (platform === 'twitter') {
            const res = await publishToX({
              creds,
              text: post.x_post_text || post.post_text || '',
              imageBytes,
            });
            channelStates.twitter = 'PUBLISHED';
            delete channelErrors.twitter;
            channelIds.x_post_id = res.id;
            if (res.refreshedAccessToken) {
              await this.credStore.save({
                x_oauth2_access_token: res.refreshedAccessToken,
                ...(res.refreshedRefreshToken
                  ? { x_oauth2_refresh_token: res.refreshedRefreshToken }
                  : {}),
              });
            }
          } else if (platform === 'facebook') {
            const res = await publishToFacebook({
              creds,
              text: post.facebook_post || post.post_text || '',
              localImageUri: localUri,
            });
            channelStates.facebook = 'PUBLISHED';
            delete channelErrors.facebook;
            channelIds.facebook_post_id = res.id;
          } else if (platform === 'instagram') {
            const res = await publishToInstagram({
              creds,
              appSettings,
              caption: post.instagram_caption || post.post_text || '',
              publicImageUrl: publicUrl,
              localImageUri: localUri,
            });
            channelStates.instagram = 'PUBLISHED';
            delete channelErrors.instagram;
            channelIds.instagram_post_id = res.id;
          } else if (platform === 'substack') {
            const res = await publishToSubstack({
              creds,
              headline: post.headline,
              article: post.substack_article ?? post.post_text ?? '',
              existingSubstackPostId: post.substack_post_id,
            });
            channelStates.substack = res.status;
            delete channelErrors.substack;
            channelIds.substack_post_id = res.draftId;
            channelIds.substack_url = res.url;
            if (res.updatedCookie) {
              await this.credStore.save({ substack_session_cookie: res.updatedCookie });
            }
            permalink = res.url;
          }
        } catch (err) {
          channelStates[platform] = 'FAILED';
          channelErrors[platform] = err instanceof Error ? err.message : String(err);
        }
      })
    );

    const overallStatus = computeOverallPostStatus(platforms, channelStates);
    const errorSummary = Object.entries(channelErrors)
      .filter(([, v]) => Boolean(v))
      .map(([k, v]) => `${k}: ${v}`)
      .join(' | ');

    const updated = this.db.updatePost(postId, {
      status: overallStatus,
      channel_states: channelStates,
      channel_errors: channelErrors,
      channel_ids: channelIds,
      permalink: permalink ?? null,
      error: errorSummary || null,
    });

    this.db.addNotification({
      id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      event_type: overallStatus === 'FAILED' ? 'PUBLISH_FAILED' : 'PUBLISH_COMPLETE',
      title:
        overallStatus === 'PUBLISHED'
          ? 'Published Successfully'
          : overallStatus === 'DRAFT_CREATED'
            ? 'Substack Draft Created'
            : overallStatus === 'PARTIALLY_PUBLISHED'
              ? 'Partially Published'
              : 'Publishing Failed',
      message: errorSummary || `Post processed across ${platforms.join(', ')}.`,
      post_id: postId,
      status: overallStatus,
      error: errorSummary || undefined,
    });

    return updated!;
  }
}
