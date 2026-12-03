import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // Forward API calls to the local backend so the frontend and API share an origin in dev.
      '/api': {
        target: process.env.VITE_DEV_API_TARGET || 'http://localhost:5050',
        changeOrigin: true,
      },
    },
  },
});
