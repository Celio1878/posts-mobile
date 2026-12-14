import * as SecureStore from 'expo-secure-store';
import type { MetaPageOption, SocialPlatform } from '@/types/index';

const META_KEY = 'posthub.creds.v1.meta';
const CHUNK_PREFIX = 'posthub.creds.v1.chunk.';
const CHUNK_SIZE = 1800;

export const SECRET_CREDENTIAL_FIELDS = [
  'linkedin_access_token',
  'linkedin_refresh_token',
  'linkedin_client_secret',
  'x_oauth2_access_token',
  'x_oauth2_refresh_token',
  'x_access_token',
  'x_access_token_secret',
  'x_bearer_token',
  'x_consumer_key_secret',
  'x_client_secret',
  'meta_user_access_token',
  'facebook_access_token',
  'facebook_app_secret',
  'instagram_access_token',
  'substack_session_cookie',
  'substack_connect_sid',
  'substack_api_key',
  'imgbb_api_key',
] as const;

export interface LocalCredentials {
  linkedin_access_token?: string;
  linkedin_refresh_token?: string;
  linkedin_author_urn?: string;
  linkedin_client_id?: string;
  linkedin_client_secret?: string;
  linkedin_token_updated_at?: string;
  x_oauth2_access_token?: string;
  x_oauth2_refresh_token?: string;
  x_username?: string;
  x_access_token?: string;
  x_access_token_secret?: string;
  x_bearer_token?: string;
  x_consumer_key?: string;
  x_consumer_key_secret?: string;
  x_client_id?: string;
  x_client_secret?: string;
  x_token_updated_at?: string;
  meta_user_access_token?: string;
  meta_pages?: MetaPageOption[];
  facebook_access_token?: string;
  facebook_page_id?: string;
  facebook_app_id?: string;
  facebook_app_secret?: string;
  meta_page_token_permanent?: boolean;
  instagram_access_token?: string;
  instagram_account_id?: string;
  meta_token_updated_at?: string;
  substack_session_cookie?: string;
  substack_connect_sid?: string;
  substack_user_agent?: string;
  substack_send_email?: boolean;
  substack_publication_id?: string;
  substack_publication_url?: string;
  substack_token_updated_at?: string;
  imgbb_api_key?: string;
}

export interface TokenAgeWarning {
  platform: SocialPlatform;
  daysOld: number;
  maxRecommendedDays: number;
}

export function isMaskedSecret(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  return /^[*●•]{4,}$/.test(trimmed);
}

export function getConfiguredPlatforms(creds: LocalCredentials): Record<SocialPlatform, boolean> {
  return {
    linkedin: Boolean(creds.linkedin_access_token && creds.linkedin_author_urn),
    twitter: Boolean(
      creds.x_oauth2_access_token ||
        (creds.x_access_token &&
          creds.x_access_token_secret &&
          creds.x_consumer_key &&
          creds.x_consumer_key_secret)
    ),
    facebook: Boolean(creds.facebook_access_token && creds.facebook_page_id),
    instagram: Boolean(
      (creds.instagram_access_token || creds.facebook_access_token) && creds.instagram_account_id
    ),
    substack: Boolean(creds.substack_session_cookie && creds.substack_publication_id),
  };
}

export function getTokenAgeWarnings(
  creds: LocalCredentials,
  nowMs = Date.now()
): TokenAgeWarning[] {
  const warnings: TokenAgeWarning[] = [];
  const check = (
    platform: SocialPlatform,
    iso: string | undefined,
    maxRecommendedDays: number,
    isConfigured: boolean
  ) => {
    if (!isConfigured || !iso) return;
    const ts = Date.parse(iso);
    if (!Number.isFinite(ts)) return;
    const daysOld = Math.floor((nowMs - ts) / (1000 * 60 * 60 * 24));
    if (daysOld >= maxRecommendedDays) {
      warnings.push({ platform, daysOld, maxRecommendedDays });
    }
  };
  const cfg = getConfiguredPlatforms(creds);
  check('substack', creds.substack_token_updated_at, 25, cfg.substack);
  check('linkedin', creds.linkedin_token_updated_at, 50, cfg.linkedin);
  if (!creds.meta_page_token_permanent) {
    check('facebook', creds.meta_token_updated_at, 50, cfg.facebook || cfg.instagram);
  }
  return warnings;
}

export function maskCredentialsForUi(creds: LocalCredentials): Record<string, unknown> {
  const masked: Record<string, unknown> = { ...creds };
  for (const field of SECRET_CREDENTIAL_FIELDS) {
    const val = masked[field];
    if (typeof val === 'string' && val.trim().length > 0) {
      masked[field] = '●●●●●●●●';
    }
  }
  if (Array.isArray(creds.meta_pages)) {
    masked.meta_pages = creds.meta_pages.map((p) => ({
      id: p.id,
      name: p.name,
      has_instagram: Boolean(p.has_instagram ?? p.instagram_id),
      instagram_id: p.instagram_id ?? '',
      instagram_username: p.instagram_username ?? '',
    }));
  }
  return masked;
}

export class CredentialStore {
  private cache: LocalCredentials | null = null;

  async load(): Promise<LocalCredentials> {
    if (this.cache) return { ...this.cache };
    try {
      const metaRaw = await SecureStore.getItemAsync(META_KEY);
      if (!metaRaw) {
        this.cache = {};
        return {};
      }
      const meta = JSON.parse(metaRaw) as { chunks?: number };
      const count = meta.chunks ?? 0;
      let serialized = '';
      for (let i = 0; i < count; i += 1) {
        const part = await SecureStore.getItemAsync(`${CHUNK_PREFIX}${i}`);
        if (part) serialized += part;
      }
      this.cache = serialized ? (JSON.parse(serialized) as LocalCredentials) : {};
      return { ...this.cache };
    } catch {
      this.cache = {};
      return {};
    }
  }

  async save(patch: Partial<LocalCredentials>): Promise<LocalCredentials> {
    const current = await this.load();
    const next: Record<string, unknown> = { ...current };
    const now = new Date().toISOString();

    for (const [key, val] of Object.entries(patch)) {
      if (val === undefined) continue;
      if (isMaskedSecret(val)) continue;
      if (val === '' || val === null) {
        delete next[key];
      } else {
        next[key] = val;
      }
    }

    if (patch.linkedin_access_token && !isMaskedSecret(patch.linkedin_access_token)) {
      next.linkedin_token_updated_at = now;
    }
    if (
      (patch.x_oauth2_access_token && !isMaskedSecret(patch.x_oauth2_access_token)) ||
      (patch.x_access_token && !isMaskedSecret(patch.x_access_token))
    ) {
      next.x_token_updated_at = now;
    }
    if (
      (patch.meta_user_access_token && !isMaskedSecret(patch.meta_user_access_token)) ||
      (patch.facebook_access_token && !isMaskedSecret(patch.facebook_access_token))
    ) {
      next.meta_token_updated_at = now;
    }
    if (patch.substack_session_cookie && !isMaskedSecret(patch.substack_session_cookie)) {
      next.substack_token_updated_at = now;
    }

    await this.persistRaw(next as LocalCredentials);
    return { ...(next as LocalCredentials) };
  }

  async clear(): Promise<void> {
    try {
      const metaRaw = await SecureStore.getItemAsync(META_KEY);
      if (metaRaw) {
        const meta = JSON.parse(metaRaw) as { chunks?: number };
        for (let i = 0; i < (meta.chunks ?? 0); i += 1) {
          await SecureStore.deleteItemAsync(`${CHUNK_PREFIX}${i}`);
        }
      }
      await SecureStore.deleteItemAsync(META_KEY);
    } finally {
      this.cache = {};
    }
  }

  private async persistRaw(data: LocalCredentials): Promise<void> {
    const serialized = JSON.stringify(data);
    const chunks: string[] = [];
    for (let i = 0; i < serialized.length; i += CHUNK_SIZE) {
      chunks.push(serialized.slice(i, i + CHUNK_SIZE));
    }
    const prevMetaRaw = await SecureStore.getItemAsync(META_KEY);
    const prevCount = prevMetaRaw
      ? ((JSON.parse(prevMetaRaw) as { chunks?: number }).chunks ?? 0)
      : 0;

    for (let i = 0; i < chunks.length; i += 1) {
      await SecureStore.setItemAsync(`${CHUNK_PREFIX}${i}`, chunks[i]!);
    }
    for (let i = chunks.length; i < prevCount; i += 1) {
      await SecureStore.deleteItemAsync(`${CHUNK_PREFIX}${i}`);
    }
    await SecureStore.setItemAsync(META_KEY, JSON.stringify({ chunks: chunks.length }));
    this.cache = { ...data };
  }
}
