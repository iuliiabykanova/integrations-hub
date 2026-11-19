import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import { router } from './router';
// Resources are bundled and there is no async backend, so i18next is ready synchronously
// and can translate the error below.
import i18n from './i18n';

const ROOT_SELECTOR = '#root';

const container = document.querySelector(ROOT_SELECTOR);
if (!container) {
  throw new Error(i18n.t('errors.rootNotFound', { selector: ROOT_SELECTOR }));
}

createRoot(container).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
