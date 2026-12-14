export type SocialPlatform = 'linkedin' | 'twitter' | 'substack' | 'facebook' | 'instagram';

export type QueueStatus = 'AWAITING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'pending' | 'approved' | 'rejected';

export interface SubstackArticlePayload {
  title?: string;
  subtitle?: string;
  body_html?: string;
}

export interface PostItem {
  id?: string;
  post_id: string;
  topic?: string;
  topic_label?: string;
  headline?: string;
  status: 'PENDING' | 'PUBLISHED' | 'FAILED' | 'SCHEDULED' | 'pending' | 'published' | 'failed' | 'scheduled' | string;
  content?: string;
  post_text?: string;
  x_post_text?: string;
  facebook_post?: string;
  facebook_post_text?: string;
  instagram_caption?: string;
  substack_article?: string | SubstackArticlePayload;
  image_s3_key?: string;
  image_url?: string;
  mediaUrls?: string[];
  created_at: string;
  scheduledFor?: string;
  platform?: SocialPlatform;
  platforms?: SocialPlatform[];
  linkedin_post_id?: string;
  x_post_id?: string;
  substack_post_id?: string;
  substack_url?: string;
  externalUrl?: string;
  facebook_post_id?: string;
  instagram_post_id?: string;
  error?: string;
  channel_states?: Partial<Record<SocialPlatform, string>>;
  channel_errors?: Partial<Record<SocialPlatform, string>>;
  permalink?: string;
}

export interface QueueItem {
  id?: string;
  post_id: string;
  topic?: string;
  topic_label?: string;
  headline?: string;
  content?: string;
  post_text: string;
  x_post_text?: string;
  facebook_post?: string;
  facebook_post_text?: string;
  instagram_caption?: string;
  substack_article?: string | SubstackArticlePayload;
  image_s3_key?: string;
  image_url?: string;
  mediaUrls?: string[];
  status: 'AWAITING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'pending' | 'approved' | 'rejected' | string;
  created_at: string;
  scheduledFor?: string;
  task_token?: string;
  platform?: SocialPlatform;
  platforms?: SocialPlatform[];
  target_platforms?: SocialPlatform[];
}

export interface ScheduleConfig {
  config_id: string;
  cron: string;
  times?: string[];
  timezone?: string;
  active_topics: string[];
  platforms?: SocialPlatform[];
  posts_per_day: number;
  enabled: boolean;
  updated_at?: string;
}

export interface AnalyticsData {
  total_posts?: number;
  totalPublished?: number;
  published_count?: number;
  partially_published_count?: number;
  totalQueued?: number;
  awaiting_approval_count?: number;
  failed_count?: number;
  successRate?: number;
  averageEngagement?: number;
  platform_breakdown?: Record<SocialPlatform, number>;
  platformBreakdown?: Record<SocialPlatform, number>;
  topic_breakdown?: Record<string, number>;
}

export interface DraftItem {
  user_id: string;
  draft_id: string;
  topic?: string;
  title?: string;
  content: string;
  platforms?: SocialPlatform[];
  updated_at: string;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  event_type?: string;
  title?: string;
  message: string;
  post_id?: string;
  status?: string;
  error?: string;
  created_at: number;
  read?: boolean;
}

export interface UserSettings {
  user_id?: string;
  expo_push_token?: string;
  autoPublish?: boolean;
  notifications?: {
    queueAlerts: boolean;
    publishSuccess: boolean;
    weeklyReport: boolean;
  };
  connectedPlatforms?: Record<SocialPlatform, boolean>;
  configuredPlatforms?: Record<SocialPlatform, boolean>;
  linkedin_access_token?: string;
  linkedin_refresh_token?: string;
  linkedin_author_urn?: string;
  linkedin_client_id?: string;
  linkedin_client_secret?: string;
  x_oauth2_access_token?: string;
  x_oauth2_refresh_token?: string;
  x_username?: string;
  x_access_token?: string;
  x_access_token_secret?: string;
  x_bearer_token?: string;
  x_consumer_key?: string;
  x_consumer_key_secret?: string;
  x_client_id?: string;
  x_client_secret?: string;
  meta_user_access_token?: string;
  facebook_access_token?: string;
  facebook_page_id?: string;
  facebook_app_id?: string;
  facebook_app_secret?: string;
  instagram_access_token?: string;
  instagram_account_id?: string;
  imgbb_api_key?: string;
  substack_api_key?: string;
  substack_session_cookie?: string;
  substack_connect_sid?: string;
  substack_user_agent?: string;
  substack_send_email?: boolean;
  substack_publication_id?: string;
  meta_page_token_permanent?: boolean;
  substack_email?: string;
  substack_password?: string;
  substack_publication_url?: string;
  is_admin?: boolean;
  is_pro?: boolean;
  credential_health?: Record<string, 'valid' | 'expired' | 'missing'>;
  oauth_providers_available?: Record<string, boolean>;
  updated_at?: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string | null;
  photoURL: string | null;
  isPro: boolean;
  createdAt: number;
}

export interface MetaPageOption {
  id: string;
  name: string;
  access_token?: string;
  has_instagram: boolean;
  instagram_id?: string;
  instagram_username?: string;
}

export interface OAuthStartResponse {
  available: boolean;
  mode?: 'redirect' | 'oob';
  platform?: string;
  auth_url?: string;
  oauth_token?: string;
  state?: string;
  reason?: string;
  token_tool_url?: string;
  message?: string;
}

export interface OAuthExchangeResponse {
  success: boolean;
  platform: string;
  discovered: Record<string, any>;
  pages?: MetaPageOption[];
  settings: UserSettings;
  message?: string;
}
