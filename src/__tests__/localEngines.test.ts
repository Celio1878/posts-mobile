import { describe, expect, test } from 'bun:test';
import {
  MODEL_ARTIFACTS,
  formatBytesCompact,
  getArtifactsForTier,
  recommendTierForMemory,
} from '@/models/catalog';
import { hashByteChunks } from '@/models/streamingSha256';
import { wrapCoverLines } from '@/engine/coverPresets';
import { evaluateScorecard, sanitizeSubstackHtml } from '@/engine/editorialCritic';
import { dedupeAndRankArticles, retrieveVoiceExamples } from '@/engine/localRag';
import { buildGroundedContext } from '@/engine/prompts';
import { parseRssOrAtomXml } from '@/pipeline/feedFetcher';
import { BUILTIN_TOPIC_KEYS } from '@/pipeline/topics';
import { buildOAuth1Header } from '@/publishers/twitter';
import { extractSubstackCookie, htmlToProseMirrorJson } from '@/publishers/substack';
import { computeOverallPostStatus } from '@/publishers/orchestrator';

describe('Catalog, Streaming SHA-256, Cover Presets, Feeds & Publishers', () => {
  test('recommendTierForMemory selects tier by RAM including ultra flagship tier', () => {
    expect(recommendTierForMemory(3 * 1024 ** 3).tier).toBe('lite');
    expect(recommendTierForMemory(6 * 1024 ** 3).tier).toBe('balanced');
    expect(recommendTierForMemory(12 * 1024 ** 3).tier).toBe('pro');
    expect(recommendTierForMemory(16 * 1024 ** 3).tier).toBe('ultra');
    expect(formatBytesCompact(491400032)).toContain('MB');
    expect(MODEL_ARTIFACTS['llm-qwen3-4b-q4km']?.license).toBe('Apache-2.0');
    expect(getArtifactsForTier('vision')).toHaveLength(2);
  });

  test('grounded prompts preserve article summaries and editorial critic + RAG work offline', () => {
    const ctx = buildGroundedContext({
      prompt: 'Summarize quantization benchmarks',
      topic: 'AI Engineering',
      sourceArticles: [
        {
          title: 'Qwen3-4B Mobile',
          link: 'https://example.com/qwen3',
          summary: 'SUMMARY_TOKEN_99 proves Q4_K_M retains JSON accuracy.',
        },
      ],
      voiceExamples: [{ topicLabel: 'AI', content: 'Short factual sentences beat corporate fluff.' }],
    });
    expect(ctx).toContain('SUMMARY_TOKEN_99');
    expect(ctx).toContain('Short factual sentences');

    const bad = evaluateScorecard({ linkedin: 'Thrilled to share a deep dive.' });
    expect(bad.passed).toBe(false);
    expect(sanitizeSubstackHtml('<script>evil()</script><h2>Clean</h2><p>Body</p>')).toBe('<h2>Clean</h2><p>Body</p>');

    const { articles, dedupedCount } = dedupeAndRankArticles(
      [
        { title: 'Local Qwen3 on Android', link: 'https://example.com/1', summary: 'GGUF inference benchmarks' },
        { title: 'Local Qwen3 for Android', link: 'https://example.com/2', summary: 'Near duplicate headline' },
        { title: 'Gardening Guide', link: 'https://example.com/3', summary: 'Plants' },
      ],
      'Android local Qwen3 GGUF benchmarks',
      []
    );
    expect(dedupedCount).toBe(1);
    expect(articles[0]?.title).toContain('Qwen3');

    const voice = retrieveVoiceExamples('Ollama local SQLite', [
      {
        post_id: 'p1',
        status: 'PUBLISHED',
        topic_label: 'AI Engineering',
        post_text: 'Running SQLite WAL and local Ollama models keeps publishing 100% private with zero cloud servers.',
        created_at: '2026-12-13T00:00:00Z',
      },
    ]);
    expect(voice).toHaveLength(1);
  });

  test('hashByteChunks computes deterministic SHA-256', async () => {
    const digest = await hashByteChunks([new TextEncoder().encode('postshub')]);
    expect(digest).toHaveLength(64);
  });

  test('wrapCoverLines wraps headline cleanly', () => {
    const lines = wrapCoverLines('Building Open Source Local First Tools for Creators', 20, 3);
    expect(lines.length).toBeLessThanOrEqual(3);
    expect(lines[0]!.length).toBeLessThanOrEqual(20);
  });

  test('BUILTIN_TOPIC_KEYS includes all 10 topics including data_structures', () => {
    expect(BUILTIN_TOPIC_KEYS).toHaveLength(10);
    expect(BUILTIN_TOPIC_KEYS).toContain('data_structures');
    expect(BUILTIN_TOPIC_KEYS).toContain('ai');
    expect(BUILTIN_TOPIC_KEYS).toContain('career_growth');
  });

  test('parseRssOrAtomXml extracts items', () => {
    const items = parseRssOrAtomXml(
      `<rss><channel><item><title>Hello RSS</title><link>https://example.com/1</link><description>Summary</description></item></channel></rss>`
    );
    expect(items).toEqual([
      { title: 'Hello RSS', link: 'https://example.com/1', summary: 'Summary' },
    ]);
  });

  test('OAuth 1.0a header, Substack cookie & ProseMirror, and status reconciliation', () => {
    const header = buildOAuth1Header({
      method: 'POST',
      url: 'https://api.x.com/2/tweets',
      consumerKey: 'ck',
      consumerSecret: 'cs',
      token: 'tk',
      tokenSecret: 'ts',
      nonce: 'n1',
      timestamp: '1700000000',
    });
    expect(header).toContain('OAuth ');
    expect(header).toContain('oauth_signature=');

    expect(extractSubstackCookie('Cookie: substack.sid=abc123; Path=/')).toBe('abc123');
    const pm = htmlToProseMirrorJson('<p>Hello</p><script>bad()</script>');
    expect(JSON.stringify(pm)).not.toContain('bad()');

    expect(computeOverallPostStatus(['substack'], { substack: 'DRAFT_CREATED' })).toBe('DRAFT_CREATED');
    expect(
      computeOverallPostStatus(['linkedin', 'twitter'], { linkedin: 'PUBLISHED', twitter: 'FAILED' })
    ).toBe('PARTIALLY_PUBLISHED');
  });
});
