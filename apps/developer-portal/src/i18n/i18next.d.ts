import 'i18next';
import type { DEVELOPER_PORTAL_NS } from './namespace';
import type en from './locales/en/developerPortal.json';

// Type translation keys against the English locale, so a misspelt key fails `tsc`.
// The namespace name comes from the same constant the runtime setup uses.
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: typeof DEVELOPER_PORTAL_NS;
    resources: {
      [DEVELOPER_PORTAL_NS]: typeof en;
    };
  }
}
