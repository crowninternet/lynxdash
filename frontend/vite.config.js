import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// SSL removed - Cloudflare tunnel handles SSL termination

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173, // Default Vite dev server port
    host: '0.0.0.0',
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
        // Optimize proxy for better performance
        timeout: 10000, // 10 second timeout
        ws: false, // Disable WebSocket proxying for API calls
        // Use HTTP/1.1 keep-alive to reuse connections
        agent: false, // Use default agent (supports keep-alive)
        // Configure proxy to reuse connections
        configure: (proxy, options) => {
          proxy.on('proxyReq', (proxyReq, req, res) => {
            // Add keep-alive header to reuse connections
            proxyReq.setHeader('Connection', 'keep-alive');
          });
        },
      },
      '/uploads': {
        target: 'http://localhost:3001',
        changeOrigin: true,
        timeout: 30000, // 30 second timeout for file uploads
      }
    }
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    minify: 'esbuild', // Use esbuild instead of terser (faster, no extra dependency)
  }
});
