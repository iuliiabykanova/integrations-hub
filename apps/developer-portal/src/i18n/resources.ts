import i18next from 'i18next';
import { DEVELOPER_PORTAL_NS } from './namespace';
import en from './locales/en/developerPortal.json';
import ru from './locales/ru/developerPortal.json';

// The portal keeps its texts in its own namespace and adds them to whatever i18next instance
// is already running: its own when it runs standalone, the shell's when it is loaded as a
// remote (i18next is a shared singleton). Switching the language in the shell then switches
// the portal too. i18next must be initialized before this module runs.

const bundles = {
  en,
  // English is the reference locale: a key missing in ru fails `tsc`.
  ru: ru satisfies typeof en,
};

for (const [lng, bundle] of Object.entries(bundles)) {
  if (!i18next.hasResourceBundle(lng, DEVELOPER_PORTAL_NS)) {
    i18next.addResourceBundle(lng, DEVELOPER_PORTAL_NS, bundle);
  }
}
