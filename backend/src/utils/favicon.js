import https from 'https';
import http from 'http';
import { URL } from 'url';

/**
 * Fetches favicon URL from a given website URL
 * Tries multiple common favicon locations and parses HTML for favicon links
 */
export async function fetchFavicon(siteUrl) {
  try {
    const url = new URL(siteUrl);
    const baseUrl = `${url.protocol}//${url.host}${url.port ? ':' + url.port : ''}`;
    
    // First, try to parse HTML for favicon link tags
    try {
      const html = await fetchHtml(siteUrl);
      if (html) {
        const faviconFromHtml = parseFaviconFromHtml(html, baseUrl);
        if (faviconFromHtml) {
          // If it's a data URI, return it directly (no need to verify)
          if (faviconFromHtml.startsWith('data:')) {
            return faviconFromHtml;
          }
          // Otherwise, verify it's an image
          if (await checkUrlIsImage(faviconFromHtml)) {
            return faviconFromHtml;
          }
        }
      }
    } catch (error) {
      // Continue to fallback methods
    }
    
    // Common favicon paths to try
    const faviconPaths = [
      '/favicon.ico',
      '/favicon.png',
      '/apple-touch-icon.png',
      '/favicon-32x32.png',
      '/favicon-16x16.png'
    ];

    // Try to fetch from common locations (verify it's actually an image)
    for (const path of faviconPaths) {
      try {
        const faviconUrl = `${baseUrl}${path}`;
        if (await checkUrlIsImage(faviconUrl)) {
          return faviconUrl;
        }
      } catch (error) {
        // Continue to next path
      }
    }

    // Fallback: return default favicon URL (even if we can't verify it)
    return `${baseUrl}/favicon.ico`;
  } catch (error) {
    // If URL parsing fails, return null
    return null;
  }
}

/**
 * Fetch HTML content from a URL
 */
function fetchHtml(url) {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const client = urlObj.protocol === 'https:' ? https : http;
    
    // For HTTPS, reject unauthorized certificates (self-signed)
    const options = {
      timeout: 5000,
      rejectUnauthorized: false // Allow self-signed certificates
    };
    
    const req = client.get(url, options, (res) => {
      if (res.statusCode !== 200) {
        res.destroy();
        resolve(null);
        return;
      }
      
      let html = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => {
        html += chunk;
        // Only read first 50KB to avoid memory issues
        if (html.length > 50000) {
          res.destroy();
          resolve(html);
        }
      });
      res.on('end', () => resolve(html));
    });

    req.on('error', () => resolve(null));
    req.on('timeout', () => {
      req.destroy();
      resolve(null);
    });
  });
}

/**
 * Parse favicon URL from HTML content
 */
function parseFaviconFromHtml(html, baseUrl) {
  // Look for favicon link tags
  const faviconPatterns = [
    /<link[^>]+rel=["'](?:icon|shortcut icon|apple-touch-icon)["'][^>]+href=["']([^"']+)["']/i,
    /<link[^>]+href=["']([^"']+)["'][^>]+rel=["'](?:icon|shortcut icon|apple-touch-icon)["']/i
  ];
  
  for (const pattern of faviconPatterns) {
    const match = html.match(pattern);
    if (match && match[1]) {
      let faviconUrl = match[1];
      
      // Handle data URIs (base64 encoded images) - return as-is
      if (faviconUrl.startsWith('data:')) {
        return faviconUrl;
      }
      
      // Convert relative URLs to absolute
      if (faviconUrl.startsWith('//')) {
        faviconUrl = `https:${faviconUrl}`;
      } else if (faviconUrl.startsWith('/')) {
        faviconUrl = `${baseUrl}${faviconUrl}`;
      } else if (!faviconUrl.startsWith('http')) {
        faviconUrl = `${baseUrl}/${faviconUrl}`;
      }
      return faviconUrl;
    }
  }
  
  return null;
}

/**
 * Check if a URL exists and returns an image (not HTML)
 */
function checkUrlIsImage(url) {
  return new Promise((resolve) => {
    const urlObj = new URL(url);
    const client = urlObj.protocol === 'https:' ? https : http;
    
    // For HTTPS, reject unauthorized certificates (self-signed)
    const options = {
      timeout: 3000,
      rejectUnauthorized: false // Allow self-signed certificates
    };
    
    const req = client.get(url, options, (res) => {
      const contentType = res.headers['content-type'] || '';
      const isImage = contentType.startsWith('image/');
      const isSuccess = res.statusCode === 200 && isImage;
      res.destroy();
      resolve(isSuccess);
    });

    req.on('error', () => resolve(false));
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
  });
}


