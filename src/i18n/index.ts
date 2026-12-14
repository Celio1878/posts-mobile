import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';
import pt from './pt.json';

export type SupportedLanguage = 'pt' | 'en';

export function resolveLanguageFromLocale(locale?: string | null): SupportedLanguage {
  if (!locale) return 'en';
  const normalized = locale.toLowerCase();
  return normalized.startsWith('pt') ? 'pt' : 'en';
}

export function getDeviceLanguage(): SupportedLanguage {
  try {
    // Safely attempt dynamic load so missing native module never crashes module evaluation
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Localization = require('expo-localization');
    const locales = Localization.getLocales?.();
    if (locales && locales.length > 0) {
      for (const loc of locales) {
        const langCode = loc.languageCode || loc.languageTag;
        if (langCode) {
          return resolveLanguageFromLocale(langCode);
        }
      }
    }
  } catch {
    // Graceful fallback when ExpoLocalization native module is not yet compiled
  }

  try {
    const locale =
      typeof Intl !== 'undefined' && Intl.DateTimeFormat
        ? Intl.DateTimeFormat().resolvedOptions().locale
        : undefined;
    return resolveLanguageFromLocale(locale);
  } catch {
    return 'en';
  }
}

export function syncAppLanguage(): SupportedLanguage {
  const detected = getDeviceLanguage();
  if (i18next.language !== detected) {
    i18next.changeLanguage(detected);
  }
  return detected;
}

i18next
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      pt: { translation: pt },
    },
    lng: getDeviceLanguage(),
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false,
    },
  });

export default i18next;
