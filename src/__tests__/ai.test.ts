import { Database } from 'bun:sqlite';
import { describe, expect, test } from 'bun:test';
import { AiService, configureAiEngine } from '@/services/ai.service';
import { LocalPostHubDb } from '@/storage/localDatabase';
import { ModelManager } from '@/models/modelManager';
import { OnDeviceLlmEngine } from '@/engine/llmEngine';
import type { SqlBindParam, SqliteDriver } from '@/storage/sqliteTypes';

function createMemoryDriver(): SqliteDriver {
  const sqlite = new Database(':memory:');
  return {
    execSync: (sql: string) => sqlite.exec(sql),
    runSync: (sql: string, params: SqlBindParam[] = []) => {
      sqlite.query(sql).run(...(params as any[]));
    },
    getFirstSync: <T,>(sql: string, params: SqlBindParam[] = []): T | null => {
      return (sqlite.query(sql).get(...(params as any[])) as T | null) ?? null;
    },
    getAllSync: <T,>(sql: string, params: SqlBindParam[] = []): T[] => {
      return sqlite.query(sql).all(...(params as any[])) as T[];
    },
  };
}

describe('Local AiService', () => {
  test('generates omnichannel offline fallback when no GGUF is loaded and rejects blank prompts', async () => {
    const db = new LocalPostHubDb(createMemoryDriver());
    const modelManager = new ModelManager(db);
    const llmEngine = new OnDeviceLlmEngine();
    configureAiEngine({ modelManager, llmEngine, db });

    const res = await AiService.generateOmnichannelContent(
      'Launch PostsHub Local',
      ['linkedin', 'twitter', 'substack'],
      'ai_engineering',
      'Technical'
    );
    expect(res.usedFallback).toBe(true);
    expect(res.platforms.linkedin).toContain('Launch PostsHub Local');
    expect(res.platforms.twitter?.length).toBeLessThanOrEqual(280);
    expect(res.substack_article?.body_html).toContain('Launch PostsHub Local');
    expect(res.hook_variants?.length).toBe(3);
    expect(res.scorecard?.overall_score).toBeGreaterThanOrEqual(75);

    await expect(AiService.refinePost('Old text', '   ', 'linkedin')).rejects.toThrow();
  });
});
