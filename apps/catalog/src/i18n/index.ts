// i18next setup for running the catalog standalone. When the catalog is loaded into the
// shell, the shell initializes i18next and this module is not used.
import i18n from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';
import { CATALOG_NS } from './namespace';

i18n.on('languageChanged', (lng) => {
  // lng is what was detected (e.g. ru-RU); resolvedLanguage is the supported language
  // actually in use (ru), which is what the page content is in.
  document.documentElement.lang = i18n.resolvedLanguage ?? lng;
});

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    // Match the type declarations (i18next.d.ts): standalone, the catalog namespace is the
    // default one. Inside the shell the default stays the shell's, so catalog components
    // still pass CATALOG_NS explicitly.
    ns: [CATALOG_NS],
    defaultNS: CATALOG_NS,
    supportedLngs: ['en', 'ru'],
    nonExplicitSupportedLngs: true,
    fallbackLng: 'en',
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
    },
    interpolation: {
      escapeValue: false,
    },
  });
