import type { PostItem, QueueItem, SocialPlatform } from '@/types';

export const SUPPORTED_PLATFORMS: readonly SocialPlatform[] = [
  'linkedin',
  'twitter',
  'substack',
  'facebook',
  'instagram',
] as const;

export interface PlatformMetadata {
  id: SocialPlatform;
  label: string;
  color: string;
  bgColor: string;
  maxChars?: number;
}

export const PLATFORM_CONFIG: Record<SocialPlatform, PlatformMetadata> = {
  linkedin: {
    id: 'linkedin',
    label: 'LinkedIn',
    color: '#0A66C2',
    bgColor: 'rgba(10, 102, 194, 0.12)',
    maxChars: 3000,
  },
  twitter: {
    id: 'twitter',
    label: 'X (Twitter)',
    color: '#FFFFFF',
    bgColor: 'rgba(255, 255, 255, 0.1)',
    maxChars: 280,
  },
  substack: {
    id: 'substack',
    label: 'Substack',
    color: '#FF6719',
    bgColor: 'rgba(255, 103, 25, 0.12)',
    maxChars: 5000,
  },
  facebook: {
    id: 'facebook',
    label: 'Facebook',
    color: '#1877F2',
    bgColor: 'rgba(24, 119, 242, 0.12)',
    maxChars: 5000,
  },
  instagram: {
    id: 'instagram',
    label: 'Instagram',
    color: '#E4405F',
    bgColor: 'rgba(228, 64, 95, 0.12)',
    maxChars: 2200,
  },
};

/**
 * Safely extracts target platforms from a PostItem or QueueItem with fallback to ['linkedin'].
 */
export function getPostPlatforms(
  item: Partial<PostItem | QueueItem> | null | undefined
): SocialPlatform[] {
  if (!item) return ['linkedin'];
  if (
    'target_platforms' in item &&
    Array.isArray(item.target_platforms) &&
    item.target_platforms.length > 0
  ) {
    return item.target_platforms;
  }
  if (
    'platforms' in item &&
    Array.isArray(item.platforms) &&
    item.platforms.length > 0
  ) {
    return item.platforms;
  }
  if ('platform' in item && item.platform) {
    return [item.platform as SocialPlatform];
  }
  return ['linkedin'];
}

/**
 * Returns the human-readable brand label for a social platform.
 */
export function getPlatformLabel(platform: SocialPlatform): string {
  return PLATFORM_CONFIG[platform]?.label || platform;
}

/**
 * Returns the brand hex color for a social platform.
 */
export function getPlatformColor(platform: SocialPlatform): string {
  return PLATFORM_CONFIG[platform]?.color || '#FFFFFF';
}
