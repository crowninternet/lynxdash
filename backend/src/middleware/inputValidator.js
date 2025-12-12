/**
 * Input validation middleware and utilities
 * Provides reusable validation functions for API endpoints
 */

import { param, query, body } from 'express-validator';

/**
 * Validates ID parameters (must be positive integer)
 */
export const validateIdParam = () => {
  return param('id')
    .isInt({ min: 1 })
    .withMessage('ID must be a positive integer')
    .toInt();
};

/**
 * Validates common query parameters
 */
export const validateQueryParams = {
  categoryId: () => query('category_id')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Category ID must be a positive integer')
    .toInt(),
  
  favorites: () => query('favorites')
    .optional()
    .isIn(['true', 'false', '1', '0'])
    .withMessage('Favorites must be true, false, 1, or 0'),
  
  searchQuery: () => query('q')
    .optional()
    .trim()
    .isLength({ min: 1, max: 200 })
    .withMessage('Search query must be between 1 and 200 characters')
    .escape(),
  
  userId: () => query('user_id')
    .optional()
    .isInt({ min: 1 })
    .withMessage('User ID must be a positive integer')
    .toInt()
};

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
 * Validates pagination parameters
 */
export const validatePagination = {
  page: () => query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer')
    .toInt(),
  
  limit: () => query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100')
    .toInt()
};


