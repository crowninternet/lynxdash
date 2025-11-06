import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// SSL removed - Cloudflare tunnel handles SSL termination
// Proxy removed - frontend connects directly to backend for better performance

export default defineConfig(({ mode }) => {
  // Load env file based on `mode` in the current working directory.
  // Set the third parameter to '' to load all env regardless of the `VITE_` prefix.
  const env = loadEnv(mode, process.cwd(), '');
  
  return {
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
    },
    // Explicitly define env variables to ensure they're available
    define: {
      'import.meta.env.VITE_API_URL': JSON.stringify(env.VITE_API_URL || 'http://192.168.1.22:3001'),
    },
  };
});
