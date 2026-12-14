import * as Crypto from 'expo-crypto';

export interface PkceSession {
  platform: 'linkedin' | 'twitter' | 'meta';
  state: string;
  codeVerifier: string;
  clientId: string;
  clientSecret?: string;
  redirectUri: string;
  authUrl: string;
}

const pendingPkceSessions = new Map<string, PkceSession>();

function base64UrlEncode(input: string): string {
  return input.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const HTTPS_OAUTH_BRIDGE_URI = 'https://aldeon.app/postshub/oauth/callback';

export async function startByoPkceOAuth(params: {
  platform: 'linkedin' | 'twitter' | 'meta';
  clientId: string;
  clientSecret?: string;
  redirectUri?: string;
}): Promise<PkceSession> {
  const redirectUri = params.redirectUri?.trim() || HTTPS_OAUTH_BRIDGE_URI;
  const usesHttpsBridge = redirectUri.startsWith('https://');
  const state = usesHttpsBridge ? `m.${Crypto.randomUUID()}` : Crypto.randomUUID();
  const codeVerifier = `${Crypto.randomUUID()}${Crypto.randomUUID()}`.replace(/-/g, '');
  const digest = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    codeVerifier,
    { encoding: Crypto.CryptoEncoding.BASE64 }
  );
  const codeChallenge = base64UrlEncode(digest);

  const session: PkceSession = {
    platform: params.platform,
    state,
    codeVerifier,
    clientId: params.clientId.trim(),
    clientSecret: params.clientSecret?.trim(),
    redirectUri,
    authUrl: '',
  };
  pendingPkceSessions.set(state, session);

  let authUrl = '';
  if (params.platform === 'twitter') {
    const q = new URLSearchParams({
      response_type: 'code',
      client_id: session.clientId,
      redirect_uri: redirectUri,
      scope: 'tweet.read tweet.write users.read media.write offline.access',
      state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
    });
    authUrl = `https://x.com/i/oauth2/authorize?${q.toString()}`;
  } else if (params.platform === 'linkedin') {
    const q = new URLSearchParams({
      response_type: 'code',
      client_id: session.clientId,
      redirect_uri: redirectUri,
      scope: 'openid profile w_member_social',
      state,
    });
    authUrl = `https://www.linkedin.com/oauth/v2/authorization?${q.toString()}`;
  } else {
    const q = new URLSearchParams({
      response_type: 'code',
      client_id: session.clientId,
      redirect_uri: redirectUri,
      scope: 'pages_show_list,pages_read_engagement,pages_manage_posts,instagram_basic,instagram_content_publish',
      state,
    });
    authUrl = `https://www.facebook.com/v21.0/dialog/oauth?${q.toString()}`;
  }

  session.authUrl = authUrl;
  return session;
}

export async function exchangeByoPkceCode(params: {
  state: string;
  code: string;
}): Promise<{
  platform: 'linkedin' | 'twitter' | 'meta';
  accessToken: string;
  refreshToken?: string;
}> {
  const session = pendingPkceSessions.get(params.state);
  if (!session) {
    throw new Error('PKCE OAuth session expired or not found.');
  }
  pendingPkceSessions.delete(params.state);

  if (session.platform === 'twitter') {
    const headers: Record<string, string> = { 'Content-Type': 'application/x-www-form-urlencoded' };
    if (session.clientSecret) {
      headers.Authorization = `Basic ${btoa(`${session.clientId}:${session.clientSecret}`)}`;
    }
    const res = await fetch('https://api.x.com/2/oauth2/token', {
      method: 'POST',
      headers,
      body: new URLSearchParams({
        code: params.code,
        grant_type: 'authorization_code',
        client_id: session.clientId,
        redirect_uri: session.redirectUri,
        code_verifier: session.codeVerifier,
      }).toString(),
    });
    if (!res.ok) throw new Error(`X token exchange failed (${res.status})`);
    const data = (await res.json()) as { access_token?: string; refresh_token?: string };
    if (!data.access_token) throw new Error('X did not return access_token');
    return { platform: 'twitter', accessToken: data.access_token, refreshToken: data.refresh_token };
  }

  if (session.platform === 'linkedin') {
    const res = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: params.code,
        client_id: session.clientId,
        client_secret: session.clientSecret ?? '',
        redirect_uri: session.redirectUri,
      }).toString(),
    });
    if (!res.ok) throw new Error(`LinkedIn token exchange failed (${res.status})`);
    const data = (await res.json()) as { access_token?: string; refresh_token?: string };
    if (!data.access_token) throw new Error('LinkedIn did not return access_token');
    return { platform: 'linkedin', accessToken: data.access_token, refreshToken: data.refresh_token };
  }

  const res = await fetch(
    `https://graph.facebook.com/v21.0/oauth/access_token?${new URLSearchParams({
      client_id: session.clientId,
      client_secret: session.clientSecret ?? '',
      redirect_uri: session.redirectUri,
      code: params.code,
    }).toString()}`
  );
  if (!res.ok) throw new Error(`Meta token exchange failed (${res.status})`);
  const data = (await res.json()) as { access_token?: string };
  if (!data.access_token) throw new Error('Meta did not return access_token');
  if (session.clientSecret) {
    try {
      const longRes = await fetch(
        `https://graph.facebook.com/v21.0/oauth/access_token?${new URLSearchParams({
          grant_type: 'fb_exchange_token',
          client_id: session.clientId,
          client_secret: session.clientSecret,
          fb_exchange_token: data.access_token,
        }).toString()}`
      );
      if (longRes.ok) {
        const longData = (await longRes.json()) as { access_token?: string };
        if (longData.access_token) {
          return { platform: 'meta', accessToken: longData.access_token };
        }
      }
    } catch {
      // fallback to short-lived token
    }
  }
  return { platform: 'meta', accessToken: data.access_token };
}
