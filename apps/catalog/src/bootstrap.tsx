import i18next from 'i18next';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
// Initialize i18next before the catalog namespace is added to it (resources.ts, also
// imported by the page). Resources are bundled, so i18next is ready synchronously.
import './i18n';
import { CATALOG_NS } from './i18n/namespace';
import CatalogPage from './pages/CatalogPage';

const ROOT_SELECTOR = '#root';

const container = document.querySelector(ROOT_SELECTOR);
if (!container) {
  throw new Error(i18next.t('errors.rootNotFound', { ns: CATALOG_NS, selector: ROOT_SELECTOR }));
}

createRoot(container).render(
  <StrictMode>
    <CatalogPage />
  </StrictMode>,
);
