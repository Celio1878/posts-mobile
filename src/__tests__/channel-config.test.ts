import { describe, expect, mock, test } from 'bun:test';
import type { SocialPlatform, UserSettings } from '../types';

mock.module('lucide-react-native', () => {
  const DummyIcon = () => null;
  return {
    AlertCircle: DummyIcon,
    BookOpen: DummyIcon,
    Check: DummyIcon,
    CheckCircle2: DummyIcon,
    ChevronDown: DummyIcon,
    ChevronRight: DummyIcon,
    ChevronUp: DummyIcon,
    Copy: DummyIcon,
    ExternalLink: DummyIcon,
    Eye: DummyIcon,
    EyeOff: DummyIcon,
    KeyRound: DummyIcon,
    Save: DummyIcon,
    ShieldCheck: DummyIcon,
    Trash2: DummyIcon,
    Wand2: DummyIcon,
    X: DummyIcon,
    Zap: DummyIcon,
  };
});
const { isChannelConfigured, checkChannelChangesAndCompleteness, getPlatformBrandColor } = await import('../components/ChannelConfigModal');

describe('channel credentials', () => {
  const channels: [SocialPlatform, UserSettings][] = [
    ['linkedin', { linkedin_author_urn: 'urn:li:person:1', linkedin_access_token: '********' }],
    ['twitter', { x_consumer_key: '********', x_consumer_key_secret: '********', x_access_token: '********', x_access_token_secret: '********' }],
    ['substack', { substack_publication_id: 'my-publication', substack_session_cookie: '********' } as UserSettings],
    ['facebook', { facebook_page_id: '********', facebook_access_token: '********' }],
    ['instagram', { instagram_account_id: '********', instagram_access_token: '********' }],
  ];

  for (const [platform, fields] of channels) {
    test(`${platform} requires all publisher credentials from server readback`, () => {
      expect(isChannelConfigured(platform, { connectedPlatforms: {} as Record<SocialPlatform, boolean>, ...fields })).toBe(true);
      for (const field of Object.keys(fields) as (keyof UserSettings)[]) {
        expect(isChannelConfigured(platform, { ...fields, [field]: '' })).toBe(false);
      }
      expect(isChannelConfigured(platform, { connectedPlatforms: { [platform]: true } as Record<SocialPlatform, boolean> })).toBe(false);
    });
  }

  test('Substack accepts either session cookie or unified api key', () => {
    expect(isChannelConfigured('substack', { substack_publication_id: 'news', substack_session_cookie: '********' } as UserSettings)).toBe(true);
    expect(isChannelConfigured('substack', { substack_publication_id: 'news', substack_api_key: '********' })).toBe(true);
  });

  test('Twitter accepts OAuth 2.0 token or all 4 OAuth 1.0a credentials', () => {
    expect(isChannelConfigured('twitter', { x_oauth2_access_token: 'oauth2_tok' })).toBe(true);
    expect(isChannelConfigured('twitter', {
      x_consumer_key: 'ck_123',
      x_consumer_key_secret: 'cs_123',
      x_access_token: 'tok_123',
      x_access_token_secret: 'sec_123',
    })).toBe(true);
    expect(isChannelConfigured('twitter', {
      x_access_token: 'tok_123',
      x_access_token_secret: 'sec_123',
    })).toBe(false);
  });

  test('Meta is configured if either Facebook or Instagram is configured', () => {
    expect(isChannelConfigured('meta', { facebook_page_id: 'p1', facebook_access_token: 'tok' })).toBe(true);
    expect(isChannelConfigured('meta', {})).toBe(false);
  });

  test('getPlatformBrandColor returns platform hex colors', () => {
    expect(getPlatformBrandColor('linkedin')).toBe('#0077B5');
    expect(getPlatformBrandColor('facebook')).toBe('#1877F2');
    expect(getPlatformBrandColor('instagram')).toBe('#E1306C');
    expect(getPlatformBrandColor('substack')).toBe('#FF6719');
    expect(getPlatformBrandColor('twitter')).toBe('#334155');
  });

  test('reports disconnected channels when credentials are cleared', () => {
    for (const [platform] of channels) {
      expect(isChannelConfigured(platform, null)).toBe(false);
      expect(isChannelConfigured(platform, undefined)).toBe(false);
      expect(isChannelConfigured(platform, {})).toBe(false);
    }
  });

  describe('checkChannelChangesAndCompleteness', () => {
    test('linkedin: detects no changes when values match original settings', () => {
      const orig: UserSettings = { linkedin_author_urn: 'urn:li:person:123', linkedin_access_token: 'tok-abc' };
      const res = checkChannelChangesAndCompleteness('linkedin', {
        linkedinUrn: 'urn:li:person:123',
        linkedinToken: 'tok-abc',
      }, orig);
      expect(res.hasChanges).toBe(false);
      expect(res.isComplete).toBe(true);
    });

    test('linkedin: detects incomplete fields when token is missing', () => {
      const orig: UserSettings = { linkedin_author_urn: 'urn:li:person:123', linkedin_access_token: 'tok-abc' };
      const res = checkChannelChangesAndCompleteness('linkedin', {
        linkedinUrn: 'urn:li:person:456',
        linkedinToken: '   ',
      }, orig);
      expect(res.hasChanges).toBe(true);
      expect(res.isComplete).toBe(false);
    });

    test('twitter: requires all 4 tokens and detects change', () => {
      const res = checkChannelChangesAndCompleteness('twitter', {
        xApiKey: 'key',
        xApiSecret: 'secret',
        xAccessToken: 'token',
        xAccessSecret: '',
      }, null);
      expect(res.hasChanges).toBe(true);
      expect(res.isComplete).toBe(false);

      const completeRes = checkChannelChangesAndCompleteness('twitter', {
        xApiKey: 'key',
        xApiSecret: 'secret',
        xAccessToken: 'token',
        xAccessSecret: 'sec',
      }, null);
      expect(completeRes.hasChanges).toBe(true);
      expect(completeRes.isComplete).toBe(true);
    });

    test('substack: validates slug and cookie', () => {
      const invalidSlug = checkChannelChangesAndCompleteness('substack', {
        substackPubId: '-invalid-slug',
        substackCookie: 'sess-cookie',
      }, null);
      expect(invalidSlug.hasChanges).toBe(true);
      expect(invalidSlug.isComplete).toBe(false);

      const valid = checkChannelChangesAndCompleteness('substack', {
        substackPubId: 'tech-news',
        substackCookie: 'sess-cookie',
      }, null);
      expect(valid.hasChanges).toBe(true);
      expect(valid.isComplete).toBe(true);
    });
  });
});