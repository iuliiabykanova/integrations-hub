// Async boundary: the dynamic import lets the Module Federation runtime negotiate shared
// dependencies (react, i18next, ...) before any module that uses them is evaluated.
void import('./bootstrap');
