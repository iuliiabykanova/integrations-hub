import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { federation } from '@module-federation/vite';
import { createSharedConfig } from '@integrations-hub/mf-shared';
import pkg from './package.json' with { type: 'json' };

const port = 3001;
const origin = `http://localhost:${port}`;
// Standalone runs call /api on this origin, as they do on the shell's page (where the shell's
// dev server proxies it). Either way the request ends up at apps/mock-api.
const apiProxy = { '/api': 'http://127.0.0.1:3003' };

export default defineConfig({
  plugins: [
    react(),
    federation({
      name: 'catalog',
      filename: 'remoteEntry.js',
      // mf-manifest.json lets the shell discover exposes, shared deps and assets at runtime.
      manifest: true,
      exposes: {
        './CatalogPage': './src/exposes/CatalogPage.ts',
      },
      // The same singleton list and version policy as the shell (packages/mf-shared).
      shared: createSharedConfig(pkg.dependencies),
      // Type sharing between remotes and host is out of scope for now.
      dts: false,
    }),
  ],
  // Absolute origin, so asset URLs keep pointing at the catalog when its code runs on the
  // shell's page (localhost:3000).
  server: { port, strictPort: true, origin, proxy: apiProxy },
  preview: { port, strictPort: true, proxy: apiProxy },
  base: `${origin}/`,
  build: { target: 'es2022' },
});
