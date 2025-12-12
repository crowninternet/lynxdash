/**
 * Log sanitization utility
 * Removes or masks sensitive information from logs to prevent data leakage
 */

/**
 * Sanitize a token (JWT, CSRF, reset token, etc.)
 * Shows first 8 characters followed by '...'
 * 
 * @param {string} token - Token to sanitize
 * @returns {string} - Sanitized token (first 8 chars + '...')
 */
export function sanitizeToken(token) {
  if (!token || typeof token !== 'string') {
    return '[no token]';
  }
  if (token.length <= 8) {
    return '[token]'; // Don't show short tokens at all
  }
  return `${token.substring(0, 8)}...`;
}

/**
 * Sanitize an email address
 * Shows first 3 characters followed by '***'
 * 
 * @param {string} email - Email address to sanitize
 * @returns {string} - Sanitized email (first 3 chars + '***')
 */
export function sanitizeEmail(email) {
  if (!email || typeof email !== 'string') {
    return '[no email]';
  }
  const atIndex = email.indexOf('@');
  if (atIndex === -1 || atIndex <= 3) {
    return '***@***'; // Don't show anything if email format is invalid or too short
  }
  return `${email.substring(0, 3)}***@${email.substring(atIndex + 1).split('.')[0].substring(0, 2)}***`;
}

/**
 * Sanitize a username
 * Shows first 3 characters followed by '***'
 * 
 * @param {string} username - Username to sanitize
 * @returns {string} - Sanitized username
 */
export function sanitizeUsername(username) {
  if (!username || typeof username !== 'string') {
    return '[no username]';
  }
  if (username.length <= 3) {
    return '***';
  }
  return `${username.substring(0, 3)}***`;
}

/**
 * Sanitize a verification code (6-digit code)
 * Shows only '******'
 * 
 * @param {string} code - Verification code to sanitize
 * @returns {string} - Always returns '******'
 */
export function sanitizeVerificationCode(code) {
  if (!code) {
    return '[no code]';
  }
  return '******';
}

/**
 * Sanitize an error object, removing sensitive data
 * 
 * @param {Error|object} error - Error object to sanitize
 * @returns {object} - Sanitized error object
 */
export function sanitizeError(error) {
  if (!error) {
    return { message: '[no error]' };
  }
  
  const sanitized = {
    message: error.message || '[no message]',
    name: error.name || 'Error',
    ...(error.stack && process.env.NODE_ENV === 'development' ? { stack: error.stack } : {})
  };
  
  // Remove sensitive fields
  delete sanitized.password;
  delete sanitized.password_hash;
  delete sanitized.passwordHash;
  delete sanitized.token;
  delete sanitized.accessToken;
  delete sanitized.refreshToken;
  delete sanitized.csrfToken;
  delete sanitized.mfaToken;
  delete sanitized.resetToken;
  delete sanitized.verification_code;
  delete sanitized.email;
  delete sanitized.apiKey;
  delete sanitized.secret;
  delete sanitized.mfa_secret;
  
  return sanitized;
}

/**
 * Sanitize a request object for logging
 * Removes sensitive headers and body fields
 * 
 * @param {object} req - Express request object
 * @returns {object} - Sanitized request info
 */
export function sanitizeRequest(req) {
  if (!req) {
    return {};
  }
  
  const sanitized = {
    method: req.method,
    url: req.url,
    path: req.path,
    ip: req.ip || req.connection?.remoteAddress,
    userAgent: req.headers['user-agent']
  };
  
  // Sanitize headers
  if (req.headers) {
    sanitized.headers = {};
    Object.keys(req.headers).forEach(key => {
      const lowerKey = key.toLowerCase();
      if (lowerKey === 'authorization') {
        sanitized.headers[key] = req.headers[key] ? `Bearer ${sanitizeToken(req.headers[key].replace('Bearer ', ''))}` : '[no auth]';
      } else if (lowerKey === 'x-csrf-token') {
        sanitized.headers[key] = sanitizeToken(req.headers[key]);
      } else {
        sanitized.headers[key] = req.headers[key];
      }
    });
  }
  
  // Sanitize body (if present)
  if (req.body) {
    sanitized.body = { ...req.body };
    // Remove sensitive fields
    delete sanitized.body.password;
    delete sanitized.body.password_hash;
    delete sanitized.body.currentPassword;
    delete sanitized.body.newPassword;
    delete sanitized.body.token;
    delete sanitized.body.accessToken;
    delete sanitized.body.refreshToken;
    delete sanitized.body.csrfToken;
    delete sanitized.body.mfaToken;
    delete sanitized.body.resetToken;
    delete sanitized.body.verification_code;
    delete sanitized.body.code;
    delete sanitized.body.apiKey;
    delete sanitized.body.secret;
    
    // Sanitize email if present
    if (sanitized.body.email) {
      sanitized.body.email = sanitizeEmail(sanitized.body.email);
    }
  }
  
  return sanitized;
}

/**
 * Safe logger that automatically sanitizes sensitive data
 * Use this instead of console.log/error for sensitive operations
 */
export const safeLogger = {
  log: (message, ...args) => {
    const sanitizedArgs = args.map(arg => {
      if (typeof arg === 'string') {
        // Check if it looks like a token
        if (arg.length > 20 && !arg.includes('@') && !arg.includes(' ')) {
          return sanitizeToken(arg);
        }
        // Check if it looks like an email
        if (arg.includes('@')) {
          return sanitizeEmail(arg);
        }
      }
      if (arg instanceof Error) {
        return sanitizeError(arg);
      }
      return arg;
    });
    console.log(message, ...sanitizedArgs);
  },
  
  error: (message, ...args) => {
    const sanitizedArgs = args.map(arg => {
      if (typeof arg === 'string') {
        if (arg.length > 20 && !arg.includes('@') && !arg.includes(' ')) {
          return sanitizeToken(arg);
        }
        if (arg.includes('@')) {
          return sanitizeEmail(arg);
        }
      }
      if (arg instanceof Error) {
        return sanitizeError(arg);
      }
      return arg;
    });
    console.error(message, ...sanitizedArgs);
  },
  
  warn: (message, ...args) => {
    const sanitizedArgs = args.map(arg => {
      if (typeof arg === 'string') {
        if (arg.length > 20 && !arg.includes('@') && !arg.includes(' ')) {
          return sanitizeToken(arg);
        }
        if (arg.includes('@')) {
          return sanitizeEmail(arg);
        }
      }
      if (arg instanceof Error) {
        return sanitizeError(arg);
      }
      return arg;
    });
    console.warn(message, ...sanitizedArgs);
  }
};


