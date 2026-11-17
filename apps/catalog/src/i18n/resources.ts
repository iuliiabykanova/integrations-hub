import i18next from 'i18next';
import { CATALOG_NS } from './namespace';
import en from './locales/en/catalog.json';
import ru from './locales/ru/catalog.json';

// The catalog keeps its texts in its own namespace and adds them to whatever i18next
// instance is already running: its own when it runs standalone, the shell's when it is
// loaded as a remote (i18next is a shared singleton). Switching the language in the shell
// then switches the catalog too. i18next must be initialized before this module runs.
// Import this module for its side effect from every exposed module that renders texts.

const bundles = {
  en,
  // English is the reference locale: a key missing in ru fails `tsc`.
  ru: ru satisfies typeof en,
};

for (const [lng, bundle] of Object.entries(bundles)) {
  if (!i18next.hasResourceBundle(lng, CATALOG_NS)) {
    i18next.addResourceBundle(lng, CATALOG_NS, bundle);
  }
}
