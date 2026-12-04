import { startEarlyRequests } from './remotes/registryRequest';

// Does not need the shared dependencies, so it does not wait for them.
startEarlyRequests(window.location.pathname);

// Async boundary: the dynamic import lets the Module Federation runtime negotiate shared
// dependencies (react, i18next, ...) with remotes before any module that uses them runs.
void import('./bootstrap');
