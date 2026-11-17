import 'i18next';
import type en from './locales/en/translation.json';

// Type translation keys against the English locale, so `t('nav.hom')` fails `tsc`.
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: {
      translation: typeof en;
    };
  }
}
