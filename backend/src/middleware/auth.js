import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import User from '../models/User.js';

// Strong JWT secret - should be at least 32 characters
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || crypto.randomBytes(32).toString('hex');

// Token expiration times
const ACCESS_TOKEN_EXPIRY = '24h'; // Extended for better UX
const REFRESH_TOKEN_EXPIRY = '30d'; // Long-lived refresh token

export const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'Authentication token required' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      if (err.name === 'TokenExpiredError') {
        return res.status(401).json({ 
          message: 'Token expired. Please refresh your token.',
          code: 'TOKEN_EXPIRED'
        });
      }
      return res.status(403).json({ 
        message: 'Invalid or expired token',
        code: 'INVALID_TOKEN'
      });
    }
    req.user = user;
    next();
  });
};

export const generateToken = (user) => {
  // Encrypt sensitive data in JWT payload
  const payload = {
    id: user.id,
    username: user.username,
    is_admin: user.is_admin || 0,
    // Don't include sensitive data like email in token
    iat: Math.floor(Date.now() / 1000)
  };

  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: ACCESS_TOKEN_EXPIRY,
    issuer: 'dashy',
    audience: 'dashy-client'
  });
};

export const generateRefreshToken = (user) => {
  const payload = {
    id: user.id,
    type: 'refresh'
  };

  return jwt.sign(payload, JWT_REFRESH_SECRET, {
    expiresIn: REFRESH_TOKEN_EXPIRY,
    issuer: 'dashy',
    audience: 'dashy-client'
  });
};

export const verifyRefreshToken = (token) => {
  try {
    return jwt.verify(token, JWT_REFRESH_SECRET);
  } catch (err) {
    throw new Error('Invalid refresh token');
  }
};

export const requireAdmin = async (req, res, next) => {
  try {
    // User should already be authenticated via authenticateToken middleware
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    // Get fresh user data from database to verify admin status
    const user = User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Check if user is admin (is_admin = 1)
    if (!user.is_admin || user.is_admin === 0) {
      return res.status(403).json({ 
        message: 'Admin access required',
        code: 'FORBIDDEN'
      });
    }

    // Attach full user object to request
    req.adminUser = user;
    next();
  } catch (error) {
    console.error('Admin check error:', error);
    res.status(500).json({ message: 'Error checking admin status' });
  }
};

export const decodeToken = (token) => {
  try {
    return jwt.decode(token);
  } catch (err) {
    return null;
  }
};

export { JWT_SECRET, JWT_REFRESH_SECRET };

