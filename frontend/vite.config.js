import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import http from 'http';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SSL_KEY_PATH = path.join(__dirname, '../ssl/key.pem');
const SSL_CERT_PATH = path.join(__dirname, '../ssl/cert.pem');

const httpsOptions = fs.existsSync(SSL_KEY_PATH) && fs.existsSync(SSL_CERT_PATH) ? {
  key: fs.readFileSync(SSL_KEY_PATH),
  cert: fs.readFileSync(SSL_CERT_PATH)
} : undefined;

// Only create HTTP redirect server in development mode (not during build)
// In production, nginx handles HTTP to HTTPS redirect
if (process.env.NODE_ENV !== 'production' && httpsOptions) {
  const redirectApp = (req, res) => {
    const host = req.headers.host?.replace(':80', '') || req.headers.host;
    res.writeHead(301, { Location: `https://${host}${req.url}` });
    res.end();
  };
  
  http.createServer(redirectApp).listen(80, '0.0.0.0', () => {
    console.log('HTTP redirect server running on port 80');
  });
}

export default defineConfig({
  plugins: [react()],
  server: {
    port: 443,
    host: '0.0.0.0',
    https: httpsOptions,
    proxy: {
      '/api': {
        target: 'https://localhost:3001',
        changeOrigin: true,
        secure: false,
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
        target: 'https://localhost:3001',
        changeOrigin: true,
        secure: false,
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
