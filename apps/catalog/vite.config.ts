import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const port = 3001;

export default defineConfig({
  plugins: [react()],
  server: { port, strictPort: true },
  preview: { port, strictPort: true },
});
