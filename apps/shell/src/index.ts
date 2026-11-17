// Async boundary: the dynamic import lets the Module Federation runtime negotiate shared
// dependencies (react, i18next, ...) with remotes before any module that uses them runs.
void import('./bootstrap');
