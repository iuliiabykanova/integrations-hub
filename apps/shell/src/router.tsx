import { createBrowserRouter } from 'react-router';
import { AppLayout } from './layout/AppLayout';
import { HomePage } from './pages/HomePage';
import { CatalogPlaceholder } from './pages/CatalogPlaceholder';
import { NotFoundPage } from './pages/NotFoundPage';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <HomePage /> },
      // Will render the catalog remote once Module Federation is wired in.
      { path: 'catalog', element: <CatalogPlaceholder /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
