import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// SSL removed - Cloudflare tunnel handles SSL termination
// Proxy removed - frontend connects directly to backend for better performance

export default defineConfig(({ mode }) => {
  // Load env file based on `mode` in the current working directory.
  const env = loadEnv(mode, process.cwd(), '');
  
  // Use VITE_API_URL if set, otherwise log that relative URLs will be used
  const apiUrl = env.VITE_API_URL || '';
  
  console.log('[Vite Config] VITE_API_URL:', apiUrl || '(using relative URLs)');
  
  return {
    plugins: [react()],
    server: {
      port: 5173, // Default Vite dev server port
      host: '0.0.0.0',
      // Allow Cloudflare tunnel domain
      allowedHosts: [
        'dashy.crowndns.com',
        'localhost',
        '.localhost'
      ],
      // No proxy - frontend uses VITE_API_URL environment variable to connect directly to backend
    },
    build: {
      outDir: 'dist',
      assetsDir: 'assets',
      sourcemap: false,
      minify: 'esbuild', // Use esbuild instead of terser (faster, no extra dependency)
      rollupOptions: {
        output: {
          // Ensure hashed filenames for cache busting
          entryFileNames: 'assets/[name]-[hash].js',
          chunkFileNames: 'assets/[name]-[hash].js',
          assetFileNames: 'assets/[name]-[hash].[ext]',
        },
      },
    },
    // Use envPrefix to ensure VITE_ prefixed vars are available
    envPrefix: 'VITE_',
  };
});
