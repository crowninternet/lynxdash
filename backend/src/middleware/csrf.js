import crypto from 'crypto';

// In-memory store for CSRF tokens (in production, consider Redis)
// Format: { token: { userId: number, expiresAt: Date } }
const csrfTokens = new Map();

// Token expiration time: 1 hour
const TOKEN_EXPIRY_MS = 60 * 60 * 1000;

// Cleanup expired tokens every 15 minutes
setInterval(() => {
  const now = Date.now();
  for (const [token, data] of csrfTokens.entries()) {
    if (data.expiresAt < now) {
      csrfTokens.delete(token);
    }
  }
}, 15 * 60 * 1000);

/**
 * Generate a CSRF token for a user
 * @param {number} userId - User ID
 * @returns {string} - CSRF token
 */
export function generateCSRFToken(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = Date.now() + TOKEN_EXPIRY_MS;
  
  csrfTokens.set(token, {
    userId,
    expiresAt
  });
  
  return token;
}

/**
 * Verify a CSRF token
 * @param {string} token - CSRF token to verify
 * @param {number} userId - User ID to verify against
 * @returns {boolean} - True if token is valid
 */
export function verifyCSRFToken(token, userId) {
  if (!token || !userId) {
    return false;
  }
  
  const tokenData = csrfTokens.get(token);
  
  if (!tokenData) {
    return false; // Token doesn't exist
  }
  
  if (tokenData.expiresAt < Date.now()) {
    csrfTokens.delete(token);
    return false; // Token expired
  }
  
  if (tokenData.userId !== userId) {
    return false; // Token doesn't belong to this user
  }
  
  return true;
}

/**
 * Revoke a CSRF token (useful for logout)
 * @param {string} token - CSRF token to revoke
 */
export function revokeCSRFToken(token) {
  csrfTokens.delete(token);
}

/**
 * Revoke all CSRF tokens for a user (useful for logout)
 * @param {number} userId - User ID
 */
export function revokeAllUserTokens(userId) {
  for (const [token, data] of csrfTokens.entries()) {
    if (data.userId === userId) {
      csrfTokens.delete(token);
    }
  }
}

/**
 * CSRF protection middleware
 * Validates CSRF token for state-changing requests (POST, PUT, DELETE, PATCH)
 */
export const csrfProtection = (req, res, next) => {
  // Skip CSRF check for GET, HEAD, OPTIONS requests
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next();
  }
  
  // Skip CSRF check for auth endpoints (login, register, etc.)
  if (req.path.startsWith('/api/auth/')) {
    return next();
  }
  
  // Skip CSRF check if user is not authenticated
  if (!req.user || !req.user.id) {
    return next();
  }
  
  // Get CSRF token from header
  const csrfToken = req.headers['x-csrf-token'];
  
  if (!csrfToken) {
    return res.status(403).json({
      message: 'CSRF token required',
      code: 'CSRF_TOKEN_MISSING'
    });
  }
  
  // Verify CSRF token
  if (!verifyCSRFToken(csrfToken, req.user.id)) {
    return res.status(403).json({
      message: 'Invalid CSRF token',
      code: 'CSRF_TOKEN_INVALID'
    });
  }
  
  next();
};


