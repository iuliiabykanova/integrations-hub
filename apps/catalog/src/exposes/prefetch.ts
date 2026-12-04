// Entry point exposed to hosts as `catalog/prefetch`: starts the page's API request while the
// page's own code (React, i18next, components) is still loading. No React here, so no preamble
// (see CatalogPage.ts) and nothing shared to wait for. Contract with the shell: the default
// export is a function without arguments (apps/shell/src/remotes/prefetchRemoteData.ts).
import { prefetchServices } from '../api/servicesRequest';

export default prefetchServices;
