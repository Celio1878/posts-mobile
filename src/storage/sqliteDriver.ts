import * as SQLite from 'expo-sqlite';
import type { SqlBindParam, SqliteDriver } from '@/storage/sqliteTypes';

const DB_NAME = 'posthub_local.db';

export function openPostHubSqliteDriver(): SqliteDriver {
  const db = SQLite.openDatabaseSync(DB_NAME);
  return {
    execSync: (sql: string) => {
      db.execSync(sql);
    },
    runSync: (sql: string, params: SqlBindParam[] = []) => {
      db.runSync(sql, params);
    },
    getFirstSync: <T,>(sql: string, params: SqlBindParam[] = []): T | null => {
      return (db.getFirstSync<T>(sql, params) as T | null | undefined) ?? null;
    },
    getAllSync: <T,>(sql: string, params: SqlBindParam[] = []): T[] => {
      return db.getAllSync<T>(sql, params);
    },
  };
}
