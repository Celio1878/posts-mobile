import type { LocalAppSettings } from '@/storage/localDatabase';
import type { LocalCredentials } from '@/storage/credentialStore';
import type { MetaPageOption } from '@/types/index';
import { resolvePublicImageUrlForInstagram } from '@/publishers/imageHost';

const META_GRAPH = 'https://graph.facebook.com/v21.0';

export async function upgradeMetaUserToken(params: {
  token: string;
  appId?: string;
  appSecret?: string;
}): Promise<{ accessToken: string; isLongLived: boolean }> {
  const clean = params.token.trim();
  if (!clean || !params.appId || !params.appSecret) {
    return { accessToken: clean, isLongLived: false };
  }
  try {
    const res = await fetch(
      `${META_GRAPH}/oauth/access_token?${new URLSearchParams({
        grant_type: 'fb_exchange_token',
        client_id: params.appId,
        client_secret: params.appSecret,
        fb_exchange_token: clean,
      }).toString()}`
    );
    if (res.ok) {
      const data = (await res.json()) as { access_token?: string };
      if (data.access_token) {
        return { accessToken: data.access_token, isLongLived: true };
      }
    }
  } catch {
    // fallback to original token
  }
  return { accessToken: clean, isLongLived: false };
}

export async function discoverMetaPages(userOrPageToken: string): Promise<MetaPageOption[]> {
  const token = userOrPageToken.trim();
  const res = await fetch(
    `${META_GRAPH}/me/accounts?fields=id,name,access_token,instagram_business_account{id,username}&access_token=${encodeURIComponent(token)}`
  );
  if (res.ok) {
    const data = (await res.json()) as {
      data?: Array<{
        id: string;
        name: string;
        access_token?: string;
        instagram_business_account?: { id: string; username?: string };
      }>;
    };
    if (data.data && data.data.length > 0) {
      return data.data.map((p) => ({
        id: p.id,
        name: p.name,
        access_token: p.access_token || token,
        has_instagram: Boolean(p.instagram_business_account?.id),
        instagram_id: p.instagram_business_account?.id,
        instagram_username: p.instagram_business_account?.username,
      }));
    }
  }

  // Fallback: token might already be a Page Access Token
  const meRes = await fetch(
    `${META_GRAPH}/me?fields=id,name,instagram_business_account{id,username}&access_token=${encodeURIComponent(token)}`
  );
  if (!meRes.ok) {
    throw new Error(`Meta Graph API token check failed (${meRes.status})`);
  }
  const page = (await meRes.json()) as {
    id?: string;
    name?: string;
    instagram_business_account?: { id: string; username?: string };
  };
  if (!page.id) throw new Error('Unable to resolve Meta Page ID.');
  return [
    {
      id: page.id,
      name: page.name ?? 'Facebook Page',
      access_token: token,
      has_instagram: Boolean(page.instagram_business_account?.id),
      instagram_id: page.instagram_business_account?.id,
      instagram_username: page.instagram_business_account?.username,
    },
  ];
}

export async function verifyMetaHealth(
  creds: LocalCredentials
): Promise<{ facebook: 'valid' | 'expired' | 'missing'; instagram: 'valid' | 'expired' | 'missing' }> {
  const fbConfigured = Boolean(creds.facebook_access_token && creds.facebook_page_id);
  const igToken = creds.instagram_access_token || creds.facebook_access_token;
  const igConfigured = Boolean(igToken && creds.instagram_account_id);

  let fbStatus: 'valid' | 'expired' | 'missing' = fbConfigured ? 'expired' : 'missing';
  let igStatus: 'valid' | 'expired' | 'missing' = igConfigured ? 'expired' : 'missing';

  if (fbConfigured) {
    try {
      const r = await fetch(
        `${META_GRAPH}/${encodeURIComponent(creds.facebook_page_id!)}?fields=id&access_token=${encodeURIComponent(creds.facebook_access_token!)}`
      );
      fbStatus = r.ok ? 'valid' : 'expired';
    } catch {
      fbStatus = 'expired';
    }
  }
  if (igConfigured) {
    try {
      const r = await fetch(
        `${META_GRAPH}/${encodeURIComponent(creds.instagram_account_id!)}?fields=id&access_token=${encodeURIComponent(igToken!)}`
      );
      igStatus = r.ok ? 'valid' : 'expired';
    } catch {
      igStatus = 'expired';
    }
  }
  return { facebook: fbStatus, instagram: igStatus };
}

export async function publishToFacebook(params: {
  creds: LocalCredentials;
  text: string;
  localImageUri?: string;
}): Promise<{ id: string }> {
  const { creds, text, localImageUri } = params;
  if (!creds.facebook_access_token || !creds.facebook_page_id) {
    throw new Error('Facebook Page credentials are not configured.');
  }

  if (localImageUri) {
    const form = new FormData();
    form.append('source', {
      uri: localImageUri,
      name: 'cover.png',
      type: 'image/png',
    } as unknown as Blob);
    form.append('message', text);
    form.append('access_token', creds.facebook_access_token);
    const res = await fetch(`${META_GRAPH}/${encodeURIComponent(creds.facebook_page_id)}/photos`, {
      method: 'POST',
      body: form as never,
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Facebook photo publish failed (${res.status}): ${errText.slice(0, 220)}`);
    }
    const data = (await res.json()) as { id?: string; post_id?: string };
    return { id: data.post_id || data.id || `fb_${Date.now()}` };
  }

  const res = await fetch(`${META_GRAPH}/${encodeURIComponent(creds.facebook_page_id)}/feed`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: text, access_token: creds.facebook_access_token }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Facebook feed publish failed (${res.status}): ${errText.slice(0, 220)}`);
  }
  const data = (await res.json()) as { id?: string };
  return { id: data.id || `fb_${Date.now()}` };
}

export async function publishToInstagram(params: {
  creds: LocalCredentials;
  appSettings: LocalAppSettings;
  caption: string;
  publicImageUrl?: string;
  localImageUri?: string;
}): Promise<{ id: string }> {
  const token = params.creds.instagram_access_token || params.creds.facebook_access_token;
  const igUserId = params.creds.instagram_account_id;
  if (!token || !igUserId) {
    throw new Error('Instagram Business credentials are not configured.');
  }

  const imageUrl = await resolvePublicImageUrlForInstagram({
    publicImageUrl: params.publicImageUrl,
    localImageUri: params.localImageUri,
    appSettings: params.appSettings,
    creds: params.creds,
  });

  const createRes = await fetch(`${META_GRAPH}/${encodeURIComponent(igUserId)}/media`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      image_url: imageUrl,
      caption: params.caption.slice(0, 2200),
      access_token: token,
    }),
  });
  if (!createRes.ok) {
    const errText = await createRes.text().catch(() => '');
    throw new Error(`Instagram media container failed (${createRes.status}): ${errText.slice(0, 220)}`);
  }
  const created = (await createRes.json()) as { id?: string };
  if (!created.id) throw new Error('Instagram did not return a creation_id.');

  for (let i = 0; i < 10; i += 1) {
    const statusRes = await fetch(
      `${META_GRAPH}/${encodeURIComponent(created.id)}?fields=status_code&access_token=${encodeURIComponent(token)}`
    );
    if (statusRes.ok) {
      const st = (await statusRes.json()) as { status_code?: string };
      if (st.status_code === 'FINISHED') break;
      if (st.status_code === 'ERROR') {
        throw new Error('Instagram media processing failed.');
      }
    }
    await new Promise((r) => setTimeout(r, 2500));
  }

  const pubRes = await fetch(`${META_GRAPH}/${encodeURIComponent(igUserId)}/media_publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ creation_id: created.id, access_token: token }),
  });
  if (!pubRes.ok) {
    const errText = await pubRes.text().catch(() => '');
    throw new Error(`Instagram publish failed (${pubRes.status}): ${errText.slice(0, 220)}`);
  }
  const pubData = (await pubRes.json()) as { id?: string };
  return { id: pubData.id || created.id };
}
