import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SSL_KEY_PATH = path.join(__dirname, '../ssl/key.pem');
const SSL_CERT_PATH = path.join(__dirname, '../ssl/cert.pem');

// HTTP redirect server for port 80
const redirectApp = express();

redirectApp.use((req, res) => {
  // Redirect all HTTP traffic to HTTPS
  const host = req.headers.host?.replace(':80', '') || req.headers.host;
  res.redirect(301, `https://${host}${req.url}`);
});

// Start HTTP redirect server on port 80
if (fs.existsSync(SSL_KEY_PATH) && fs.existsSync(SSL_CERT_PATH)) {
  const http = require('http');
  http.createServer(redirectApp).listen(80, '0.0.0.0', () => {
    console.log('HTTP redirect server running on port 80 (redirecting to HTTPS)');
  });
}


