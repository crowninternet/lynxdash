import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import rateLimit from 'express-rate-limit';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config();

// Initialize database
import './config/database.js';
import User from './models/User.js';
import ChatSession from './models/ChatSession.js';
import ChatMessage from './models/ChatMessage.js';

const app = express();
const PORT = process.env.PORT || 3001;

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

// Upload rate limiting - prevent abuse
const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // Limit each IP to 10 uploads per windowMs
  message: 'Too many file uploads, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => {
    // Skip rate limiting for health checks
    return req.path === '/api/health';
  },
});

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
import noteAttachmentRoutes from './routes/note-attachments.js';
import chatRoutes from './routes/chats.js';

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/bookmarks', bookmarkRoutes);
app.use('/api/categories', categoryRoutes);
// Apply upload rate limiting to background image upload route
app.use('/api/user/upload-background-image', uploadLimiter);
app.use('/api/user', userRoutes);
app.use('/api/weather', weatherRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/notes', noteRoutes);
app.use('/api/note-categories', noteCategoryRoutes);
app.use('/api/shared-notes', sharedNoteRoutes);
// Apply upload rate limiting to note attachment routes (only POST requests)
app.use('/api/notes', (req, res, next) => {
  // Only apply rate limiting to POST requests to attachment endpoints
  if (req.method === 'POST' && req.path.includes('/attachments') && !req.path.includes('/download')) {
    uploadLimiter(req, res, next);
  } else {
    next();
  }
});
app.use('/api/notes', noteAttachmentRoutes);
app.use('/api/chats', chatRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Lynx API is running' });
});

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
const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT} (HTTP - SSL handled by Cloudflare tunnel)`);
});

// Initialize WebSocket server for chat
import { initializeWebSocketServer, getSessionConnections } from './utils/websocket.js';
initializeWebSocketServer(server);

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

// Cleanup inactive chat sessions every 1 minute (sessions inactive for 5+ minutes)
setInterval(() => {
  try {
    const sessionConnections = getSessionConnections();
    const deletedCount = ChatSession.deleteExpired(sessionConnections);
    if (deletedCount > 0) {
      console.log(`Cleaned up ${deletedCount} inactive chat session(s) (no activity for 5+ minutes)`);
    }
  } catch (error) {
    console.error('Error cleaning up inactive chat sessions:', error);
  }
}, 1 * 60 * 1000); // 1 minute

// Also cleanup inactive sessions on server startup (after WebSocket server initializes)
// On startup, terminate ALL sessions without active connections (users logged out = no connections)
setTimeout(() => {
  try {
    const sessionConnections = getSessionConnections();
    const startupDeletedCount = ChatSession.deleteExpired(sessionConnections, true);
    if (startupDeletedCount > 0) {
      console.log(`Cleaned up ${startupDeletedCount} chat session(s) on server startup (no active connections)`);
    } else {
      console.log('[ChatSession] No inactive sessions to clean up on server startup');
    }
  } catch (error) {
    console.error('Error cleaning up inactive chat sessions on startup:', error);
  }
}, 2000); // Wait 2 seconds for WebSocket server to initialize

// Cleanup old read messages every hour
setInterval(() => {
  try {
    const deletedCount = ChatMessage.deleteOldReadMessages(1);
    if (deletedCount > 0) {
      console.log(`Cleaned up ${deletedCount} old read message(s)`);
    }
  } catch (error) {
    console.error('Error cleaning up old read messages:', error);
  }
}, 60 * 60 * 1000); // 1 hour

