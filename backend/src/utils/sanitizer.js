/**
 * Input sanitization utilities
 * Provides functions to sanitize various input types
 */

/**
 * Sanitizes a string input
 * Removes null bytes, control characters, and excessive whitespace
 */
export function sanitizeString(input) {
  if (typeof input !== 'string') {
    return '';
  }
  
  return input
    .replace(/\0/g, '') // Remove null bytes
    .replace(/[\x00-\x1F\x7F]/g, '') // Remove control characters
    .replace(/\s+/g, ' ') // Normalize whitespace
    .trim();
}

/**
 * Sanitizes and validates a URL
 */
export function sanitizeUrl(url) {
  if (typeof url !== 'string') {
    return null;
  }
  
  const trimmed = url.trim();
  
  // Basic URL validation
  try {
    const urlObj = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    // Only allow http and https protocols
    if (!['http:', 'https:'].includes(urlObj.protocol)) {
      return null;
    }
    return urlObj.toString();
  } catch {
    return null;
  }
}

/**
 * Sanitizes an integer input
 */
export function sanitizeInteger(input, min = null, max = null) {
  const num = parseInt(input, 10);
  
  if (isNaN(num)) {
    return null;
  }
  
  if (min !== null && num < min) {
    return null;
  }
  
  if (max !== null && num > max) {
    return null;
  }
  
  return num;
}

/**
 * Sanitizes a search query
 * Removes dangerous characters and limits length
 */
export function sanitizeSearchQuery(query) {
  if (typeof query !== 'string') {
    return '';
  }
  
  return sanitizeString(query)
    .substring(0, 200) // Limit length
    .replace(/[<>]/g, ''); // Remove angle brackets
}

/**
 * Sanitizes a filename
 * Removes dangerous characters and limits length
 */
export function sanitizeFilename(filename) {
  if (typeof filename !== 'string') {
    return '';
  }
  
  return filename
    .replace(/[^a-zA-Z0-9._-]/g, '_') // Replace invalid chars with underscore
    .replace(/\.\./g, '') // Remove path traversal attempts
    .substring(0, 255) // Limit length
    .trim();
}

/**
 * Sanitizes HTML content (basic)
 * For more advanced sanitization, use DOMPurify on frontend
 */
export function sanitizeHtml(html) {
  if (typeof html !== 'string') {
    return '';
  }
  
  // Remove script tags and event handlers (basic protection)
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/on\w+\s*=\s*["'][^"']*["']/gi, '')
    .replace(/javascript:/gi, '');
}


