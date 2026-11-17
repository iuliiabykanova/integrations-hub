import { createBrowserRouter } from 'react-router';
import { AppLayout } from './layout/AppLayout';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { loadRemoteComponent } from './remotes/loadRemoteComponent';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <HomePage /> },
      // The catalog is a separately deployed remote. It is fetched only when the route is
      // first visited; registry.json says where it currently lives.
      { path: 'catalog', lazy: () => loadRemoteComponent('catalog/CatalogPage') },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
