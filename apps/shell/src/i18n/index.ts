import i18n from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';
import en from './locales/en/translation.json';
import ru from './locales/ru/translation.json';

export const supportedLanguages = ['en', 'ru'] as const;
export type SupportedLanguage = (typeof supportedLanguages)[number];

export const resources = {
  en: { translation: en },
  // English is the reference locale: a key missing in ru fails `tsc`.
  ru: { translation: ru satisfies typeof en },
} as const;

i18n.on('languageChanged', (lng) => {
  document.documentElement.lang = lng;
});

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    supportedLngs: supportedLanguages,
    // Map regional codes like ru-RU to ru.
    nonExplicitSupportedLngs: true,
    fallbackLng: 'en',
    detection: {
      // A choice made in the language switcher wins over the browser setting.
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
    },
    interpolation: {
      // React already escapes rendered values.
      escapeValue: false,
    },
  });

export default i18n;
