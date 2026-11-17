import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
// Initialize i18next before the page module adds the catalog namespace to it.
import './i18n';
import CatalogPage from './pages/CatalogPage';

const container = document.getElementById('root');
if (!container) {
  throw new Error('Root element #root not found');
}

createRoot(container).render(
  <StrictMode>
    <CatalogPage />
  </StrictMode>,
);
