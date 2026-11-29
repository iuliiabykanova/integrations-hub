// UI texts straight from the apps' locales, so tests find elements the way users do (by role
// and visible name) and keep working when a wording changes.
import catalogEn from '../apps/catalog/src/i18n/locales/en/catalog.json' with { type: 'json' };
import catalogRu from '../apps/catalog/src/i18n/locales/ru/catalog.json' with { type: 'json' };
import portalEn from '../apps/developer-portal/src/i18n/locales/en/developerPortal.json' with { type: 'json' };
import portalRu from '../apps/developer-portal/src/i18n/locales/ru/developerPortal.json' with { type: 'json' };
import shellEn from '../apps/shell/src/i18n/locales/en/translation.json' with { type: 'json' };
import shellRu from '../apps/shell/src/i18n/locales/ru/translation.json' with { type: 'json' };

export const en = { shell: shellEn, catalog: catalogEn, portal: portalEn };
export const ru = { shell: shellRu, catalog: catalogRu, portal: portalRu };

/** i18next-style interpolation: fill('Revoke key {{name}}', { name: 'CRM' }). */
export function fill(text: string, values: Record<string, string>) {
  return text.replace(/\{\{(\w+)\}\}/g, (_, key: string) => values[key] ?? '');
}
