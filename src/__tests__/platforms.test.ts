import { describe, expect, test } from 'bun:test';
import {
  SUPPORTED_PLATFORMS,
  PLATFORM_CONFIG,
  getPostPlatforms,
  getPlatformLabel,
  getPlatformColor,
} from '../constants/platforms';
import type { PostItem, QueueItem, SocialPlatform } from '../types';

describe('platform constants and helpers', () => {
  test('defines exactly 5 supported platforms', () => {
    expect(SUPPORTED_PLATFORMS).toEqual([
      'linkedin',
      'twitter',
      'substack',
      'facebook',
      'instagram',
    ]);
  });

  test('each supported platform has valid metadata in PLATFORM_CONFIG', () => {
    for (const p of SUPPORTED_PLATFORMS) {
      const config = PLATFORM_CONFIG[p];
      expect(config).toBeDefined();
      expect(config.id).toBe(p);
      expect(typeof config.label).toBe('string');
      expect(config.color.startsWith('#')).toBe(true);
      expect(config.bgColor.startsWith('rgba')).toBe(true);
      if (config.maxChars) {
        expect(config.maxChars).toBeGreaterThan(0);
      }
    }
  });

  test('getPlatformLabel returns correct readable name', () => {
    expect(getPlatformLabel('twitter')).toBe('X (Twitter)');
    expect(getPlatformLabel('linkedin')).toBe('LinkedIn');
    expect(getPlatformLabel('substack')).toBe('Substack');
  });

  test('getPlatformColor returns correct hex color', () => {
    expect(getPlatformColor('linkedin')).toBe('#0A66C2');
    expect(getPlatformColor('substack')).toBe('#FF6719');
  });

  describe('getPostPlatforms fallback resolution', () => {
    test('returns ["linkedin"] for null or undefined item', () => {
      expect(getPostPlatforms(null)).toEqual(['linkedin']);
      expect(getPostPlatforms(undefined)).toEqual(['linkedin']);
      expect(getPostPlatforms({})).toEqual(['linkedin']);
    });

    test('prefers target_platforms when non-empty', () => {
      const item: Partial<QueueItem> = {
        target_platforms: ['twitter', 'facebook'],
        platforms: ['linkedin'],
        platform: 'substack',
      };
      expect(getPostPlatforms(item)).toEqual(['twitter', 'facebook']);
    });

    test('falls back to platforms array when target_platforms is missing', () => {
      const item: Partial<PostItem> = {
        platforms: ['substack', 'instagram'],
        platform: 'linkedin',
      };
      expect(getPostPlatforms(item)).toEqual(['substack', 'instagram']);
    });

    test('falls back to single platform string when arrays are missing', () => {
      const item: Partial<PostItem> = {
        platform: 'facebook',
      };
      expect(getPostPlatforms(item)).toEqual(['facebook']);
    });

    test('returns ["linkedin"] if arrays are empty', () => {
      const item: Partial<PostItem> = {
        platforms: [],
        target_platforms: [],
      } as any;
      expect(getPostPlatforms(item)).toEqual(['linkedin']);
    });
  });

  describe('platform post counts for history filtering', () => {
    test('accurately tallies multi-platform and single-platform posts', () => {
      const mockPosts: Partial<PostItem>[] = [
        { id: '1', platforms: ['linkedin', 'twitter'] },
        { id: '2', platforms: ['linkedin', 'substack'] },
        { id: '3', platforms: ['instagram', 'facebook'] },
        { id: '4', platforms: ['twitter'] },
      ];

      const counts: Record<string, number> = { all: mockPosts.length };
      for (const p of SUPPORTED_PLATFORMS) {
        counts[p] = mockPosts.filter((post) => getPostPlatforms(post as PostItem).includes(p)).length;
      }

      expect(counts.all).toBe(4);
      expect(counts.linkedin).toBe(2);
      expect(counts.twitter).toBe(2);
      expect(counts.substack).toBe(1);
      expect(counts.instagram).toBe(1);
      expect(counts.facebook).toBe(1);
    });

    test('handles empty posts list gracefully with zeroes', () => {
      const mockPosts: PostItem[] = [];
      const counts: Record<string, number> = { all: mockPosts.length };
      for (const p of SUPPORTED_PLATFORMS) {
        counts[p] = mockPosts.filter((post) => getPostPlatforms(post).includes(p)).length;
      }

      expect(counts.all).toBe(0);
      expect(counts.linkedin).toBe(0);
      expect(counts.twitter).toBe(0);
      expect(counts.substack).toBe(0);
      expect(counts.facebook).toBe(0);
      expect(counts.instagram).toBe(0);
    });
  });
});
