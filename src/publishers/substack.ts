import { isMaskedSecret, type LocalCredentials } from '@/storage/credentialStore';
import type { SubstackArticlePayload } from '@/types/index';

const DEFAULT_UA =
  'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

export function stripCopyPasteArtifacts(raw: string): string {
  return (raw || '')
    .replace(/[\u200b-\u200f\u202a-\u202e\ufeff]/g, '')
    .replace(/\u00a0/g, ' ')
    .trim()
    .replace(/^['"“”‘’]+|['"“”‘’]+$/g, '')
    .trim();
}

export function sanitizeAsciiHeaderValue(raw: string, fallback = ''): string {
  const cleaned = stripCopyPasteArtifacts(raw)
    .replace(/[\r\n]+/g, ' ')
    .replace(/[^\x20-\x7e]/g, '')
    .trim()
    .slice(0, 300);
  return cleaned || fallback;
}

export function assertValidAsciiSecret(raw: string, label: string): string {
  const cleaned = stripCopyPasteArtifacts(raw);
  if (!cleaned) {
    throw new Error(`${label} is missing — please configure it in Settings.`);
  }
  if (isMaskedSecret(cleaned) || /[●•]/.test(cleaned)) {
    throw new Error(`${label} appears masked or corrupted — please paste a fresh value in Settings.`);
  }
  if (/[^\x20-\x7e]/.test(cleaned)) {
    throw new Error(`${label} contains non-ASCII characters that cannot be sent in HTTP headers.`);
  }
  return cleaned;
}

export function parseSubstackSessionInput(rawInput: string): {
  cookie: string;
  connectSid?: string;
  userAgent?: string;
} {
  const trimmed = stripCopyPasteArtifacts(rawInput);
  if (!trimmed) return { cookie: '' };
  const sidMatch = trimmed.match(/(?:substack\.sid\s*=\s*|substack\.sid%3D)([^;\s'"\\]+)/);
  const connMatch = trimmed.match(/(?:connect\.sid\s*=\s*|connect\.sid%3D)([^;\s'"\\]+)/);
  const uaMatch = trimmed.match(/-H\s+['"]user-agent:\s*([^'"]+)['"]/i);
  const uaClean = uaMatch?.[1] ? sanitizeAsciiHeaderValue(uaMatch[1]) : '';
  return {
    cookie: stripCopyPasteArtifacts(sidMatch?.[1] || trimmed),
    ...(connMatch?.[1]?.trim() ? { connectSid: stripCopyPasteArtifacts(connMatch[1]) } : {}),
    ...(uaClean ? { userAgent: uaClean } : {}),
  };
}

export function extractSubstackCookie(rawInput: string): string {
  return parseSubstackSessionInput(rawInput).cookie;
}

export function normalizeSubstackHost(pubIdOrUrl: string): string {
  const clean = pubIdOrUrl.trim().replace(/^https?:\/\//, '').replace(/\/+$/, '').split('/')[0] || '';
  if (clean.includes('.')) return clean;
  return `${clean}.substack.com`;
}

function buildSubstackHeaders(
  creds: Partial<LocalCredentials>,
  host = 'substack.com',
  cookieOverride?: string
): Record<string, string> {
  const cookie = assertValidAsciiSecret(
    extractSubstackCookie(cookieOverride || creds.substack_session_cookie || ''),
    'Substack session cookie'
  );
  const rawConnect = creds.substack_connect_sid?.trim();
  const connectSid = rawConnect ? assertValidAsciiSecret(rawConnect, 'Substack connect.sid') : cookie;
  const headers: Record<string, string> = {
    'User-Agent': sanitizeAsciiHeaderValue(creds.substack_user_agent || '', DEFAULT_UA),
    Accept: 'application/json',
    'Content-Type': 'application/json',
    Cookie: `substack.sid=${cookie}; connect.sid=${connectSid}`,
  };
  if (host !== 'substack.com') {
    headers.Origin = `https://${host}`;
    headers.Referer = `https://${host}/publish/post`;
  }
  return headers;
}

function parseInlineRuns(htmlFragment: string): Array<Record<string, unknown>> {
  const runs: Array<Record<string, unknown>> = [];
  const tokenRe =
    /(<strong\b[^>]*>[\s\S]*?<\/strong>|<b\b[^>]*>[\s\S]*?<\/b>|<em\b[^>]*>[\s\S]*?<\/em>|<i\b[^>]*>[\s\S]*?<\/i>|<code\b[^>]*>[\s\S]*?<\/code>|<a\b[^>]*href=['"]([^'"]+)['"][^>]*>[\s\S]*?<\/a>)/gi;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  const pushPlain = (txt: string) => {
    const clean = txt.replace(/<[^>]+>/g, '');
    if (clean) runs.push({ type: 'text', text: clean });
  };

  while ((match = tokenRe.exec(htmlFragment)) !== null) {
    if (match.index > lastIndex) {
      pushPlain(htmlFragment.slice(lastIndex, match.index));
    }
    const seg = match[0];
    const inner = seg.replace(/^<[^>]+>|<\/[^>]+>$/g, '').replace(/<[^>]+>/g, '');
    if (inner) {
      if (/^<(strong|b)\b/i.test(seg)) {
        runs.push({ type: 'text', text: inner, marks: [{ type: 'strong' }] });
      } else if (/^<(em|i)\b/i.test(seg)) {
        runs.push({ type: 'text', text: inner, marks: [{ type: 'em' }] });
      } else if (/^<code\b/i.test(seg)) {
        runs.push({ type: 'text', text: inner, marks: [{ type: 'code' }] });
      } else if (/^<a\b/i.test(seg) && match[2] && /^(https?:|mailto:)/i.test(match[2])) {
        runs.push({ type: 'text', text: inner, marks: [{ type: 'link', attrs: { href: match[2] } }] });
      } else {
        runs.push({ type: 'text', text: inner });
      }
    }
    lastIndex = tokenRe.lastIndex;
  }
  if (lastIndex < htmlFragment.length) {
    pushPlain(htmlFragment.slice(lastIndex));
  }
  return runs;
}

export function htmlToProseMirrorJson(rawHtml: string): Record<string, unknown> {
  const cleaned = (rawHtml || '')
    .replace(/<(script|style|iframe|object|embed)[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');

  const nodes: Array<Record<string, unknown>> = [];
  const blockRe = /<(h[1-4]|p|blockquote|ul|ol)\b[^>]*>([\s\S]*?)<\/\1>|<hr\s*\/?>/gi;
  let m: RegExpExecArray | null;

  while ((m = blockRe.exec(cleaned)) !== null) {
    const tag = (m[1] || 'hr').toLowerCase();
    const inner = m[2] || '';
    if (tag === 'hr') {
      nodes.push({ type: 'horizontal_rule' });
    } else if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4') {
      const content = parseInlineRuns(inner);
      if (content.length > 0) {
        nodes.push({
          type: 'heading',
          attrs: { level: tag === 'h1' || tag === 'h2' ? 2 : 3 },
          content,
        });
      }
    } else if (tag === 'blockquote') {
      const content = parseInlineRuns(inner);
      if (content.length > 0) {
        nodes.push({ type: 'blockquote', content: [{ type: 'paragraph', content }] });
      }
    } else if (tag === 'ul' || tag === 'ol') {
      const items: Array<Record<string, unknown>> = [];
      const liRe = /<li\b[^>]*>([\s\S]*?)<\/li>/gi;
      let li: RegExpExecArray | null;
      while ((li = liRe.exec(inner)) !== null) {
        const content = parseInlineRuns(li[1] || '');
        if (content.length > 0) {
          items.push({ type: 'list_item', content: [{ type: 'paragraph', content }] });
        }
      }
      if (items.length > 0) {
        nodes.push({ type: tag === 'ul' ? 'bullet_list' : 'ordered_list', content: items });
      }
    } else {
      const content = parseInlineRuns(inner);
      if (content.length > 0) {
        nodes.push({ type: 'paragraph', content });
      }
    }
  }

  if (nodes.length === 0) {
    const plain = cleaned.replace(/<[^>]+>/g, ' ').trim() || ' ';
    nodes.push({ type: 'paragraph', content: [{ type: 'text', text: plain }] });
  }
  return { type: 'doc', content: nodes };
}

export async function discoverSubstack(rawCookieInput: string): Promise<{
  cookie: string;
  connectSid?: string;
  userAgent?: string;
  publicationId: string;
  publicationUrl: string;
}> {
  const parsed = parseSubstackSessionInput(rawCookieInput);
  if (!parsed.cookie) throw new Error('Substack session cookie is required.');

  const headers = buildSubstackHeaders(
    { substack_session_cookie: parsed.cookie, substack_connect_sid: parsed.connectSid, substack_user_agent: parsed.userAgent },
    'substack.com'
  );
  const res = await fetch('https://substack.com/api/v1/user/profile/self', { headers });
  if (!res.ok) {
    throw new Error(`Substack profile lookup failed (${res.status}). Verify your substack.sid cookie.`);
  }
  const data = (await res.json()) as {
    primaryPublication?: { subdomain?: string; custom_domain?: string };
    publicationUsers?: Array<{ publication?: { subdomain?: string; custom_domain?: string } }>;
    publications?: Array<{ subdomain?: string; custom_domain?: string }>;
  };
  const pub =
    data.primaryPublication ??
    data.publicationUsers?.find((u) => u.publication?.subdomain)?.publication ??
    data.publications?.[0];
  const subdomain = pub?.subdomain;
  if (!subdomain) {
    throw new Error('Could not find a Substack publication on this account.');
  }
  const host = pub?.custom_domain || `${subdomain}.substack.com`;
  return {
    cookie: parsed.cookie,
    connectSid: parsed.connectSid,
    userAgent: parsed.userAgent,
    publicationId: subdomain,
    publicationUrl: `https://${host}`,
  };
}

export async function verifySubstackHealth(
  creds: LocalCredentials
): Promise<'valid' | 'expired' | 'missing'> {
  if (!creds.substack_session_cookie || !creds.substack_publication_id) return 'missing';
  const host = normalizeSubstackHost(creds.substack_publication_id);
  try {
    const res = await fetch(`https://${host}/api/v1/drafts?filter=draft&limit=1`, {
      headers: buildSubstackHeaders(creds, host),
    });
    return res.ok ? 'valid' : 'expired';
  } catch {
    return 'expired';
  }
}

export async function startSubstackReauth(
  cookieInput: string,
  publicationId?: string,
  storedCreds?: Partial<LocalCredentials>
): Promise<{
  elevated: boolean;
  email?: string;
  message: string;
}> {
  const parsed = parseSubstackSessionInput(cookieInput);
  const host = publicationId ? normalizeSubstackHost(publicationId) : 'substack.com';
  const res = await fetch(`https://${host}/api/v1/reauthenticate/start`, {
    method: 'POST',
    headers: buildSubstackHeaders(
      {
        ...storedCreds,
        substack_session_cookie: parsed.cookie,
        ...(parsed.connectSid ? { substack_connect_sid: parsed.connectSid } : {}),
        ...(parsed.userAgent ? { substack_user_agent: parsed.userAgent } : {}),
      },
      host
    ),
    body: JSON.stringify({}),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Substack reauthentication start failed (${res.status}): ${text.slice(0, 180)}`);
  }
  const data = (await res.json().catch(() => ({}))) as { method?: string; email?: string };
  const elevated = !data.method;
  return {
    elevated,
    email: data.email,
    message: elevated
      ? 'Substack session verified automatically (silent elevation succeeded).'
      : `Check ${data.email || 'your email'} for the 6-digit Substack verification code.`,
  };
}

export async function completeSubstackReauth(params: {
  cookieInput: string;
  code: string;
  publicationId?: string;
  storedCreds?: Partial<LocalCredentials>;
}): Promise<{ cookie: string }> {
  const parsed = parseSubstackSessionInput(params.cookieInput);
  const host = params.publicationId ? normalizeSubstackHost(params.publicationId) : 'substack.com';
  const res = await fetch(`https://${host}/api/v1/reauthenticate/complete`, {
    method: 'POST',
    headers: buildSubstackHeaders(
      {
        ...params.storedCreds,
        substack_session_cookie: parsed.cookie,
        ...(parsed.connectSid ? { substack_connect_sid: parsed.connectSid } : {}),
        ...(parsed.userAgent ? { substack_user_agent: parsed.userAgent } : {}),
      },
      host
    ),
    body: JSON.stringify({ code: params.code.trim() }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Substack code verification failed (${res.status}): ${text.slice(0, 180)}`);
  }
  const setCookie = res.headers.get('set-cookie') || '';
  const updatedSid = setCookie.match(/substack\.sid=([^;\s]+)/)?.[1] || parsed.cookie;
  return { cookie: updatedSid };
}

export async function publishToSubstack(params: {
  creds: LocalCredentials;
  headline?: string;
  article: string | SubstackArticlePayload;
  existingSubstackPostId?: string;
}): Promise<{ status: 'PUBLISHED' | 'DRAFT_CREATED'; draftId: string; url: string; updatedCookie?: string }> {
  const { creds, headline, article, existingSubstackPostId } = params;
  if (!creds.substack_session_cookie || !creds.substack_publication_id) {
    throw new Error('Substack credentials are not configured.');
  }
  const host = normalizeSubstackHost(creds.substack_publication_id);
  const headers = buildSubstackHeaders(creds, host);
  const title = (typeof article === 'object' ? article.title : undefined) || headline || 'New Post';
  const subtitle = (typeof article === 'object' ? article.subtitle : undefined) || '';
  const bodyHtml = typeof article === 'object' ? article.body_html || '' : article;

  let draftId = '';
  let draftSlug = '';
  if (existingSubstackPostId) {
    const existingRes = await fetch(`https://${host}/api/v1/drafts/${encodeURIComponent(existingSubstackPostId)}`, {
      headers,
    }).catch(() => null);
    if (existingRes?.ok) {
      const existingData = (await existingRes.json().catch(() => ({}))) as { id?: string | number; slug?: string };
      if (existingData.id) {
        draftId = String(existingData.id);
        draftSlug = existingData.slug || '';
      }
    }
  }

  if (!draftId) {
    let authorId: number | undefined;
    try {
      const profRes = await fetch('https://substack.com/api/v1/user/profile/self', { headers });
      if (profRes.ok) {
        const prof = (await profRes.json()) as { id?: number };
        if (prof.id) authorId = prof.id;
      }
    } catch {
      // ignore
    }

    const draftRes = await fetch(`https://${host}/api/v1/drafts`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        draft_title: title,
        draft_subtitle: subtitle,
        draft_body: JSON.stringify(htmlToProseMirrorJson(bodyHtml)),
        draft_bylines: authorId ? [{ id: authorId, is_guest: false }] : [],
        audience: 'everyone',
        write_comment_permissions: 'everyone',
        type: 'newsletter',
      }),
    });
    if (!draftRes.ok) {
      const errText = await draftRes.text().catch(() => '');
      throw new Error(`Substack draft creation failed (${draftRes.status}): ${errText.slice(0, 220)}`);
    }
    const draft = (await draftRes.json()) as { id?: string | number; slug?: string };
    draftId = String(draft.id ?? '');
    draftSlug = draft.slug || '';
  }

  const draftUrl = `https://${host}/publish/post/${draftId}`;
  const sendEmail = creds.substack_send_email ?? true;
  const pubBody = JSON.stringify({ send: sendEmail, share_automatically: false });

  let pubRes = await fetch(`https://${host}/api/v1/drafts/${encodeURIComponent(draftId)}/publish`, {
    method: 'POST',
    headers,
    body: pubBody,
  });

  if (pubRes.status === 403) {
    const errData = (await pubRes.json().catch(() => ({}))) as { type?: string };
    if (errData.type === 'reauthentication_required') {
      const reauthRes = await fetch(`https://${host}/api/v1/reauthenticate/start`, {
        method: 'POST',
        headers,
        body: JSON.stringify({}),
      }).catch(() => null);
      if (reauthRes?.ok) {
        const rdata = (await reauthRes.json().catch(() => ({}))) as { method?: string };
        if (!rdata.method) {
          pubRes = await fetch(`https://${host}/api/v1/drafts/${encodeURIComponent(draftId)}/publish`, {
            method: 'POST',
            headers,
            body: pubBody,
          });
        }
      }
    }
  }

  const setCookie = pubRes.headers.get('set-cookie') || '';
  const updatedCookie = setCookie.match(/substack\.sid=([^;\s]+)/)?.[1];

  if (!pubRes.ok) {
    return { status: 'DRAFT_CREATED', draftId, url: draftUrl, updatedCookie };
  }
  const pubJson = (await pubRes.json().catch(() => ({}))) as { slug?: string };
  const slug = pubJson.slug || draftSlug;
  return {
    status: 'PUBLISHED',
    draftId,
    url: slug ? `https://${host}/p/${slug}` : draftUrl,
    updatedCookie,
  };
}
