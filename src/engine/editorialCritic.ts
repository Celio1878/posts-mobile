export interface CriticViolation {
  platform: string;
  rule: string;
  severity: 'error' | 'warning';
  message: string;
}

export interface PlatformScore {
  platform: string;
  score: number;
  char_count: number;
  char_limit: number;
  hashtag_count: number;
  passed: boolean;
  violations: CriticViolation[];
}

export interface EditorialScorecard {
  overall_score: number;
  passed: boolean;
  platform_scores: Record<string, PlatformScore>;
  violations: CriticViolation[];
}

export const BANNED_CLICHES: readonly string[] = [
  'thrilled to share',
  "in today's fast-paced digital landscape",
  'revolutionizing',
  'deep dive',
  'delighted to announce',
  'game-changer',
  'game changer',
  'excited to announce',
  'synergy',
  'leverage cutting-edge',
  'unlock the power of',
  'empolgado em compartilhar',
  'no cenário digital acelerado de hoje',
  'divisor de águas',
  'revolucionando',
];

export const GENERIC_CTAS: readonly string[] = [
  'what do you think?',
  'what are your thoughts?',
  'thoughts?',
  'o que você acha?',
  'o que vocês acham?',
];

export const PLATFORM_CHAR_LIMITS: Record<string, number> = {
  linkedin: 3000,
  twitter: 280,
  facebook: 5000,
  instagram: 2200,
  substack: 50000,
};

const ALLOWED_SUBSTACK_TAGS = new Set([
  'h2',
  'h3',
  'p',
  'ul',
  'ol',
  'li',
  'strong',
  'em',
  'code',
  'pre',
  'blockquote',
  'a',
  'br',
]);

export function sanitizeSubstackHtml(rawHtml: string): string {
  let cleaned = (rawHtml || '')
    .replace(/<(script|style|iframe|object|embed)[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript\s*:/gi, '');

  cleaned = cleaned.replace(/<(\/?)([a-zA-Z0-9]+)([^>]*)>/g, (_m, slash: string, tagName: string, attrs: string) => {
    const tag = tagName.toLowerCase();
    if (!ALLOWED_SUBSTACK_TAGS.has(tag)) return '';
    if (tag === 'a' && !slash) {
      const hrefMatch = attrs.match(/href\s*=\s*["'](https?:\/\/[^"']+)["']/i);
      return hrefMatch?.[1] ? `<a href="${hrefMatch[1]}">` : '<a>';
    }
    return `<${slash}${tag}>`;
  });
  return cleaned.trim();
}

export function evaluatePlatformCopy(platform: string, content: string): PlatformScore {
  const norm = platform.toLowerCase() === 'x' ? 'twitter' : platform.toLowerCase();
  const raw = (content || '').trim();
  const plain = norm === 'substack' ? raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : raw;
  const lower = plain.toLowerCase();
  const limit = PLATFORM_CHAR_LIMITS[norm] ?? 3000;
  const charCount = norm === 'substack' ? plain.length : raw.length;
  const hashtags = plain.match(/(?<!\w)#[A-Za-z0-9_\u00C0-\u024F]+/g) ?? [];

  const violations: CriticViolation[] = [];
  let score = 100;

  if (!plain) {
    return {
      platform: norm,
      score: 0,
      char_count: 0,
      char_limit: limit,
      hashtag_count: 0,
      passed: false,
      violations: [{ platform: norm, rule: 'non_empty', severity: 'error', message: 'Draft content is empty.' }],
    };
  }

  for (const phrase of BANNED_CLICHES) {
    if (lower.includes(phrase)) {
      violations.push({
        platform: norm,
        rule: 'banned_cliche',
        severity: 'error',
        message: `Contains banned cliché: "${phrase}".`,
      });
      score -= 18;
    }
  }

  if (charCount > limit) {
    violations.push({
      platform: norm,
      rule: 'char_limit',
      severity: 'error',
      message: `Exceeds ${norm} limit (${charCount}/${limit} chars).`,
    });
    score -= 25;
  } else if (norm === 'twitter' && charCount > 240) {
    violations.push({
      platform: norm,
      rule: 'twitter_punchiness',
      severity: 'warning',
      message: `X post is ${charCount} chars (target <= 240).`,
    });
    score -= 5;
  }

  if (norm === 'linkedin') {
    const paragraphs = raw
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (paragraphs.length < 2 && charCount > 180) {
      violations.push({
        platform: norm,
        rule: 'readability_breaks',
        severity: 'error',
        message: 'LinkedIn draft needs blank lines (\\n\\n) for scannability.',
      });
      score -= 15;
    }
    if (!plain.includes('?')) {
      violations.push({
        platform: norm,
        rule: 'engagement_question',
        severity: 'error',
        message: 'LinkedIn draft should end with a specific open-ended question.',
      });
      score -= 12;
    } else if (GENERIC_CTAS.some((g) => lower.includes(g))) {
      violations.push({
        platform: norm,
        rule: 'generic_cta',
        severity: 'warning',
        message: 'Replace generic CTA with a topic-specific technical question.',
      });
      score -= 8;
    }
    if (hashtags.length < 2 || hashtags.length > 6) {
      violations.push({
        platform: norm,
        rule: 'hashtag_count',
        severity: 'warning',
        message: `LinkedIn targets 3-6 focused hashtags (found ${hashtags.length}).`,
      });
      score -= 6;
    }
  }

  if (norm === 'substack') {
    if (/<script|javascript:/i.test(raw)) {
      violations.push({
        platform: norm,
        rule: 'unsafe_html',
        severity: 'error',
        message: 'Substack HTML contains unsafe script payload.',
      });
      score -= 30;
    }
    if (!/<h2/i.test(raw) || !/<p/i.test(raw)) {
      violations.push({
        platform: norm,
        rule: 'substack_structure',
        severity: 'warning',
        message: 'Substack article should use semantic <h2> and <p> tags.',
      });
      score -= 10;
    }
  }

  const clamped = Math.max(0, Math.min(100, score));
  const hasBlocking = violations.some((v) => v.severity === 'error');
  return {
    platform: norm,
    score: clamped,
    char_count: charCount,
    char_limit: limit,
    hashtag_count: hashtags.length,
    passed: !hasBlocking && clamped >= 75,
    violations,
  };
}

export function evaluateScorecard(platformsContent: Record<string, string | undefined>): EditorialScorecard {
  const entries = Object.entries(platformsContent).filter(([, v]) => Boolean(v?.trim()));
  if (entries.length === 0) {
    return { overall_score: 0, passed: false, platform_scores: {}, violations: [] };
  }
  const scores: Record<string, PlatformScore> = {};
  const allViolations: CriticViolation[] = [];
  for (const [plat, text] of entries) {
    const ps = evaluatePlatformCopy(plat, text || '');
    scores[ps.platform] = ps;
    allViolations.push(...ps.violations);
  }
  const vals = Object.values(scores);
  const overall = Math.round(vals.reduce((a, b) => a + b.score, 0) / vals.length);
  return {
    overall_score: overall,
    passed: vals.every((s) => s.passed),
    platform_scores: scores,
    violations: allViolations,
  };
}
