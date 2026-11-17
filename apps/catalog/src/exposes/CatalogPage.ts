// Entry point exposed to hosts as `catalog/CatalogPage`.
//
// In dev, Vite normally injects the React Fast Refresh preamble into the remote's own
// index.html. A host page (the Webpack shell) does not have it, and every transformed module
// would throw "can't detect preamble". Importing the preamble here, before the page, makes
// the remote work on any host. In production builds this import is an empty module.
import '@vitejs/plugin-react/preamble';

export { default } from '../pages/CatalogPage';
