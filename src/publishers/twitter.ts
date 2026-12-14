import { hmac } from '@noble/hashes/hmac.js';
import { sha1 } from '@noble/hashes/legacy.js';
import type { LocalCredentials } from '@/storage/credentialStore';

function percentEncode(str: string): string {
  return encodeURIComponent(str).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary);
}

export function buildOAuth1Header(params: {
  method: string;
  url: string;
  consumerKey: string;
  consumerSecret: string;
  token: string;
  tokenSecret: string;
  nonce?: string;
  timestamp?: string;
}): string {
  const oauthParams: Record<string, string> = {
    oauth_consumer_key: params.consumerKey,
    oauth_nonce: params.nonce ?? `${Date.now()}${Math.random().toString(36).slice(2, 8)}`,
    oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: params.timestamp ?? String(Math.floor(Date.now() / 1000)),
    oauth_token: params.token,
    oauth_version: '1.0',
  };

  const parsedUrl = new URL(params.url);
  const allParams: Array<[string, string]> = [];
  for (const [k, v] of Object.entries(oauthParams)) {
    allParams.push([k, v]);
  }
  parsedUrl.searchParams.forEach((v, k) => {
    allParams.push([k, v]);
  });

  allParams.sort((a, b) =>
    a[0] === b[0] ? a[1].localeCompare(b[1]) : a[0].localeCompare(b[0])
  );
  const paramString = allParams
    .map(([k, v]) => `${percentEncode(k)}=${percentEncode(v)}`)
    .join('&');

  const baseUrl = `${parsedUrl.origin}${parsedUrl.pathname}`;
  const baseString = `${params.method.toUpperCase()}&${percentEncode(baseUrl)}&${percentEncode(paramString)}`;
  const signingKey = `${percentEncode(params.consumerSecret)}&${percentEncode(params.tokenSecret)}`;

  const sigBytes = hmac(
    sha1,
    new TextEncoder().encode(signingKey),
    new TextEncoder().encode(baseString)
  );
  oauthParams.oauth_signature = bytesToBase64(sigBytes);

  const headerPairs = Object.keys(oauthParams)
    .sort()
    .map((k) => `${percentEncode(k)}="${percentEncode(oauthParams[k]!)}"`);
  return `OAuth ${headerPairs.join(', ')}`;
}

export async function discoverXProfile(creds: LocalCredentials): Promise<{ username?: string }> {
  const url = 'https://api.x.com/2/users/me';
  let authHeader = '';
  if (creds.x_oauth2_access_token) {
    authHeader = `Bearer ${creds.x_oauth2_access_token}`;
  } else if (
    creds.x_access_token &&
    creds.x_access_token_secret &&
    creds.x_consumer_key &&
    creds.x_consumer_key_secret
  ) {
    authHeader = buildOAuth1Header({
      method: 'GET',
      url,
      consumerKey: creds.x_consumer_key,
      consumerSecret: creds.x_consumer_key_secret,
      token: creds.x_access_token,
      tokenSecret: creds.x_access_token_secret,
    });
  } else {
    throw new Error('No X credentials supplied.');
  }

  const res = await fetch(url, { headers: { Authorization: authHeader } });
  if (!res.ok) {
    throw new Error(`X verification failed (${res.status})`);
  }
  const data = (await res.json()) as { data?: { username?: string } };
  return { username: data.data?.username };
}

export async function verifyXHealth(creds: LocalCredentials): Promise<'valid' | 'expired' | 'missing'> {
  const hasOAuth2 = Boolean(creds.x_oauth2_access_token);
  const hasOAuth1 = Boolean(
    creds.x_access_token &&
      creds.x_access_token_secret &&
      creds.x_consumer_key &&
      creds.x_consumer_key_secret
  );
  if (!hasOAuth2 && !hasOAuth1) return 'missing';
  try {
    await discoverXProfile(creds);
    return 'valid';
  } catch {
    return 'expired';
  }
}

async function refreshXOAuth2Token(creds: LocalCredentials): Promise<{
  accessToken: string;
  refreshToken?: string;
} | null> {
  if (!creds.x_oauth2_refresh_token || !creds.x_client_id) return null;
  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: creds.x_oauth2_refresh_token,
    client_id: creds.x_client_id,
  });
  const headers: Record<string, string> = { 'Content-Type': 'application/x-www-form-urlencoded' };
  if (creds.x_client_secret) {
    headers.Authorization = `Basic ${btoa(`${creds.x_client_id}:${creds.x_client_secret}`)}`;
  }
  const res = await fetch('https://api.x.com/2/oauth2/token', {
    method: 'POST',
    headers,
    body: body.toString(),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { access_token?: string; refresh_token?: string };
  if (!data.access_token) return null;
  return { accessToken: data.access_token, refreshToken: data.refresh_token };
}

async function uploadXMedia(params: {
  creds: LocalCredentials;
  imageBytes: Uint8Array;
  oauth2Token?: string;
}): Promise<string | null> {
  const { creds, imageBytes, oauth2Token } = params;
  const b64 = bytesToBase64(imageBytes);
  try {
    if (oauth2Token) {
      const res = await fetch('https://api.x.com/2/media/upload', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${oauth2Token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ media: b64, media_category: 'tweet_image' }),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { data?: { id?: string }; media_id_string?: string };
      return data.data?.id || data.media_id_string || null;
    }

    const uploadUrl = 'https://upload.twitter.com/1.1/media/upload.json';
    const authHeader = buildOAuth1Header({
      method: 'POST',
      url: uploadUrl,
      consumerKey: creds.x_consumer_key!,
      consumerSecret: creds.x_consumer_key_secret!,
      token: creds.x_access_token!,
      tokenSecret: creds.x_access_token_secret!,
    });
    const form = new URLSearchParams({ media_data: b64 });
    const res = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { media_id_string?: string };
    return data.media_id_string || null;
  } catch {
    return null;
  }
}

export async function publishToX(params: {
  creds: LocalCredentials;
  text: string;
  imageBytes?: Uint8Array | null;
}): Promise<{ id: string; refreshedAccessToken?: string; refreshedRefreshToken?: string }> {
  const { creds, text, imageBytes } = params;
  const tweetUrl = 'https://api.x.com/2/tweets';

  if (creds.x_oauth2_access_token) {
    let token = creds.x_oauth2_access_token;
    let refreshedAccessToken: string | undefined;
    let refreshedRefreshToken: string | undefined;

    const sendWithToken = async (activeToken: string) => {
      const mediaId = imageBytes ? await uploadXMedia({ creds, imageBytes, oauth2Token: activeToken }) : null;
      return fetch(tweetUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${activeToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: text.slice(0, 280),
          ...(mediaId ? { media: { media_ids: [mediaId] } } : {}),
        }),
      });
    };

    let res = await sendWithToken(token);
    if (res.status === 401) {
      const refreshed = await refreshXOAuth2Token(creds);
      if (refreshed) {
        token = refreshed.accessToken;
        refreshedAccessToken = refreshed.accessToken;
        refreshedRefreshToken = refreshed.refreshToken;
        res = await sendWithToken(token);
      }
    }
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`X publish failed (${res.status}): ${errText.slice(0, 220)}`);
    }
    const data = (await res.json()) as { data?: { id?: string } };
    return {
      id: data.data?.id ?? `x_${Date.now()}`,
      refreshedAccessToken,
      refreshedRefreshToken,
    };
  }

  if (
    creds.x_access_token &&
    creds.x_access_token_secret &&
    creds.x_consumer_key &&
    creds.x_consumer_key_secret
  ) {
    const mediaId = imageBytes ? await uploadXMedia({ creds, imageBytes }) : null;
    const authHeader = buildOAuth1Header({
      method: 'POST',
      url: tweetUrl,
      consumerKey: creds.x_consumer_key,
      consumerSecret: creds.x_consumer_key_secret,
      token: creds.x_access_token,
      tokenSecret: creds.x_access_token_secret,
    });
    const res = await fetch(tweetUrl, {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text: text.slice(0, 280),
        ...(mediaId ? { media: { media_ids: [mediaId] } } : {}),
      }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`X OAuth 1.0a publish failed (${res.status}): ${errText.slice(0, 220)}`);
    }
    const data = (await res.json()) as { data?: { id?: string } };
    return { id: data.data?.id ?? `x_${Date.now()}` };
  }

  throw new Error('X (Twitter) credentials are not configured.');
}
