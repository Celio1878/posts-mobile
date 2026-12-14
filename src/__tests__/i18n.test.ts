import { describe, it, expect } from 'bun:test';
import i18n, { resolveLanguageFromLocale } from '@/i18n';
import en from '@/i18n/en.json';
import pt from '@/i18n/pt.json';

function getLeafKeys(obj: Record<string, any>, prefix = ''): string[] {
  let keys: string[] = [];
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      keys = keys.concat(getLeafKeys(value, fullKey));
    } else {
      keys.push(fullKey);
    }
  }
  return keys;
}

describe('PostHub Mobile i18n', () => {
  describe('resolveLanguageFromLocale', () => {
    it('resolves Portuguese variants to "pt"', () => {
      expect(resolveLanguageFromLocale('pt-BR')).toBe('pt');
      expect(resolveLanguageFromLocale('pt-PT')).toBe('pt');
      expect(resolveLanguageFromLocale('pt')).toBe('pt');
      expect(resolveLanguageFromLocale('PT-br')).toBe('pt');
    });

    it('resolves English variants to "en"', () => {
      expect(resolveLanguageFromLocale('en-US')).toBe('en');
      expect(resolveLanguageFromLocale('en-GB')).toBe('en');
      expect(resolveLanguageFromLocale('en')).toBe('en');
      expect(resolveLanguageFromLocale('EN-us')).toBe('en');
    });

    it('defaults to "en" for unsupported languages or null/undefined', () => {
      expect(resolveLanguageFromLocale('es-ES')).toBe('en');
      expect(resolveLanguageFromLocale('fr-FR')).toBe('en');
      expect(resolveLanguageFromLocale('de-DE')).toBe('en');
      expect(resolveLanguageFromLocale('ja-JP')).toBe('en');
      expect(resolveLanguageFromLocale(null)).toBe('en');
      expect(resolveLanguageFromLocale(undefined)).toBe('en');
      expect(resolveLanguageFromLocale('')).toBe('en');
    });
  });

  describe('Translation Parity (en vs pt)', () => {
    const enKeys = getLeafKeys(en).sort();
    const ptKeys = getLeafKeys(pt).sort();

    it('has identical keys in en.json and pt.json', () => {
      expect(enKeys).toEqual(ptKeys);
    });

    it('has non-empty values for all keys', () => {
      for (const key of enKeys) {
        const parts = key.split('.');
        let enVal: any = en;
        let ptVal: any = pt;
        for (const part of parts) {
          enVal = enVal?.[part];
          ptVal = ptVal?.[part];
        }
        expect(typeof enVal).toBe('string');
        expect(enVal.trim().length).toBeGreaterThan(0);
        expect(typeof ptVal).toBe('string');
        expect(ptVal.trim().length).toBeGreaterThan(0);
      }
    });
  });

  describe('Pluralization and Interpolation', () => {
    it('correctly interpolates postsCount in English', () => {
      expect(i18n.t('dashboard.postsCount', { lng: 'en', count: 0 })).toBe('0 posts');
      expect(i18n.t('dashboard.postsCount', { lng: 'en', count: 1 })).toBe('1 post');
      expect(i18n.t('dashboard.postsCount', { lng: 'en', count: 5 })).toBe('5 posts');
    });

    it('correctly interpolates postsCount in Portuguese', () => {
      expect(i18n.t('dashboard.postsCount', { lng: 'pt', count: 0 })).toBe('0 publicações');
      expect(i18n.t('dashboard.postsCount', { lng: 'pt', count: 1 })).toBe('1 publicação');
      expect(i18n.t('dashboard.postsCount', { lng: 'pt', count: 5 })).toBe('5 publicações');
    });
  });
});
