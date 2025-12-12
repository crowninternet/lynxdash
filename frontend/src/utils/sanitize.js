import DOMPurify from 'dompurify';

/**
 * Sanitize HTML content to prevent XSS attacks
 * Allows safe HTML formatting while removing dangerous scripts and event handlers
 * 
 * @param {string} html - HTML string to sanitize
 * @param {object} options - Optional DOMPurify configuration
 * @returns {string} - Sanitized HTML string
 */
export function sanitizeHtml(html) {
  if (!html || typeof html !== 'string') {
    return '';
  }

  // Configure DOMPurify to allow common formatting tags while blocking scripts
  const config = {
    ALLOWED_TAGS: [
      'p', 'br', 'strong', 'em', 'u', 's', 'strike',
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
      'ul', 'ol', 'li',
      'a', 'blockquote', 'pre', 'code',
      'img', 'div', 'span',
      'table', 'thead', 'tbody', 'tr', 'th', 'td'
    ],
    ALLOWED_ATTR: [
      'href', 'title', 'alt', 'src', 'width', 'height',
      'class', 'style', 'id', 'data-*'
    ],
    ALLOWED_URI_REGEXP: /^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp|data):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i,
    // Allow safe CSS properties in style attributes
    ALLOW_DATA_ATTR: true,
    // Keep relative URLs
    ALLOW_UNKNOWN_PROTOCOLS: false,
    // Remove event handlers and dangerous attributes
    FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'input', 'button'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus', 'onblur'],
  };

  return DOMPurify.sanitize(html, config);
}

/**
 * Sanitize HTML content for safe innerHTML assignment
 * More restrictive than sanitizeHtml - removes all HTML tags
 * 
 * @param {string} html - HTML string to sanitize
 * @returns {string} - Plain text string
 */
export function sanitizeForText(html) {
  if (!html || typeof html !== 'string') {
    return '';
  }
  
  // Strip all HTML tags and return plain text
  return DOMPurify.sanitize(html, { ALLOWED_TAGS: [] });
}

/**
 * Sanitize SVG content for safe innerHTML assignment
 * Allows SVG tags and attributes but removes scripts
 * 
 * @param {string} svg - SVG string to sanitize
 * @returns {string} - Sanitized SVG string
 */
export function sanitizeSvg(svg) {
  if (!svg || typeof svg !== 'string') {
    return '';
  }

  const config = {
    ALLOWED_TAGS: ['svg', 'path', 'circle', 'rect', 'line', 'polyline', 'polygon', 'g', 'defs', 'use'],
    ALLOWED_ATTR: [
      'viewBox', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin',
      'd', 'cx', 'cy', 'r', 'x', 'y', 'width', 'height', 'x1', 'y1', 'x2', 'y2',
      'points', 'class', 'xmlns'
    ],
    KEEP_CONTENT: true,
    FORBID_TAGS: ['script', 'style'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick'],
  };

  return DOMPurify.sanitize(svg, config);
}


