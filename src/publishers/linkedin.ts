import type { LocalCredentials } from '@/storage/credentialStore';

const LINKEDIN_VERSION = '202604';

export interface LinkedInPublishResult {
  id: string;
  refreshedAccessToken?: string;
  refreshedRefreshToken?: string;
}

export async function discoverLinkedInProfile(accessToken: string): Promise<{
  authorUrn: string;
  name?: string;
}> {
  const res = await fetch('https://api.linkedin.com/v2/userinfo', {
    headers: { Authorization: `Bearer ${accessToken.trim()}` },
  });
  if (!res.ok) {
    throw new Error(`LinkedIn token validation failed (${res.status})`);
  }
  const data = (await res.json()) as { sub?: string; name?: string };
  if (!data.sub) {
    throw new Error('LinkedIn /v2/userinfo did not return member sub.');
  }
  return { authorUrn: `urn:li:person:${data.sub}`, name: data.name };
}

export async function verifyLinkedInHealth(creds: LocalCredentials): Promise<'valid' | 'expired' | 'missing'> {
  if (!creds.linkedin_access_token || !creds.linkedin_author_urn) return 'missing';
  try {
    const res = await fetch('https://api.linkedin.com/v2/userinfo', {
      headers: { Authorization: `Bearer ${creds.linkedin_access_token}` },
    });
    return res.ok ? 'valid' : 'expired';
  } catch {
    return 'expired';
  }
}

async function refreshLinkedInToken(creds: LocalCredentials): Promise<{ accessToken: string; refreshToken?: string } | null> {
  if (!creds.linkedin_refresh_token || !creds.linkedin_client_id || !creds.linkedin_client_secret) {
    return null;
  }
  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: creds.linkedin_refresh_token,
    client_id: creds.linkedin_client_id,
    client_secret: creds.linkedin_client_secret,
  });
  const res = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { access_token?: string; refresh_token?: string };
  if (!data.access_token) return null;
  return { accessToken: data.access_token, refreshToken: data.refresh_token };
}

async function uploadLinkedInUgcImage(
  token: string,
  authorUrn: string,
  imageBytes: Uint8Array,
  contentType = 'image/png'
): Promise<string | null> {
  try {
    const reg = await fetch('https://api.linkedin.com/v2/assets?action=registerUpload', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'X-Restli-Protocol-Version': '2.0.0',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        registerUploadRequest: {
          recipes: ['urn:li:digitalmediaRecipe:feedshare-image'],
          owner: authorUrn,
          serviceRelationships: [{ relationshipType: 'OWNER', identifier: 'urn:li:userGeneratedContent' }],
        },
      }),
    });
    if (!reg.ok) return null;
    const regJson = (await reg.json()) as {
      value?: {
        asset?: string;
        uploadMechanism?: { 'com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest'?: { uploadUrl?: string } };
      };
    };
    const asset = regJson.value?.asset;
    const uploadUrl = regJson.value?.uploadMechanism?.['com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest']?.uploadUrl;
    if (!asset || !uploadUrl) return null;
    const putRes = await fetch(uploadUrl, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': contentType },
      body: imageBytes as never,
    });
    return putRes.ok ? asset : null;
  } catch {
    return null;
  }
}

async function uploadLinkedInImage(
  token: string,
  authorUrn: string,
  imageBytes: Uint8Array,
  contentType = 'image/png'
): Promise<string | null> {
  try {
    const initRes = await fetch('https://api.linkedin.com/rest/images?action=initializeUpload', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'LinkedIn-Version': LINKEDIN_VERSION,
        'X-Restli-Protocol-Version': '2.0.0',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ initializeUploadRequest: { owner: authorUrn } }),
    });
    if (!initRes.ok) return null;
    const initJson = (await initRes.json()) as { value?: { uploadUrl?: string; image?: string } };
    const uploadUrl = initJson.value?.uploadUrl;
    const imageUrn = initJson.value?.image;
    if (!uploadUrl || !imageUrn) return null;

    const putRes = await fetch(uploadUrl, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': contentType,
      },
      body: imageBytes as never,
    });
    return putRes.ok ? imageUrn : null;
  } catch {
    return null;
  }
}

export async function publishToLinkedIn(params: {
  creds: LocalCredentials;
  text: string;
  imageBytes?: Uint8Array | null;
  imageContentType?: string;
}): Promise<LinkedInPublishResult> {
  const { creds, text, imageBytes, imageContentType } = params;
  if (!creds.linkedin_access_token || !creds.linkedin_author_urn) {
    throw new Error('LinkedIn credentials are not configured.');
  }

  let activeToken = creds.linkedin_access_token;
  let refreshedAccessToken: string | undefined;
  let refreshedRefreshToken: string | undefined;

  const attemptPublish = async (token: string): Promise<Response> => {
    const imageUrn = imageBytes
      ? await uploadLinkedInImage(token, creds.linkedin_author_urn!, imageBytes, imageContentType)
      : null;

    const body: Record<string, unknown> = {
      author: creds.linkedin_author_urn,
      commentary: text,
      visibility: 'PUBLIC',
      distribution: {
        feedDistribution: 'MAIN_FEED',
        targetEntities: [],
        thirdPartyDistributionChannels: [],
      },
      lifecycleState: 'PUBLISHED',
      isReshareDisabledByAuthor: false,
    };
    if (imageUrn) {
      body.content = { media: { id: imageUrn } };
    }

    return fetch('https://api.linkedin.com/rest/posts', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'LinkedIn-Version': LINKEDIN_VERSION,
        'X-Restli-Protocol-Version': '2.0.0',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
  };

  let res = await attemptPublish(activeToken);
  if (res.status === 401) {
    const refreshed = await refreshLinkedInToken(creds);
    if (refreshed) {
      activeToken = refreshed.accessToken;
      refreshedAccessToken = refreshed.accessToken;
      refreshedRefreshToken = refreshed.refreshToken;
      res = await attemptPublish(activeToken);
    }
  }

  if (res.status === 400 || res.status === 403 || res.status === 404 || res.status === 426) {
    const ugcAsset = imageBytes
      ? await uploadLinkedInUgcImage(activeToken, creds.linkedin_author_urn, imageBytes, imageContentType)
      : null;
    const ugcBody = {
      author: creds.linkedin_author_urn,
      lifecycleState: 'PUBLISHED',
      specificContent: {
        'com.linkedin.ugc.ShareContent': {
          shareCommentary: { text },
          shareMediaCategory: ugcAsset ? 'IMAGE' : 'NONE',
          ...(ugcAsset ? { media: [{ status: 'READY', media: ugcAsset }] } : {}),
        },
      },
      visibility: { 'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC' },
    };
    res = await fetch('https://api.linkedin.com/v2/ugcPosts', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${activeToken}`,
        'X-Restli-Protocol-Version': '2.0.0',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(ugcBody),
    });
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`LinkedIn publish failed (${res.status}): ${errText.slice(0, 220)}`);
  }

  const restliId = res.headers.get('x-restli-id') || res.headers.get('X-RestLi-Id');
  const parsed = (await res.json().catch(() => ({}))) as { id?: string };
  const id = restliId || parsed.id || `urn:li:share:${Date.now()}`;
  return { id, refreshedAccessToken, refreshedRefreshToken };
}
