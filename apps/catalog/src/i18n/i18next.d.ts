import 'i18next';
import type { CATALOG_NS } from './namespace';
import type en from './locales/en/catalog.json';

// Type translation keys against the English locale, so `t('servicez.x')` fails `tsc`.
// The namespace name comes from the same constant the runtime setup uses.
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: typeof CATALOG_NS;
    resources: {
      [CATALOG_NS]: typeof en;
    };
  }
}
