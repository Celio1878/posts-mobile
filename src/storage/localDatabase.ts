import type { SqliteDriver } from '@/storage/sqliteTypes';
import type {
  AnalyticsData,
  NotificationItem,
  PostItem,
  QueueItem,
  ScheduleConfig,
  SocialPlatform,
  SubstackArticlePayload,
} from '@/types/index';

export type ModelTierId = 'lite' | 'balanced' | 'pro' | 'ultra' | 'vision';
export type RuntimeMemoryMode = 'resident' | 'sequential';
export type ImageHostProvider = 'none' | 'cloudinary' | 'imgbb';

export interface InstalledModelState {
  id: string;
  tier: ModelTierId;
  filename: string;
  fileUri: string;
  sha256: string;
  sizeBytes: number;
  installedAt: string;
}

export interface CustomFeedRecord {
  id: string;
  label: string;
  url: string;
  feed_type: 'rss' | 'atom' | 'html';
  topic_key: string;
  enabled: boolean;
  created_at: string;
}

export interface LocalAppSettings {
  active_tier: ModelTierId;
  active_llm_id: string | null;
  memory_mode: RuntimeMemoryMode;
  preferred_language: string | null;
  queue_alerts: boolean;
  publish_success_alerts: boolean;
  image_host_provider: ImageHostProvider;
  cloudinary_cloud_name: string;
  cloudinary_upload_preset: string;
  updated_at: string;
}

export interface PostHubBackupPayload {
  schema_version: 1;
  app: 'postshub';
  exported_at: string;
  posts: PostItem[];
  schedule_config: ScheduleConfig;
  custom_feeds: CustomFeedRecord[];
  notifications: NotificationItem[];
  app_settings: LocalAppSettings;
  credentials?: Record<string, unknown>;
}

export const DEFAULT_ACTIVE_TOPICS = ['ai', 'ai_engineering', 'data_engineering', 'github'];
export const DEFAULT_SCHEDULE_PLATFORMS: SocialPlatform[] = ['linkedin', 'twitter'];

const SCHEMA_SQL = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;

CREATE TABLE IF NOT EXISTS posts (
  post_id TEXT PRIMARY KEY,
  topic_key TEXT,
  topic_label TEXT,
  headline TEXT,
  status TEXT NOT NULL,
  post_text TEXT NOT NULL DEFAULT '',
  x_post_text TEXT,
  facebook_post TEXT,
  instagram_caption TEXT,
  substack_article_json TEXT,
  local_image_uri TEXT,
  public_image_url TEXT,
  platforms_json TEXT NOT NULL DEFAULT '[]',
  channel_states_json TEXT NOT NULL DEFAULT '{}',
  channel_errors_json TEXT NOT NULL DEFAULT '{}',
  channel_ids_json TEXT NOT NULL DEFAULT '{}',
  permalink TEXT,
  error TEXT,
  scheduled_reminder_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_posts_updated ON posts(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_status ON posts(status, updated_at DESC);

CREATE TABLE IF NOT EXISTS schedule_config (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  enabled INTEGER NOT NULL DEFAULT 0,
  times_json TEXT NOT NULL DEFAULT '["09:00"]',
  timezone TEXT NOT NULL DEFAULT 'UTC',
  active_topics_json TEXT NOT NULL DEFAULT '["ai","ai_engineering","data_engineering","github"]',
  platforms_json TEXT NOT NULL DEFAULT '["linkedin","twitter"]',
  posts_per_day INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS custom_feeds (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  url TEXT NOT NULL UNIQUE,
  feed_type TEXT NOT NULL DEFAULT 'rss',
  topic_key TEXT NOT NULL DEFAULT 'custom',
  enabled INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  post_id TEXT,
  status TEXT,
  error TEXT,
  read INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_notifications_created ON notifications(created_at DESC);

CREATE TABLE IF NOT EXISTS installed_models (
  id TEXT PRIMARY KEY,
  tier TEXT NOT NULL,
  filename TEXT NOT NULL,
  file_uri TEXT NOT NULL,
  sha256 TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  installed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  active_tier TEXT NOT NULL DEFAULT 'lite',
  active_llm_id TEXT,
  memory_mode TEXT NOT NULL DEFAULT 'sequential',
  preferred_language TEXT,
  queue_alerts INTEGER NOT NULL DEFAULT 1,
  publish_success_alerts INTEGER NOT NULL DEFAULT 1,
  image_host_provider TEXT NOT NULL DEFAULT 'none',
  cloudinary_cloud_name TEXT NOT NULL DEFAULT '',
  cloudinary_upload_preset TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);
`;

interface RawPostRow {
  post_id: string;
  topic_key: string | null;
  topic_label: string | null;
  headline: string | null;
  status: string;
  post_text: string;
  x_post_text: string | null;
  facebook_post: string | null;
  instagram_caption: string | null;
  substack_article_json: string | null;
  local_image_uri: string | null;
  public_image_url: string | null;
  platforms_json: string;
  channel_states_json: string;
  channel_errors_json: string;
  channel_ids_json: string;
  permalink: string | null;
  error: string | null;
  scheduled_reminder_at: string | null;
  created_at: string;
  updated_at: string;
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function rowToPostItem(row: RawPostRow): PostItem {
  const platforms = safeJsonParse<SocialPlatform[]>(row.platforms_json, []);
  const channelStates = safeJsonParse<Partial<Record<SocialPlatform, string>>>(
    row.channel_states_json,
    {}
  );
  const channelErrors = safeJsonParse<Partial<Record<SocialPlatform, string>>>(
    row.channel_errors_json,
    {}
  );
  const channelIds = safeJsonParse<Record<string, string>>(row.channel_ids_json, {});
  const substackArticle = row.substack_article_json
    ? safeJsonParse<string | SubstackArticlePayload>(row.substack_article_json, '')
    : undefined;

  return {
    id: row.post_id,
    post_id: row.post_id,
    topic: row.topic_key ?? undefined,
    topic_label: row.topic_label ?? undefined,
    headline: row.headline ?? undefined,
    status: row.status,
    content: row.post_text,
    post_text: row.post_text,
    x_post_text: row.x_post_text ?? undefined,
    facebook_post: row.facebook_post ?? undefined,
    instagram_caption: row.instagram_caption ?? undefined,
    substack_article: substackArticle,
    image_url: row.public_image_url || row.local_image_uri || undefined,
    mediaUrls: row.local_image_uri
      ? [row.local_image_uri]
      : row.public_image_url
        ? [row.public_image_url]
        : undefined,
    created_at: row.created_at,
    scheduledFor: row.scheduled_reminder_at ?? undefined,
    platforms,
    channel_states: channelStates,
    channel_errors: channelErrors,
    linkedin_post_id: channelIds.linkedin_post_id,
    x_post_id: channelIds.x_post_id,
    substack_url: channelIds.substack_url,
    facebook_post_id: channelIds.facebook_post_id,
    instagram_post_id: channelIds.instagram_post_id,
    permalink: row.permalink ?? channelIds.substack_url ?? undefined,
    error: row.error ?? undefined,
  };
}

export class LocalPostHubDb {
  private readonly driver: SqliteDriver;

  constructor(driver: SqliteDriver) {
    this.driver = driver;
    this.init();
  }

  private init(): void {
    this.driver.execSync(SCHEMA_SQL);
    const now = new Date().toISOString();
    this.driver.runSync(
      `INSERT OR IGNORE INTO schedule_config (id, enabled, times_json, timezone, active_topics_json, platforms_json, posts_per_day, updated_at)
       VALUES (1, 0, '["09:00"]', 'UTC', ?, ?, 1, ?)`,
      [JSON.stringify(DEFAULT_ACTIVE_TOPICS), JSON.stringify(DEFAULT_SCHEDULE_PLATFORMS), now]
    );
    this.driver.runSync(
      `INSERT OR IGNORE INTO app_settings (id, active_tier, active_llm_id, memory_mode, queue_alerts, publish_success_alerts, image_host_provider, cloudinary_cloud_name, cloudinary_upload_preset, updated_at)
       VALUES (1, 'lite', NULL, 'sequential', 1, 1, 'none', '', '', ?)`,
      [now]
    );
  }

  // ── Posts & Queue ─────────────────────────────────────────────────────────

  listPosts(opts?: {
    limit?: number;
    offset?: number;
    status?: string;
  }): { items: PostItem[]; nextOffset?: number } {
    const limit = opts?.limit ?? 20;
    const offset = opts?.offset ?? 0;
    const rows = opts?.status
      ? this.driver.getAllSync<RawPostRow>(
          `SELECT * FROM posts WHERE status = ? ORDER BY updated_at DESC LIMIT ? OFFSET ?`,
          [opts.status, limit + 1, offset]
        )
      : this.driver.getAllSync<RawPostRow>(
          `SELECT * FROM posts ORDER BY updated_at DESC LIMIT ? OFFSET ?`,
          [limit + 1, offset]
        );

    const hasMore = rows.length > limit;
    const sliced = hasMore ? rows.slice(0, limit) : rows;
    return {
      items: sliced.map(rowToPostItem),
      nextOffset: hasMore ? offset + limit : undefined,
    };
  }

  getPost(postId: string): PostItem | null {
    const row = this.driver.getFirstSync<RawPostRow>(
      `SELECT * FROM posts WHERE post_id = ?`,
      [postId]
    );
    return row ? rowToPostItem(row) : null;
  }

  getQueuePosts(statusFilter?: string): QueueItem[] {
    const rows = statusFilter
      ? this.driver.getAllSync<RawPostRow>(
          `SELECT * FROM posts WHERE status = ? ORDER BY updated_at DESC LIMIT 100`,
          [statusFilter]
        )
      : this.driver.getAllSync<RawPostRow>(
          `SELECT * FROM posts ORDER BY updated_at DESC LIMIT 100`
        );
    return rows.map((row) => {
      const item = rowToPostItem(row);
      return {
        ...item,
        post_text: item.post_text ?? '',
        target_platforms: item.platforms,
      };
    });
  }

  getPendingSubstackDrafts(): PostItem[] {
    const rows = this.driver.getAllSync<RawPostRow>(
      `SELECT * FROM posts WHERE status IN ('DRAFT_CREATED', 'PARTIALLY_PUBLISHED', 'FAILED') ORDER BY updated_at DESC LIMIT 25`
    );
    return rows
      .map(rowToPostItem)
      .filter(
        (p) =>
          p.platforms?.includes('substack') &&
          p.channel_states?.substack !== 'PUBLISHED'
      );
  }

  createPost(input: {
    post_id: string;
    topic_key?: string;
    topic_label?: string;
    headline?: string;
    status: string;
    post_text: string;
    x_post_text?: string;
    facebook_post?: string;
    instagram_caption?: string;
    substack_article?: string | SubstackArticlePayload;
    local_image_uri?: string;
    public_image_url?: string;
    platforms: SocialPlatform[];
    scheduled_reminder_at?: string;
  }): PostItem {
    const now = new Date().toISOString();
    const initialStates: Record<string, string> = {};
    for (const p of input.platforms) {
      initialStates[p] = input.status;
    }

    this.driver.runSync(
      `INSERT INTO posts (
        post_id, topic_key, topic_label, headline, status, post_text,
        x_post_text, facebook_post, instagram_caption, substack_article_json,
        local_image_uri, public_image_url, platforms_json, channel_states_json,
        channel_errors_json, channel_ids_json, scheduled_reminder_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '{}', '{}', ?, ?, ?)`,
      [
        input.post_id,
        input.topic_key ?? null,
        input.topic_label ?? null,
        input.headline ?? null,
        input.status,
        input.post_text,
        input.x_post_text ?? null,
        input.facebook_post ?? null,
        input.instagram_caption ?? null,
        input.substack_article !== undefined ? JSON.stringify(input.substack_article) : null,
        input.local_image_uri ?? null,
        input.public_image_url ?? null,
        JSON.stringify(input.platforms),
        JSON.stringify(initialStates),
        input.scheduled_reminder_at ?? null,
        now,
        now,
      ]
    );
    return this.getPost(input.post_id)!;
  }

  updatePost(
    postId: string,
    patch: {
      status?: string;
      headline?: string;
      post_text?: string;
      x_post_text?: string;
      facebook_post?: string;
      instagram_caption?: string;
      substack_article?: string | SubstackArticlePayload;
      local_image_uri?: string | null;
      public_image_url?: string | null;
      channel_states?: Partial<Record<SocialPlatform, string>>;
      channel_errors?: Partial<Record<SocialPlatform, string>>;
      channel_ids?: Record<string, string>;
      permalink?: string | null;
      error?: string | null;
    }
  ): PostItem | null {
    const row = this.driver.getFirstSync<RawPostRow>(
      `SELECT * FROM posts WHERE post_id = ?`,
      [postId]
    );
    if (!row) return null;
    const existingIds = safeJsonParse<Record<string, string>>(row.channel_ids_json, {});
    const mergedIds = patch.channel_ids ? { ...existingIds, ...patch.channel_ids } : existingIds;
    const now = new Date().toISOString();

    this.driver.runSync(
      `UPDATE posts SET
        status = ?,
        headline = ?,
        post_text = ?,
        x_post_text = ?,
        facebook_post = ?,
        instagram_caption = ?,
        substack_article_json = ?,
        local_image_uri = ?,
        public_image_url = ?,
        channel_states_json = ?,
        channel_errors_json = ?,
        channel_ids_json = ?,
        permalink = ?,
        error = ?,
        updated_at = ?
       WHERE post_id = ?`,
      [
        patch.status ?? row.status,
        patch.headline !== undefined ? patch.headline : row.headline,
        patch.post_text !== undefined ? patch.post_text : row.post_text,
        patch.x_post_text !== undefined ? patch.x_post_text : row.x_post_text,
        patch.facebook_post !== undefined ? patch.facebook_post : row.facebook_post,
        patch.instagram_caption !== undefined ? patch.instagram_caption : row.instagram_caption,
        patch.substack_article !== undefined
          ? JSON.stringify(patch.substack_article)
          : row.substack_article_json,
        patch.local_image_uri !== undefined ? patch.local_image_uri : row.local_image_uri,
        patch.public_image_url !== undefined ? patch.public_image_url : row.public_image_url,
        patch.channel_states !== undefined
          ? JSON.stringify(patch.channel_states)
          : row.channel_states_json,
        patch.channel_errors !== undefined
          ? JSON.stringify(patch.channel_errors)
          : row.channel_errors_json,
        JSON.stringify(mergedIds),
        patch.permalink !== undefined ? patch.permalink : row.permalink,
        patch.error !== undefined ? patch.error : row.error,
        now,
        postId,
      ]
    );
    return this.getPost(postId);
  }

  deletePost(postId: string): void {
    this.driver.runSync(`DELETE FROM posts WHERE post_id = ?`, [postId]);
  }

  // ── Schedule & Custom Feeds ───────────────────────────────────────────────

  getSchedule(): ScheduleConfig {
    const row = this.driver.getFirstSync<{
      enabled: number;
      times_json: string;
      timezone: string;
      active_topics_json: string;
      platforms_json: string;
      posts_per_day: number;
      updated_at: string;
    }>(`SELECT * FROM schedule_config WHERE id = 1`);

    if (!row) {
      return {
        config_id: 'local',
        enabled: false,
        cron: '0 9 * * *',
        times: ['09:00'],
        timezone: 'UTC',
        active_topics: DEFAULT_ACTIVE_TOPICS,
        platforms: DEFAULT_SCHEDULE_PLATFORMS,
        posts_per_day: 1,
      };
    }

    const times = safeJsonParse<string[]>(row.times_json, ['09:00']);
    return {
      config_id: 'local',
      enabled: row.enabled === 1,
      cron: times[0] ? `${times[0].split(':')[1] ?? '0'} ${times[0].split(':')[0] ?? '9'} * * *` : '0 9 * * *',
      times,
      timezone: row.timezone,
      active_topics: safeJsonParse<string[]>(row.active_topics_json, DEFAULT_ACTIVE_TOPICS),
      platforms: safeJsonParse<SocialPlatform[]>(row.platforms_json, DEFAULT_SCHEDULE_PLATFORMS),
      posts_per_day: row.posts_per_day,
      updated_at: row.updated_at,
    };
  }

  saveSchedule(patch: Partial<ScheduleConfig>): ScheduleConfig {
    const current = this.getSchedule();
    const times = patch.times && patch.times.length > 0 ? patch.times : current.times ?? ['09:00'];
    const next: ScheduleConfig = {
      ...current,
      ...patch,
      times,
      posts_per_day: patch.posts_per_day ?? times.length,
      updated_at: new Date().toISOString(),
    };
    this.driver.runSync(
      `UPDATE schedule_config SET enabled = ?, times_json = ?, timezone = ?, active_topics_json = ?, platforms_json = ?, posts_per_day = ?, updated_at = ? WHERE id = 1`,
      [
        next.enabled ? 1 : 0,
        JSON.stringify(next.times),
        next.timezone || 'UTC',
        JSON.stringify(next.active_topics),
        JSON.stringify(next.platforms ?? DEFAULT_SCHEDULE_PLATFORMS),
        next.posts_per_day,
        next.updated_at ?? new Date().toISOString(),
      ]
    );
    return this.getSchedule();
  }

  listCustomFeeds(): CustomFeedRecord[] {
    const rows = this.driver.getAllSync<{
      id: string;
      label: string;
      url: string;
      feed_type: string;
      topic_key: string;
      enabled: number;
      created_at: string;
    }>(`SELECT * FROM custom_feeds ORDER BY created_at DESC`);
    return rows.map((r) => ({
      id: r.id,
      label: r.label,
      url: r.url,
      feed_type: (r.feed_type as CustomFeedRecord['feed_type']) || 'rss',
      topic_key: r.topic_key || 'custom',
      enabled: r.enabled === 1,
      created_at: r.created_at,
    }));
  }

  upsertCustomFeed(feed: Omit<CustomFeedRecord, 'created_at'> & { created_at?: string }): CustomFeedRecord {
    const createdAt = feed.created_at ?? new Date().toISOString();
    this.driver.runSync(
      `INSERT INTO custom_feeds (id, label, url, feed_type, topic_key, enabled, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET label = excluded.label, url = excluded.url, feed_type = excluded.feed_type, topic_key = excluded.topic_key, enabled = excluded.enabled`,
      [feed.id, feed.label, feed.url, feed.feed_type, feed.topic_key, feed.enabled ? 1 : 0, createdAt]
    );
    return { ...feed, created_at: createdAt };
  }

  deleteCustomFeed(id: string): void {
    this.driver.runSync(`DELETE FROM custom_feeds WHERE id = ?`, [id]);
  }

  // ── Notifications ─────────────────────────────────────────────────────────

  listNotifications(limit = 50): NotificationItem[] {
    const rows = this.driver.getAllSync<{
      id: string;
      event_type: string;
      title: string;
      message: string;
      post_id: string | null;
      status: string | null;
      error: string | null;
      read: number;
      created_at: number;
    }>(`SELECT * FROM notifications ORDER BY created_at DESC LIMIT ?`, [limit]);
    return rows.map((r) => ({
      id: r.id,
      user_id: 'local',
      event_type: r.event_type,
      title: r.title,
      message: r.message,
      post_id: r.post_id ?? undefined,
      status: r.status ?? undefined,
      error: r.error ?? undefined,
      created_at: r.created_at,
      read: r.read === 1,
    }));
  }

  addNotification(input: {
    id: string;
    event_type: string;
    title: string;
    message: string;
    post_id?: string;
    status?: string;
    error?: string;
    created_at?: number;
  }): NotificationItem {
    const createdAt = input.created_at ?? Date.now();
    this.driver.runSync(
      `INSERT OR REPLACE INTO notifications (id, event_type, title, message, post_id, status, error, read, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`,
      [
        input.id,
        input.event_type,
        input.title,
        input.message,
        input.post_id ?? null,
        input.status ?? null,
        input.error ?? null,
        createdAt,
      ]
    );
    return { ...input, user_id: 'local', created_at: createdAt, read: false };
  }

  markNotificationRead(id?: string): void {
    if (id) {
      this.driver.runSync(`UPDATE notifications SET read = 1 WHERE id = ?`, [id]);
    } else {
      this.driver.runSync(`UPDATE notifications SET read = 1`);
    }
  }

  // ── Installed Models & App Settings ───────────────────────────────────────

  listInstalledModels(): InstalledModelState[] {
    const rows = this.driver.getAllSync<{
      id: string;
      tier: string;
      filename: string;
      file_uri: string;
      sha256: string;
      size_bytes: number;
      installed_at: string;
    }>(`SELECT * FROM installed_models ORDER BY installed_at DESC`);
    return rows.map((r) => ({
      id: r.id,
      tier: r.tier as ModelTierId,
      filename: r.filename,
      fileUri: r.file_uri,
      sha256: r.sha256,
      sizeBytes: r.size_bytes,
      installedAt: r.installed_at,
    }));
  }

  upsertInstalledModel(model: InstalledModelState): void {
    this.driver.runSync(
      `INSERT INTO installed_models (id, tier, filename, file_uri, sha256, size_bytes, installed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET tier = excluded.tier, filename = excluded.filename, file_uri = excluded.file_uri, sha256 = excluded.sha256, size_bytes = excluded.size_bytes, installed_at = excluded.installed_at`,
      [model.id, model.tier, model.filename, model.fileUri, model.sha256, model.sizeBytes, model.installedAt]
    );
  }

  removeInstalledModel(id: string): void {
    this.driver.runSync(`DELETE FROM installed_models WHERE id = ?`, [id]);
  }

  getAppSettings(): LocalAppSettings {
    const row = this.driver.getFirstSync<{
      active_tier: string;
      active_llm_id: string | null;
      memory_mode: string;
      preferred_language: string | null;
      queue_alerts: number;
      publish_success_alerts: number;
      image_host_provider: string;
      cloudinary_cloud_name: string;
      cloudinary_upload_preset: string;
      updated_at: string;
    }>(`SELECT * FROM app_settings WHERE id = 1`);

    if (!row) {
      return {
        active_tier: 'lite',
        active_llm_id: null,
        memory_mode: 'sequential',
        preferred_language: null,
        queue_alerts: true,
        publish_success_alerts: true,
        image_host_provider: 'none',
        cloudinary_cloud_name: '',
        cloudinary_upload_preset: '',
        updated_at: new Date().toISOString(),
      };
    }

    return {
      active_tier: (row.active_tier as ModelTierId) || 'lite',
      active_llm_id: row.active_llm_id,
      memory_mode: (row.memory_mode as RuntimeMemoryMode) || 'sequential',
      preferred_language: row.preferred_language,
      queue_alerts: row.queue_alerts === 1,
      publish_success_alerts: row.publish_success_alerts === 1,
      image_host_provider: (row.image_host_provider as ImageHostProvider) || 'none',
      cloudinary_cloud_name: row.cloudinary_cloud_name || '',
      cloudinary_upload_preset: row.cloudinary_upload_preset || '',
      updated_at: row.updated_at,
    };
  }

  updateAppSettings(patch: Partial<LocalAppSettings>): LocalAppSettings {
    const curr = this.getAppSettings();
    const next: LocalAppSettings = {
      ...curr,
      ...patch,
      updated_at: new Date().toISOString(),
    };
    this.driver.runSync(
      `UPDATE app_settings SET active_tier = ?, active_llm_id = ?, memory_mode = ?, preferred_language = ?, queue_alerts = ?, publish_success_alerts = ?, image_host_provider = ?, cloudinary_cloud_name = ?, cloudinary_upload_preset = ?, updated_at = ? WHERE id = 1`,
      [
        next.active_tier,
        next.active_llm_id,
        next.memory_mode,
        next.preferred_language,
        next.queue_alerts ? 1 : 0,
        next.publish_success_alerts ? 1 : 0,
        next.image_host_provider,
        next.cloudinary_cloud_name,
        next.cloudinary_upload_preset,
        next.updated_at,
      ]
    );
    return this.getAppSettings();
  }

  // ── Analytics ─────────────────────────────────────────────────────────────

  getAnalytics(): AnalyticsData {
    const rows = this.driver.getAllSync<RawPostRow>(`SELECT * FROM posts`);
    const items = rows.map(rowToPostItem);
    const platformBreakdown: Record<SocialPlatform, number> = {
      linkedin: 0,
      twitter: 0,
      substack: 0,
      facebook: 0,
      instagram: 0,
    };
    const topicBreakdown: Record<string, number> = {};

    let publishedCount = 0;
    let partialCount = 0;
    let awaitingCount = 0;
    let failedCount = 0;

    for (const item of items) {
      const s = item.status.toUpperCase();
      if (s === 'PUBLISHED' || s === 'DRAFT_CREATED') publishedCount += 1;
      else if (s === 'PARTIALLY_PUBLISHED') partialCount += 1;
      else if (s === 'AWAITING_APPROVAL' || s === 'DRAFTED' || s === 'PENDING') awaitingCount += 1;
      else if (s === 'FAILED') failedCount += 1;

      for (const p of item.platforms ?? []) {
        platformBreakdown[p] = (platformBreakdown[p] ?? 0) + 1;
      }
      if (item.topic) {
        topicBreakdown[item.topic] = (topicBreakdown[item.topic] ?? 0) + 1;
      }
    }

    const attempted = publishedCount + partialCount + failedCount;
    const successRate = attempted > 0 ? Math.round(((publishedCount + partialCount) / attempted) * 100) : 100;

    return {
      total_posts: items.length,
      totalPublished: publishedCount + partialCount,
      published_count: publishedCount,
      partially_published_count: partialCount,
      totalQueued: awaitingCount,
      awaiting_approval_count: awaitingCount,
      failed_count: failedCount,
      successRate,
      platform_breakdown: platformBreakdown,
      platformBreakdown,
      topic_breakdown: topicBreakdown,
    };
  }

  // ── Portable Backup Export / Import ───────────────────────────────────────

  exportBackupJson(extra?: { credentials?: Record<string, unknown> }): string {
    const rows = this.driver.getAllSync<RawPostRow>(`SELECT * FROM posts ORDER BY created_at DESC`);
    const payload: PostHubBackupPayload = {
      schema_version: 1,
      app: 'postshub',
      exported_at: new Date().toISOString(),
      posts: rows.map(rowToPostItem),
      schedule_config: this.getSchedule(),
      custom_feeds: this.listCustomFeeds(),
      notifications: this.listNotifications(200),
      app_settings: this.getAppSettings(),
      ...(extra?.credentials ? { credentials: extra.credentials } : {}),
    };
    return JSON.stringify(payload, null, 2);
  }

  importBackupJson(raw: string): {
    importedPosts: number;
    importedFeeds: number;
    credentials?: Record<string, unknown>;
  } {
    const parsed = JSON.parse(raw) as Partial<PostHubBackupPayload>;
    if (parsed.schema_version !== 1 || parsed.app !== 'postshub') {
      throw new Error('Unsupported backup format. Expected schema_version 1 for PostHub.');
    }

    let importedPosts = 0;
    let importedFeeds = 0;

    this.driver.execSync('BEGIN TRANSACTION');
    try {
      for (const post of parsed.posts ?? []) {
        if (!post.post_id) continue;
        const now = new Date().toISOString();
        const channelIds = {
          ...(post.linkedin_post_id ? { linkedin_post_id: post.linkedin_post_id } : {}),
          ...(post.x_post_id ? { x_post_id: post.x_post_id } : {}),
          ...(post.substack_url ? { substack_url: post.substack_url } : {}),
          ...(post.facebook_post_id ? { facebook_post_id: post.facebook_post_id } : {}),
          ...(post.instagram_post_id ? { instagram_post_id: post.instagram_post_id } : {}),
        };
        this.driver.runSync(
          `INSERT INTO posts (
            post_id, topic_key, topic_label, headline, status, post_text,
            x_post_text, facebook_post, instagram_caption, substack_article_json,
            local_image_uri, public_image_url, platforms_json, channel_states_json,
            channel_errors_json, channel_ids_json, permalink, error, scheduled_reminder_at,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(post_id) DO UPDATE SET
            status = excluded.status,
            headline = excluded.headline,
            post_text = excluded.post_text,
            x_post_text = excluded.x_post_text,
            facebook_post = excluded.facebook_post,
            instagram_caption = excluded.instagram_caption,
            substack_article_json = excluded.substack_article_json,
            platforms_json = excluded.platforms_json,
            channel_states_json = excluded.channel_states_json,
            channel_errors_json = excluded.channel_errors_json,
            channel_ids_json = excluded.channel_ids_json,
            permalink = excluded.permalink,
            error = excluded.error,
            updated_at = excluded.updated_at`,
          [
            post.post_id,
            post.topic ?? null,
            post.topic_label ?? null,
            post.headline ?? null,
            post.status ?? 'DRAFTED',
            post.post_text ?? post.content ?? '',
            post.x_post_text ?? null,
            post.facebook_post ?? post.facebook_post_text ?? null,
            post.instagram_caption ?? null,
            post.substack_article !== undefined ? JSON.stringify(post.substack_article) : null,
            post.mediaUrls?.[0]?.startsWith('file://') ? post.mediaUrls[0] : null,
            post.image_url?.startsWith('http') ? post.image_url : null,
            JSON.stringify(post.platforms ?? []),
            JSON.stringify(post.channel_states ?? {}),
            JSON.stringify(post.channel_errors ?? {}),
            JSON.stringify(channelIds),
            post.permalink ?? null,
            post.error ?? null,
            post.scheduledFor ?? null,
            post.created_at ?? now,
            now,
          ]
        );
        importedPosts += 1;
      }

      if (parsed.schedule_config) {
        this.saveSchedule(parsed.schedule_config);
      }

      for (const feed of parsed.custom_feeds ?? []) {
        if (!feed.id || !feed.url) continue;
        this.upsertCustomFeed(feed);
        importedFeeds += 1;
      }

      if (parsed.app_settings) {
        this.updateAppSettings({
          memory_mode: parsed.app_settings.memory_mode,
          preferred_language: parsed.app_settings.preferred_language,
          queue_alerts: parsed.app_settings.queue_alerts,
          publish_success_alerts: parsed.app_settings.publish_success_alerts,
          image_host_provider: parsed.app_settings.image_host_provider,
          cloudinary_cloud_name: parsed.app_settings.cloudinary_cloud_name,
          cloudinary_upload_preset: parsed.app_settings.cloudinary_upload_preset,
        });
      }

      this.driver.execSync('COMMIT');
    } catch (err) {
      this.driver.execSync('ROLLBACK');
      throw err;
    }

    return {
      importedPosts,
      importedFeeds,
      credentials: parsed.credentials,
    };
  }

  clearAllData(): void {
    this.driver.execSync('BEGIN TRANSACTION');
    try {
      this.driver.execSync(`DELETE FROM posts; DELETE FROM custom_feeds; DELETE FROM notifications;`);
      const now = new Date().toISOString();
      this.driver.runSync(
        `UPDATE schedule_config SET enabled = 0, times_json = '["09:00"]', active_topics_json = ?, platforms_json = ?, posts_per_day = 1, updated_at = ? WHERE id = 1`,
        [JSON.stringify(DEFAULT_ACTIVE_TOPICS), JSON.stringify(DEFAULT_SCHEDULE_PLATFORMS), now]
      );
      this.driver.execSync('COMMIT');
    } catch (err) {
      this.driver.execSync('ROLLBACK');
      throw err;
    }
  }
}
