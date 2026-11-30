import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' makes asset paths relative so the built site works from any folder or preview host.
export default defineConfig({
  plugins: [react()],
  base: './',
});
