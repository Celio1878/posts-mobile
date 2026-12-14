import { Database } from 'bun:sqlite';
import { describe, expect, test } from 'bun:test';
import { LocalPostHubDb } from '@/storage/localDatabase';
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

describe('LocalPostHubDb (SQLite WAL)', () => {
  test('creates, lists, updates, computes analytics, and round-trips schema_version 1 backups', () => {
    const db = new LocalPostHubDb(createMemoryDriver());

    db.createPost({
      post_id: 'p1',
      topic_key: 'ai_engineering',
      topic_label: 'AI Engineering',
      headline: 'Local-first LLMs',
      status: 'PUBLISHED',
      post_text: 'Running Qwen3 locally',
      platforms: ['linkedin', 'twitter'],
    });
    db.createPost({
      post_id: 'p2',
      status: 'AWAITING_APPROVAL',
      post_text: 'Draft waiting in queue',
      platforms: ['substack'],
    });

    const analytics = db.getAnalytics();
    expect(analytics.total_posts).toBe(2);
    expect(analytics.published_count).toBe(1);
    expect(analytics.awaiting_approval_count).toBe(1);
    expect(analytics.successRate).toBe(100);

    db.upsertCustomFeed({
      id: 'f1',
      label: 'Test Blog',
      url: 'https://example.com/rss.xml',
      feed_type: 'rss',
      topic_key: 'custom',
      enabled: true,
    });

    const backupJson = db.exportBackupJson();
    db.clearAllData();
    expect(db.listPosts().items).toHaveLength(0);

    const restored = db.importBackupJson(backupJson);
    expect(restored.importedPosts).toBe(2);
    expect(restored.importedFeeds).toBe(1);
    expect(db.getPost('p1')?.headline).toBe('Local-first LLMs');
    expect(db.listCustomFeeds()).toHaveLength(1);
  });
});
