import { createBrowserRouter } from 'react-router';
import { AppLayout } from './layout/AppLayout';
import { AppLoader } from './layout/AppLoader';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { loadRemoteComponent } from './remotes/loadRemoteComponent';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    // First page load straight into a lazy route; later navigations show the header bar.
    HydrateFallback: AppLoader,
    children: [
      { index: true, element: <HomePage /> },
      // The catalog is a separately deployed remote. It is fetched only when the route is
      // first visited; registry.json says where it currently lives.
      { path: 'catalog', lazy: () => loadRemoteComponent('catalog/CatalogPage') },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
