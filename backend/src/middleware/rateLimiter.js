import rateLimit from 'express-rate-limit';

/**
 * Standard error message for rate limit exceeded
 */
const rateLimitHandler = (req, res) => {
  res.status(429).json({
    message: 'Too many requests. Please try again later.',
    code: 'RATE_LIMIT_EXCEEDED'
  });
};

/**
 * Login rate limiter: 5 attempts per 15 minutes per IP
 * Uses default keyGenerator which properly handles IPv6 addresses
 */
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 attempts
  message: 'Too many login attempts. Please try again in 15 minutes.',
  standardHeaders: true, // Return rate limit info in `RateLimit-*` headers
  legacyHeaders: false, // Disable `X-RateLimit-*` headers
  handler: rateLimitHandler,
  // Default keyGenerator uses req.ip which handles IPv6 properly when trust proxy is set
  skipSuccessfulRequests: true, // Don't count successful logins
});

/**
 * Register rate limiter: 3 attempts per hour per IP
 * Uses default keyGenerator which properly handles IPv6 addresses
 */
export const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 3, // 3 attempts
  message: 'Too many registration attempts. Please try again in an hour.',
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler,
  // Default keyGenerator uses req.ip which handles IPv6 properly when trust proxy is set
});

/**
 * Password reset rate limiter: 3 attempts per hour per IP
 * Uses default keyGenerator which properly handles IPv6 addresses
 */
export const passwordResetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 3, // 3 attempts
  message: 'Too many password reset attempts. Please try again in an hour.',
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler,
  // Default keyGenerator uses req.ip which handles IPv6 properly when trust proxy is set
});

/**
 * MFA verification rate limiter: 5 attempts per 15 minutes per IP
 * Uses default keyGenerator which properly handles IPv6 addresses
 */
export const mfaVerificationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 attempts
  message: 'Too many MFA verification attempts. Please try again in 15 minutes.',
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler,
  // Default keyGenerator uses req.ip which handles IPv6 properly when trust proxy is set
});

/**
 * General API rate limiter: 100 requests per 15 minutes per IP
 * Uses default keyGenerator which properly handles IPv6 addresses
 */
export const generalApiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // 100 requests
  message: 'Too many requests. Please slow down.',
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler,
  // Default keyGenerator uses req.ip which handles IPv6 properly when trust proxy is set
  skipSuccessfulRequests: false, // Count all requests
});

