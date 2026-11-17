import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { federation } from '@module-federation/vite';

const port = 3001;
const origin = `http://localhost:${port}`;

export default defineConfig({
  plugins: [
    react(),
    federation({
      name: 'catalog',
      filename: 'remoteEntry.js',
      // mf-manifest.json lets the shell discover exposes, shared deps and assets at runtime.
      manifest: true,
      exposes: {
        './CatalogPage': './src/pages/CatalogPage/index.tsx',
      },
      // One copy of each for the whole page: two Reacts break hooks, two i18next instances
      // break the shared language switch. Moves to packages/mf-shared when the shell joins.
      shared: {
        react: { singleton: true },
        'react-dom': { singleton: true },
        i18next: { singleton: true },
        'react-i18next': { singleton: true },
      },
      // Type sharing between remotes and host is out of scope for now.
      dts: false,
    }),
  ],
  // Absolute origin, so asset URLs keep pointing at the catalog when its code runs on the
  // shell's page (localhost:3000).
  server: { port, strictPort: true, origin },
  preview: { port, strictPort: true },
  base: `${origin}/`,
  build: { target: 'es2022' },
});
