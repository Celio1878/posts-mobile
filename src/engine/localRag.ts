import type { PostItem } from '@/types/index';

const STOPWORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'that',
  'this',
  'from',
  'are',
  'was',
  'have',
  'not',
  'but',
  'you',
  'your',
  'into',
  'about',
  'que',
  'para',
  'com',
  'uma',
  'por',
  'mais',
  'como',
  'sobre',
]);

export interface RagArticleCandidate {
  title: string;
  link?: string;
  summary?: string;
}

export function tokenizeText(input: string): string[] {
  return (input.toLowerCase().match(/[a-z0-9\u00C0-\u024F]{2,}/gi) ?? []).filter(
    (tok) => !STOPWORDS.has(tok)
  );
}

export function trigramJaccard(a: string, b: string): number {
  const trigrams = (str: string) => {
    const norm = str.toLowerCase().replace(/\s+/g, ' ').trim();
    const out = new Set<string>();
    if (norm.length < 3) {
      if (norm) out.add(norm);
      return out;
    }
    for (let i = 0; i <= norm.length - 3; i += 1) {
      out.add(norm.slice(i, i + 3));
    }
    return out;
  };
  const ga = trigrams(a);
  const gb = trigrams(b);
  if (ga.size === 0 || gb.size === 0) return 0;
  let inter = 0;
  for (const g of ga) {
    if (gb.has(g)) inter += 1;
  }
  const union = ga.size + gb.size - inter;
  return union > 0 ? inter / union : 0;
}

function computeBm25(query: string, docs: string[]): number[] {
  if (docs.length === 0) return [];
  const qTokens = tokenizeText(query);
  if (qTokens.length === 0) return docs.map(() => 0);

  const docTokens = docs.map(tokenizeText);
  const avgdl = docTokens.reduce((acc, t) => acc + t.length, 0) / Math.max(1, docTokens.length);
  const df = new Map<string, number>();
  for (const tokens of docTokens) {
    for (const tok of new Set(tokens)) {
      df.set(tok, (df.get(tok) ?? 0) + 1);
    }
  }

  return docTokens.map((tokens) => {
    const tf = new Map<string, number>();
    for (const tok of tokens) tf.set(tok, (tf.get(tok) ?? 0) + 1);
    let score = 0;
    for (const q of qTokens) {
      const f = tf.get(q) ?? 0;
      if (!f) continue;
      const docFreq = df.get(q) ?? 0;
      const idf = Math.log(1 + (docTokens.length - docFreq + 0.5) / (docFreq + 0.5));
      const denom = f + 1.5 * (0.25 + 0.75 * (tokens.length / Math.max(1, avgdl)));
      score += idf * ((f * 2.5) / Math.max(1e-9, denom));
    }
    return score;
  });
}

export function dedupeAndRankArticles(
  articles: RagArticleCandidate[],
  topicQuery: string,
  pastHeadlines: string[] = [],
  limit = 5
): { articles: RagArticleCandidate[]; dedupedCount: number } {
  const seenUrls = new Set<string>();
  const seenTitles = [...pastHeadlines];
  const unique: RagArticleCandidate[] = [];
  let dedupedCount = 0;

  for (const art of articles) {
    const title = (art.title || '').trim();
    const link = (art.link || '').trim().toLowerCase().replace(/\/+$/, '');
    if (!title) continue;
    if (link && seenUrls.has(link)) {
      dedupedCount += 1;
      continue;
    }
    if (seenTitles.some((prev) => trigramJaccard(title, prev) >= 0.52)) {
      dedupedCount += 1;
      continue;
    }
    if (link) seenUrls.add(link);
    seenTitles.push(title);
    unique.push(art);
  }

  const docs = unique.map((a) => `${a.title} ${(a.summary || '').slice(0, 450)}`);
  const bm25 = computeBm25(topicQuery, docs);
  const maxBm25 = Math.max(...bm25, 1);

  const ranked = unique
    .map((art, idx) => {
      const normBm = (bm25[idx] ?? 0) / maxBm25;
      const tri = trigramJaccard(topicQuery, docs[idx] ?? '');
      const bonus = (art.summary || '').trim().length >= 100 ? 0.15 : 0;
      return { art, score: 0.6 * normBm + 0.25 * tri + bonus };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.art);

  return { articles: ranked, dedupedCount };
}

export function retrieveVoiceExamples(
  query: string,
  pastPosts: PostItem[],
  topK = 3
): Array<{ topicLabel: string; content: string }> {
  const eligible = pastPosts.filter((p) => (p.post_text || '').trim().length >= 80).slice(0, 30);
  if (eligible.length === 0) return [];
  const docs = eligible.map((p) => `${p.topic_label || p.topic || 'General'} ${(p.post_text || '').slice(0, 600)}`);
  const bm25 = computeBm25(query, docs);
  const maxBm25 = Math.max(...bm25, 1);

  return eligible
    .map((p, idx) => ({
      score: 0.65 * ((bm25[idx] ?? 0) / maxBm25) + 0.35 * trigramJaccard(query, docs[idx] ?? ''),
      topicLabel: p.topic_label || p.topic || 'General',
      content: (p.post_text || '').slice(0, 360),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .map(({ topicLabel, content }) => ({ topicLabel, content }));
}
