import i18next from 'i18next';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
// Initialize i18next before the portal namespace is added to it (resources.ts, imported by the
// exposed entry below). Resources are bundled, so i18next is ready synchronously.
import './i18n';
import { DEVELOPER_PORTAL_NS } from './i18n/namespace';
// The same module the shell loads, so standalone runs exercise the exposed entry.
import DeveloperPortal from './exposes/DeveloperPortalPage';

const ROOT_SELECTOR = '#root';

const container = document.querySelector(ROOT_SELECTOR);
if (!container) {
  throw new Error(
    i18next.t('errors.rootNotFound', { ns: DEVELOPER_PORTAL_NS, selector: ROOT_SELECTOR }),
  );
}

createRoot(container).render(
  <StrictMode>
    <DeveloperPortal />
  </StrictMode>,
);
