import i18next from 'i18next';
import { toCatalogServices, type CatalogService } from '../data/services';
import { CATALOG_NS } from '../i18n/namespace';

// A relative URL: on the shell's page it goes to the shell's origin, standalone to the
// catalog's own; both dev servers (and nginx in production) proxy /api to the API.
const SERVICES_URL = '/api/services';

/** GET /api/services, reduced to the services this catalog can show. */
export async function fetchServices(signal?: AbortSignal): Promise<CatalogService[]> {
  const response = await fetch(SERVICES_URL, { signal });
  if (!response.ok) {
    throw new Error(
      i18next.t('errors.servicesRequest', { ns: CATALOG_NS, status: response.status }),
    );
  }
  const data: unknown = await response.json();
  if (!Array.isArray(data)) {
    throw new Error(i18next.t('errors.servicesInvalid', { ns: CATALOG_NS }));
  }
  return toCatalogServices(data);
}
