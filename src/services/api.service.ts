import * as Crypto from 'expo-crypto';
import type {
  AnalyticsData,
  MetaPageOption,
  NotificationItem,
  OAuthExchangeResponse,
  OAuthStartResponse,
  PostItem,
  QueueItem,
  ScheduleConfig,
  SocialPlatform,
  SubstackArticlePayload,
  UserSettings,
} from '@/types/index';
import type { LocalPostHubDb } from '@/storage/localDatabase';
import {
  type CredentialStore,
  getConfiguredPlatforms,
  isMaskedSecret,
  maskCredentialsForUi,
} from '@/storage/credentialStore';
import type { PublishOrchestrator } from '@/publishers/orchestrator';
import type { ModelManager } from '@/models/modelManager';
import type { OnDeviceLlmEngine } from '@/engine/llmEngine';
import { discoverLinkedInProfile, verifyLinkedInHealth } from '@/publishers/linkedin';
import { discoverXProfile, verifyXHealth } from '@/publishers/twitter';
import { discoverMetaPages, upgradeMetaUserToken, verifyMetaHealth } from '@/publishers/meta';
import {
  completeSubstackReauth,
  discoverSubstack,
  startSubstackReauth,
  verifySubstackHealth,
} from '@/publishers/substack';
import { exchangeByoPkceCode, startByoPkceOAuth } from '@/publishers/oauthPkce';
import { fetchTopicArticles } from '@/pipeline/feedFetcher';
import { dedupeAndRankArticles, retrieveVoiceExamples } from '@/engine/localRag';
import { syncScheduledReminders, triggerLocalNotification } from '@/services/notification.service';

interface ServiceDeps {
  db: LocalPostHubDb;
  credStore: CredentialStore;
  orchestrator: PublishOrchestrator;
  modelManager: ModelManager;
  llmEngine: OnDeviceLlmEngine;
}

let _deps: ServiceDeps | null = null;

export function configureLocalServices(deps: ServiceDeps): void {
  _deps = deps;
}

function getDeps(): ServiceDeps {
  if (!_deps) {
    throw new Error('Local services are not initialized yet.');
  }
  return _deps;
}

export const ApiService = {
  async getPosts(limit = 20, lastKey?: string, status?: string): Promise<PostItem[]> {
    const { db } = getDeps();
    const offset = lastKey ? Number(lastKey) || 0 : 0;
    return db.listPosts({ limit, offset, status }).items;
  },

  async getPostsPage(
    limit = 20,
    lastKey?: string,
    status?: string
  ): Promise<{ items: PostItem[]; lastKey?: string }> {
    const { db } = getDeps();
    const offset = lastKey ? Number(lastKey) || 0 : 0;
    const res = db.listPosts({ limit, offset, status });
    return {
      items: res.items,
      lastKey: res.nextOffset !== undefined ? String(res.nextOffset) : undefined,
    };
  },

  async getPostById(postId: string): Promise<PostItem> {
    const { db } = getDeps();
    const post = db.getPost(postId);
    if (!post) throw new Error('Post not found');
    return post;
  },

  async retryPost(
    postId: string
  ): Promise<{ success: boolean; postId: string; retried_channels: string[] }> {
    const { orchestrator } = getDeps();
    const updated = await orchestrator.publishPost(postId, true);
    return {
      success: updated.status === 'PUBLISHED' || updated.status === 'DRAFT_CREATED',
      postId,
      retried_channels: updated.platforms ?? [],
    };
  },

  async getQueue(): Promise<QueueItem[]> {
    const { db } = getDeps();
    return db.getQueuePosts();
  },

  async approveQueueItem(postId: string): Promise<{ success: boolean }> {
    const { db, orchestrator } = getDeps();
    db.updatePost(postId, { status: 'APPROVED' });
    await orchestrator.publishPost(postId, false);
    return { success: true };
  },

  async rejectQueueItem(postId: string): Promise<{ success: boolean }> {
    const { db } = getDeps();
    db.updatePost(postId, { status: 'REJECTED' });
    return { success: true };
  },

  async updateQueueItem(
    postId: string,
    updates: Partial<{
      headline: string;
      content: string;
      post_text: string;
      x_post_text: string;
      facebook_post: string;
      instagram_caption: string;
      substack_article: string | SubstackArticlePayload;
      scheduledFor: string;
    }>
  ): Promise<{ success: boolean }> {
    const { db } = getDeps();
    db.updatePost(postId, {
      ...updates,
      post_text: updates.post_text ?? updates.content,
    });
    return { success: true };
  },

  async createPost(payload: {
    platforms: SocialPlatform[];
    content: string;
    contentByPlatform?: Partial<Record<SocialPlatform, string>>;
    headline?: string;
    substack_article?: string | SubstackArticlePayload;
    image_s3_key?: string;
    local_image_uri?: string;
    public_image_url?: string;
    publish_now?: boolean;
  }): Promise<{ success: boolean; postId: string; status: string }> {
    const { db, orchestrator } = getDeps();
    const postId = `post_${Crypto.randomUUID()}`;
    const status = payload.publish_now ? 'APPROVED' : 'AWAITING_APPROVAL';
    const localUri =
      payload.local_image_uri ||
      (payload.image_s3_key?.startsWith('file://') ? payload.image_s3_key : undefined);
    const publicUrl =
      payload.public_image_url ||
      (payload.image_s3_key?.startsWith('https://') ? payload.image_s3_key : undefined);

    db.createPost({
      post_id: postId,
      headline: payload.headline,
      status,
      post_text: payload.contentByPlatform?.linkedin || payload.content,
      x_post_text: payload.contentByPlatform?.twitter,
      facebook_post: payload.contentByPlatform?.facebook,
      instagram_caption: payload.contentByPlatform?.instagram,
      substack_article: payload.substack_article,
      local_image_uri: localUri,
      public_image_url: publicUrl,
      platforms: payload.platforms,
    });

    if (payload.publish_now) {
      const published = await orchestrator.publishPost(postId, false);
      return { success: true, postId, status: published.status };
    }
    return { success: true, postId, status };
  },

  async getSchedule(): Promise<ScheduleConfig> {
    const { db } = getDeps();
    return db.getSchedule();
  },

  async updateScheduleConfig(config: Partial<ScheduleConfig>): Promise<ScheduleConfig> {
    const { db } = getDeps();
    const schedule = db.saveSchedule(config);
    await syncScheduledReminders(schedule);
    return schedule;
  },

  async triggerPipeline(topic: string): Promise<{ postId: string }> {
    const { db, modelManager, llmEngine } = getDeps();
    const schedule = db.getSchedule();
    const customFeeds = db.listCustomFeeds();
    const fetched = await fetchTopicArticles({ topicKey: topic, customFeeds });
    const recentPosts = db.listPosts({ limit: 40, offset: 0 }).items;
    const pastHeadlines = recentPosts
      .map((p) => p.headline || p.topic_label || '')
      .filter(Boolean);
    const { articles: rankedArticles, dedupedCount } = dedupeAndRankArticles(
      fetched.articles,
      `${fetched.topicLabel} ${fetched.angle}`,
      pastHeadlines,
      5
    );
    const voiceExamples = retrieveVoiceExamples(
      `${fetched.topicLabel} ${fetched.angle}`,
      recentPosts,
      3
    );

    const active = modelManager.getActiveModel();
    if (active && !llmEngine.isLoaded()) {
      await llmEngine.loadModel(active.fileUri);
    }
    const prompt =
      rankedArticles.length > 0
        ? `Summarize and share key engineering takeaways on ${fetched.topicLabel} (${fetched.angle}).`
        : `Share practical insights on ${fetched.topicLabel}: ${fetched.angle}.`;

    const platforms = schedule.platforms?.length
      ? schedule.platforms
      : (['linkedin', 'twitter'] as SocialPlatform[]);
    const generated = await llmEngine.generateOmnichannelDraft({
      prompt,
      topic: fetched.topicLabel,
      platforms,
      sourceArticles: rankedArticles,
      voiceExamples,
    });

    const postId = `post_${Crypto.randomUUID()}`;
    db.createPost({
      post_id: postId,
      topic_key: topic,
      topic_label: fetched.topicLabel,
      headline: generated.substack_article?.title || rankedArticles[0]?.title || fetched.topicLabel,
      status: 'AWAITING_APPROVAL',
      post_text: generated.platforms.linkedin || prompt,
      x_post_text: generated.platforms.twitter,
      facebook_post: generated.platforms.facebook,
      instagram_caption: generated.platforms.instagram,
      substack_article: generated.substack_article ?? undefined,
      platforms,
    });
    const scoreText = generated.scorecard ? ` · Score ${generated.scorecard.overall_score}/100` : '';
    await triggerLocalNotification(
      'Draft Ready in Queue',
      `${fetched.topicLabel} generated locally${scoreText} (${dedupedCount} duplicates filtered).`
    );
    return { postId };
  },

  async getAnalytics(): Promise<AnalyticsData> {
    const { db } = getDeps();
    return db.getAnalytics();
  },

  async getSettings(opts?: { verify?: boolean } | boolean): Promise<UserSettings> {
    const verify = typeof opts === 'boolean' ? opts : Boolean(opts?.verify);
    const { db, credStore } = getDeps();
    const creds = await credStore.load();
    const appSettings = db.getAppSettings();
    const configuredPlatforms = getConfiguredPlatforms(creds);

    let credential_health: Record<string, 'valid' | 'expired' | 'missing'> | undefined;
    if (verify) {
      const [li, x, meta, sub] = await Promise.all([
        verifyLinkedInHealth(creds),
        verifyXHealth(creds),
        verifyMetaHealth(creds),
        verifySubstackHealth(creds),
      ]);
      credential_health = {
        linkedin: li,
        twitter: x,
        facebook: meta.facebook,
        instagram: meta.instagram,
        substack: sub,
      };
    }

    return {
      ...(maskCredentialsForUi(creds) as UserSettings),
      user_id: 'local',
      configuredPlatforms,
      connectedPlatforms: configuredPlatforms,
      credential_health,
      notifications: {
        queueAlerts: appSettings.queue_alerts,
        publishSuccess: appSettings.publish_success_alerts,
        weeklyReport: false,
      },
      is_pro: true,
      updated_at: appSettings.updated_at,
    };
  },

  async updateSettings(settings: Partial<UserSettings>): Promise<UserSettings> {
    const { credStore, db } = getDeps();
    if (settings.notifications) {
      db.updateAppSettings({
        queue_alerts: settings.notifications.queueAlerts,
        publish_success_alerts: settings.notifications.publishSuccess,
      });
    }
    await credStore.save(settings as Record<string, unknown>);
    return this.getSettings(false);
  },

  async startOAuth(
    platform: SocialPlatform | 'meta',
    redirectUri?: string,
    credentials?: {
      client_id?: string;
      client_secret?: string;
      consumer_key?: string;
      consumer_secret?: string;
    }
  ): Promise<OAuthStartResponse> {
    const { credStore } = getDeps();
    const mapped =
      platform === 'facebook' || platform === 'instagram' || platform === 'meta'
        ? 'meta'
        : platform === 'twitter'
          ? 'twitter'
          : 'linkedin';

    if (credentials) {
      const byoPatch: Record<string, string> = {};
      if (mapped === 'linkedin') {
        if (credentials.client_id?.trim()) byoPatch.linkedin_client_id = credentials.client_id.trim();
        if (credentials.client_secret?.trim()) byoPatch.linkedin_client_secret = credentials.client_secret.trim();
      } else if (mapped === 'twitter') {
        if (credentials.client_id?.trim()) byoPatch.x_client_id = credentials.client_id.trim();
        if (credentials.client_secret?.trim()) byoPatch.x_client_secret = credentials.client_secret.trim();
        if (credentials.consumer_key?.trim()) byoPatch.x_consumer_key = credentials.consumer_key.trim();
        if (credentials.consumer_secret?.trim()) byoPatch.x_consumer_key_secret = credentials.consumer_secret.trim();
      } else if (mapped === 'meta') {
        if (credentials.client_id?.trim()) byoPatch.facebook_app_id = credentials.client_id.trim();
        if (credentials.client_secret?.trim()) byoPatch.facebook_app_secret = credentials.client_secret.trim();
      }
      if (Object.keys(byoPatch).length > 0) {
        await credStore.save(byoPatch);
      }
    }

    const creds = await credStore.load();
    const clientId =
      credentials?.client_id?.trim() ||
      credentials?.consumer_key?.trim() ||
      (mapped === 'linkedin'
        ? creds.linkedin_client_id
        : mapped === 'twitter'
          ? creds.x_client_id || creds.x_consumer_key
          : creds.facebook_app_id);
    const clientSecret =
      credentials?.client_secret?.trim() ||
      credentials?.consumer_secret?.trim() ||
      (mapped === 'linkedin'
        ? creds.linkedin_client_secret
        : mapped === 'twitter'
          ? creds.x_client_secret || creds.x_consumer_key_secret
          : creds.facebook_app_secret);

    if (!clientId) {
      const msg = 'Provide your own OAuth Client ID (BYO App) or paste your access token directly.';
      return {
        available: false,
        reason: msg,
        message: msg,
      };
    }

    const session = await startByoPkceOAuth({
      platform: mapped,
      clientId,
      clientSecret,
      redirectUri,
    });
    return {
      available: true,
      mode: 'redirect',
      platform: mapped,
      auth_url: session.authUrl,
      state: session.state,
    };
  },

  async exchangeOAuth(params: {
    platform?: string;
    state: string;
    code?: string;
    oauth_token?: string;
    oauth_verifier?: string;
    pin?: string;
    redirect_uri?: string;
  }): Promise<OAuthExchangeResponse> {
    if (!params.code) {
      throw new Error('Authorization code missing.');
    }
    const { credStore } = getDeps();
    const exchanged = await exchangeByoPkceCode({ state: params.state, code: params.code });

    if (exchanged.platform === 'linkedin') {
      const profile = await discoverLinkedInProfile(exchanged.accessToken);
      await credStore.save({
        linkedin_access_token: exchanged.accessToken,
        linkedin_refresh_token: exchanged.refreshToken,
        linkedin_author_urn: profile.authorUrn,
      });
      return {
        success: true,
        platform: 'linkedin',
        discovered: profile,
        settings: await this.getSettings(false),
      };
    }

    if (exchanged.platform === 'twitter') {
      await credStore.save({
        x_oauth2_access_token: exchanged.accessToken,
        x_oauth2_refresh_token: exchanged.refreshToken,
      });
      const profile = await discoverXProfile(await credStore.load());
      if (profile.username) {
        await credStore.save({ x_username: profile.username });
      }
      return {
        success: true,
        platform: 'twitter',
        discovered: profile,
        settings: await this.getSettings(false),
      };
    }

    const existingCreds = await credStore.load();
    const pages = await discoverMetaPages(exchanged.accessToken);
    const first = pages[0];
    await credStore.save({
      meta_user_access_token: exchanged.accessToken,
      meta_pages: pages,
      meta_page_token_permanent: Boolean(existingCreds.facebook_app_secret),
      ...(first
        ? {
            facebook_access_token: first.access_token || exchanged.accessToken,
            facebook_page_id: first.id,
            instagram_account_id: first.instagram_id,
            instagram_access_token: first.instagram_id ? (first.access_token || exchanged.accessToken) : '',
          }
        : {}),
    });
    return {
      success: true,
      platform: 'meta',
      discovered: { pages_count: pages.length },
      pages,
      settings: await this.getSettings(false),
    };
  },

  async selectMetaPage(pageId: string): Promise<OAuthExchangeResponse> {
    const { credStore } = getDeps();
    const creds = await credStore.load();
    const page: MetaPageOption | undefined = creds.meta_pages?.find((p) => p.id === pageId);
    if (!page) throw new Error('Selected Facebook Page was not found.');
    await credStore.save({
      facebook_page_id: page.id,
      facebook_access_token: page.access_token || creds.meta_user_access_token,
      instagram_account_id: page.instagram_id || '',
      instagram_access_token: page.instagram_id ? (page.access_token || creds.meta_user_access_token || '') : '',
    });
    return {
      success: true,
      platform: 'meta',
      discovered: { page_id: page.id, page_name: page.name },
      settings: await this.getSettings(false),
    };
  },

  async discoverCredentials(params: {
    platform: string;
    token?: string;
    token_secret?: string;
    cookie?: string;
    consumer_key?: string;
    consumer_secret?: string;
  }): Promise<OAuthExchangeResponse> {
    if (isMaskedSecret(params.token) || isMaskedSecret(params.cookie)) {
      throw new Error('Paste a fresh token or cookie — masked placeholders cannot be verified.');
    }
    const { credStore } = getDeps();
    if (params.platform === 'linkedin' && params.token) {
      const profile = await discoverLinkedInProfile(params.token);
      await credStore.save({
        linkedin_access_token: params.token.trim(),
        linkedin_author_urn: profile.authorUrn,
      });
      return {
        success: true,
        platform: 'linkedin',
        discovered: profile,
        settings: await this.getSettings(false),
      };
    }
    if ((params.platform === 'meta' || params.platform === 'facebook' || params.platform === 'instagram') && params.token) {
      const curr = await credStore.load();
      const upgraded = await upgradeMetaUserToken({
        token: params.token,
        appId: curr.facebook_app_id,
        appSecret: curr.facebook_app_secret,
      });
      const pages = await discoverMetaPages(upgraded.accessToken);
      const first = pages[0];
      await credStore.save({
        meta_user_access_token: upgraded.accessToken,
        meta_pages: pages,
        meta_page_token_permanent: upgraded.isLongLived,
        ...(first
          ? {
              facebook_access_token: first.access_token || upgraded.accessToken,
              facebook_page_id: first.id,
              instagram_account_id: first.instagram_id,
              instagram_access_token: first.instagram_id ? (first.access_token || upgraded.accessToken) : '',
            }
          : {}),
      });
      return {
        success: true,
        platform: 'meta',
        discovered: { pages_count: pages.length },
        pages,
        settings: await this.getSettings(false),
      };
    }
    if (params.platform === 'twitter') {
      const patch =
        params.consumer_key && params.consumer_secret && params.token && params.token_secret
          ? {
              x_consumer_key: params.consumer_key.trim(),
              x_consumer_key_secret: params.consumer_secret.trim(),
              x_access_token: params.token.trim(),
              x_access_token_secret: params.token_secret.trim(),
            }
          : { x_oauth2_access_token: params.token?.trim() };
      await credStore.save(patch);
      const profile = await discoverXProfile(await credStore.load());
      if (profile.username) await credStore.save({ x_username: profile.username });
      return {
        success: true,
        platform: 'twitter',
        discovered: profile,
        settings: await this.getSettings(false),
      };
    }
    if (params.platform === 'substack' && params.cookie) {
      const discovered = await discoverSubstack(params.cookie);
      await credStore.save({
        substack_session_cookie: discovered.cookie,
        substack_connect_sid: discovered.connectSid,
        substack_user_agent: discovered.userAgent,
        substack_publication_id: discovered.publicationId,
        substack_publication_url: discovered.publicationUrl,
      });
      return {
        success: true,
        platform: 'substack',
        discovered,
        settings: await this.getSettings(false),
      };
    }
    throw new Error('Missing required credential input for discovery.');
  },

  async startSubstackReauth(params?: { cookie?: string; publication_id?: string }): Promise<{
    success: boolean;
    elevated: boolean;
    email?: string;
    message?: string;
  }> {
    const { credStore } = getDeps();
    const creds = await credStore.load();
    const override = params?.cookie && !isMaskedSecret(params.cookie) ? params.cookie.trim() : undefined;
    const cookie = override || creds.substack_session_cookie;
    const pubId = params?.publication_id || creds.substack_publication_id;
    if (!cookie || isMaskedSecret(cookie)) {
      throw new Error('Save or paste your Substack session cookie first.');
    }
    const res = await startSubstackReauth(cookie, pubId, creds);
    return { success: true, elevated: res.elevated, email: res.email, message: res.message };
  },

  async completeSubstackReauth(params: {
    code: string;
    cookie?: string;
    publication_id?: string;
  }): Promise<{
    success: boolean;
    auto_published_posts?: string[];
    settings?: UserSettings;
    message?: string;
  }> {
    const { credStore, db, orchestrator } = getDeps();
    const creds = await credStore.load();
    const override = params.cookie && !isMaskedSecret(params.cookie) ? params.cookie.trim() : undefined;
    const cookie = override || creds.substack_session_cookie;
    const pubId = params.publication_id || creds.substack_publication_id;
    if (!cookie || isMaskedSecret(cookie)) {
      throw new Error('Substack session cookie missing — please paste a fresh substack.sid in Settings.');
    }
    const completed = await completeSubstackReauth({
      cookieInput: cookie,
      code: params.code,
      publicationId: pubId,
      storedCreds: creds,
    });
    await credStore.save({ substack_session_cookie: completed.cookie });

    const pending = db.getPendingSubstackDrafts();
    const publishedIds: string[] = [];
    for (const post of pending) {
      const updated = await orchestrator.publishPost(post.post_id, true);
      if (updated.channel_states?.substack === 'PUBLISHED') {
        publishedIds.push(post.post_id);
      }
    }
    return {
      success: true,
      auto_published_posts: publishedIds,
      settings: await this.getSettings(false),
      message: 'Substack verification completed.',
    };
  },

  async getNotifications(): Promise<NotificationItem[]> {
    const { db } = getDeps();
    return db.listNotifications(50);
  },

  async markNotificationsRead(target?: { id?: string; created_at?: number }): Promise<{
    success: boolean;
  }> {
    const { db } = getDeps();
    db.markNotificationRead(target?.id);
    return { success: true };
  },
};
