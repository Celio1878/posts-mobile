import type { SourceArticleSummary } from '@/engine/prompts';
import { getTopicDefinition, type TopicSource } from '@/pipeline/topics';
import type { CustomFeedRecord } from '@/storage/localDatabase';

function stripXmlTags(raw: string): string {
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTag(block: string, tag: string): string {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return m?.[1] ? stripXmlTags(m[1]) : '';
}

export function parseRssOrAtomXml(xml: string, limit = 5): SourceArticleSummary[] {
  const items: SourceArticleSummary[] = [];
  const itemMatches = xml.match(/<(?:item|entry)\b[\s\S]*?<\/(?:item|entry)>/gi) ?? [];

  for (const block of itemMatches.slice(0, limit)) {
    const title = extractTag(block, 'title');
    let link = extractTag(block, 'link');
    if (!link) {
      const hrefMatch = block.match(/<link[^>]+href=["']([^"']+)["']/i);
      link = hrefMatch?.[1] ?? '';
    }
    const summary =
      extractTag(block, 'description') || extractTag(block, 'summary') || extractTag(block, 'content');
    if (title) {
      items.push({
        title,
        link: link || undefined,
        summary: summary ? summary.slice(0, 280) : undefined,
      });
    }
  }
  return items;
}

async function fetchSource(source: TopicSource): Promise<SourceArticleSummary[]> {
  const sinceDate = new Date(Date.now() - 7 * 86400_000).toISOString().split('T')[0]!;
  const resolvedUrl = source.url.replace('{since}', sinceDate);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(resolvedUrl, {
      headers: { Accept: 'application/json, application/xml, text/xml, text/html' },
      signal: controller.signal as never,
    });
    if (!res.ok) return [];

    if (source.type === 'github_trending') {
      const json = (await res.json()) as {
        items?: Array<{ full_name: string; html_url: string; description?: string }>;
      };
      return (json.items ?? []).slice(0, 5).map((repo) => ({
        title: repo.full_name,
        link: repo.html_url,
        summary: repo.description?.slice(0, 240),
      }));
    }

    const body = await res.text();
    if (source.type === 'html') {
      const titleMatch = body.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const title = titleMatch?.[1] ? stripXmlTags(titleMatch[1]) : resolvedUrl;
      return [{ title, link: resolvedUrl }];
    }

    return parseRssOrAtomXml(body, 5);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchTopicArticles(params: {
  topicKey: string;
  customFeeds?: CustomFeedRecord[];
  maxArticles?: number;
}): Promise<{ topicLabel: string; angle: string; articles: SourceArticleSummary[] }> {
  const maxArticles = params.maxArticles ?? 8;
  const builtin = getTopicDefinition(params.topicKey);
  const matchingCustom = (params.customFeeds ?? []).filter(
    (f) => f.enabled && (f.topic_key === params.topicKey || params.topicKey === 'custom')
  );

  const sources: TopicSource[] = [
    ...(builtin?.sources ?? []),
    ...matchingCustom.map((f) => ({
      type: (f.feed_type === 'html' ? 'html' : 'rss') as TopicSource['type'],
      url: f.url,
    })),
  ];

  const batches = await Promise.all(sources.map((s) => fetchSource(s)));
  const seen = new Set<string>();
  const articles: SourceArticleSummary[] = [];

  for (const batch of batches) {
    for (const art of batch) {
      const key = art.title.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      articles.push(art);
      if (articles.length >= maxArticles) break;
    }
    if (articles.length >= maxArticles) break;
  }

  return {
    topicLabel: builtin?.label ?? 'Custom Feeds',
    angle: builtin?.angle ?? 'curated RSS insights and practical takeaways',
    articles,
  };
}
