import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config();

// Initialize database
import './config/database.js';
import User from './models/User.js';

const app = express();
const PORT = process.env.PORT || 3001;

// Trust proxy (for Cloudflare/nginx) - required for rate limiting to work correctly
app.set('trust proxy', 1);

// Security headers middleware
// Trust nginx proxy headers (nginx handles SSL termination)
// Note: req.secure is read-only, so we check X-Forwarded-Proto header instead
app.use((req, res, next) => {
  // Security headers (nginx also sets these, but good to have here too)
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Middleware
// CORS configuration - allow all origins for direct connections
app.use(cors({
  origin: '*', // Allow all origins (for direct IP access)
  credentials: false,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json({ limit: '30mb' }));
app.use(express.urlencoded({ extended: true, limit: '30mb' }));

// Serve uploaded images statically with proper headers
const uploadsPath = join(__dirname, '../uploads/images');
app.use('/uploads/images', express.static(uploadsPath, {
  setHeaders: (res, path) => {
    // Set proper content type for images
    if (path.endsWith('.jpg') || path.endsWith('.jpeg')) {
      res.setHeader('Content-Type', 'image/jpeg');
    } else if (path.endsWith('.png')) {
      res.setHeader('Content-Type', 'image/png');
    } else if (path.endsWith('.gif')) {
      res.setHeader('Content-Type', 'image/gif');
    } else if (path.endsWith('.webp')) {
      res.setHeader('Content-Type', 'image/webp');
    }
    // Allow images to be loaded from anywhere (CORS)
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'public, max-age=31536000');
  }
}));

// Import routes
import authRoutes from './routes/auth.js';
import bookmarkRoutes from './routes/bookmarks.js';
import categoryRoutes from './routes/categories.js';
import userRoutes from './routes/user.js';
import weatherRoutes from './routes/weather.js';
import adminRoutes from './routes/admin.js';
import noteRoutes from './routes/notes.js';
import noteCategoryRoutes from './routes/note-categories.js';
import sharedNoteRoutes from './routes/shared-notes.js';
import { generalApiLimiter } from './middleware/rateLimiter.js';
import { csrfProtection } from './middleware/csrf.js';

// Health check (excluded from rate limiting and CSRF)
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Lynx API is running' });
});

// Apply general API rate limiting to all API routes
app.use('/api', generalApiLimiter);

// Apply CSRF protection to all API routes (after authentication middleware in routes)
// Note: CSRF middleware is applied per-route after authenticateToken

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/bookmarks', bookmarkRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/user', userRoutes);
app.use('/api/weather', weatherRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/notes', noteRoutes);
app.use('/api/note-categories', noteCategoryRoutes);
app.use('/api/shared-notes', sharedNoteRoutes);

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  
  // Handle payload too large error specifically
  if (err.type === 'entity.too.large' || err.message?.includes('too large')) {
    return res.status(413).json({
      message: 'Request entity too large. Maximum size is 30MB.',
      code: 'PAYLOAD_TOO_LARGE'
    });
  }
  
  res.status(err.status || 500).json({
    message: err.message || 'Internal Server Error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

// Run on HTTP - Cloudflare tunnel handles SSL termination
// This improves performance by avoiding SSL overhead in Node.js
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT} (HTTP - SSL handled by Cloudflare tunnel)`);
});

// Cleanup expired unverified accounts every 5 minutes
setInterval(() => {
  try {
    const deletedCount = User.deleteExpiredUnverifiedAccounts();
    if (deletedCount > 0) {
      console.log(`Cleaned up ${deletedCount} expired unverified account(s)`);
    }
  } catch (error) {
    console.error('Error cleaning up expired unverified accounts:', error);
  }
}, 5 * 60 * 1000); // 5 minutes

