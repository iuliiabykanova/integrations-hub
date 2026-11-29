import type { Service, ServiceCategory } from '@integrations-hub/contracts';
import en from '../i18n/locales/en/catalog.json';

// The catalog's view of the services the API returns (GET /api/services). Names and
// descriptions are UI texts in the locales under services.<id>.

/** Filter order in the UI. `satisfies` keeps it in line with the API contract. */
export const serviceCategories = [
  'logistics',
  'payments',
  'analytics',
] as const satisfies readonly ServiceCategory[];

export type ServiceId = keyof typeof en.services;

/** A service the catalog can show: one whose id has texts in the locales. */
export interface CatalogService extends Service {
  id: ServiceId;
}

const knownIds = new Set<string>(Object.keys(en.services));
const knownCategories = new Set<string>(serviceCategories);

function isCatalogService(value: unknown): value is CatalogService {
  if (typeof value !== 'object' || value === null) return false;
  const { id, category } = value as Record<string, unknown>;
  return (
    typeof id === 'string' &&
    knownIds.has(id) &&
    typeof category === 'string' &&
    knownCategories.has(category)
  );
}

/**
 * Keep the services this version of the catalog knows. The API and the remote are deployed
 * separately, so the API may already return a service this build has no texts for: it is
 * skipped instead of showing a raw id.
 */
export function toCatalogServices(items: readonly unknown[]): CatalogService[] {
  return items.filter(isCatalogService);
}
