import { Database } from 'bun:sqlite';
import { describe, expect, test } from 'bun:test';
import { ApiService, configureLocalServices } from '@/services/api.service';
import { LocalPostHubDb } from '@/storage/localDatabase';
import { CredentialStore } from '@/storage/credentialStore';
import { PublishOrchestrator } from '@/publishers/orchestrator';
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

describe('Local ApiService', () => {
  test('creates queued posts, updates schedule, and returns local analytics', async () => {
    const db = new LocalPostHubDb(createMemoryDriver());
    const credStore = new CredentialStore();
    const modelManager = new ModelManager(db);
    const llmEngine = new OnDeviceLlmEngine();
    const orchestrator = new PublishOrchestrator(db, credStore);
    configureLocalServices({ db, credStore, orchestrator, modelManager, llmEngine });

    const created = await ApiService.createPost({
      platforms: ['linkedin', 'twitter'],
      content: 'Hello local world',
      publish_now: false,
    });
    expect(created.success).toBe(true);
    expect(created.status).toBe('AWAITING_APPROVAL');

    const queue = await ApiService.getQueue();
    expect(queue).toHaveLength(1);

    const schedule = await ApiService.updateScheduleConfig({
      enabled: true,
      times: ['09:00', '18:00'],
      active_topics: ['ai', 'data_structures'],
    });
    expect(schedule.enabled).toBe(true);
    expect(schedule.times).toEqual(['09:00', '18:00']);

    const analytics = await ApiService.getAnalytics();
    expect(analytics.total_posts).toBe(1);
    expect(analytics.awaiting_approval_count).toBe(1);
  });
});
