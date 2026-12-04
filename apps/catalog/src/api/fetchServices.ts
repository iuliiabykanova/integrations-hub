import i18next from 'i18next';
import { toCatalogServices, type CatalogService } from '../data/services';
import { CATALOG_NS } from '../i18n/namespace';
import { requestServices } from './servicesRequest';

/** GET /api/services, reduced to the services this catalog can show. */
export async function fetchServices(signal?: AbortSignal): Promise<CatalogService[]> {
  const response = await requestServices(signal);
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
