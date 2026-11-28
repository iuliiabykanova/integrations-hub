// i18next setup for running the portal standalone. When the portal is loaded into the
// shell, the shell initializes i18next and this module is not used.
import i18n from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';
import { DEVELOPER_PORTAL_NS } from './namespace';

i18n.on('languageChanged', (lng) => {
  // lng is what was detected (e.g. ru-RU); resolvedLanguage is the supported language
  // actually in use (ru), which is what the page content is in.
  document.documentElement.lang = i18n.resolvedLanguage ?? lng;
});

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    // Match the type declarations (i18next.d.ts): standalone, the portal namespace is the
    // default one. Inside the shell the default stays the shell's, so portal components
    // still pass DEVELOPER_PORTAL_NS explicitly.
    ns: [DEVELOPER_PORTAL_NS],
    defaultNS: DEVELOPER_PORTAL_NS,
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
