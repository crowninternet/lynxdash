import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// SSL removed - Cloudflare tunnel handles SSL termination
// Proxy removed - frontend connects directly to backend for better performance

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173, // Default Vite dev server port
    host: '0.0.0.0',
    // No proxy - frontend uses VITE_API_URL environment variable to connect directly to backend
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    minify: 'esbuild', // Use esbuild instead of terser (faster, no extra dependency)
  }
});
