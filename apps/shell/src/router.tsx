import { createBrowserRouter } from 'react-router';
import { AppLayout } from './layout/AppLayout';
import { AppLoader } from './layout/AppLoader';
import { AppErrorPage } from './pages/AppErrorPage';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { REMOTE_PAGES, REMOTE_PREFETCH } from './remotes/remotePages';
import { remoteRoute } from './remotes/remoteRoute';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    // First page load straight into a remote route; later navigations show the header bar.
    HydrateFallback: AppLoader,
    // Errors of the shell itself; remote routes have their own boundary below.
    ErrorBoundary: AppErrorPage,
    children: [
      { index: true, element: <HomePage /> },
      // The catalog is a separately deployed remote. It is fetched only when the route is
      // first visited; registry.json says where it currently lives. If it fails, only this
      // route shows a fallback.
      {
        path: 'catalog',
        ...remoteRoute(REMOTE_PAGES.catalog, { prefetch: REMOTE_PREFETCH.catalog }),
      },
      // A Webpack remote with its own Redux store; to the shell it is just another page.
      { path: 'developer', ...remoteRoute(REMOTE_PAGES.developer) },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
