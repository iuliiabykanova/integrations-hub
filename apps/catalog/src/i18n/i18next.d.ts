import 'i18next';
import type en from './locales/en/catalog.json';

// Type translation keys against the English locale, so `t('servicez.x')` fails `tsc`.
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'catalog';
    resources: {
      catalog: typeof en;
    };
  }
}
