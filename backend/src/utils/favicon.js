import https from 'https';
import http from 'http';
import { URL } from 'url';

/**
 * Fetches favicon URL from a given website URL
 * Tries multiple common favicon locations
 */
export async function fetchFavicon(siteUrl) {
  try {
    const url = new URL(siteUrl);
    const baseUrl = `${url.protocol}//${url.host}`;
    
    // Common favicon paths to try
    const faviconPaths = [
      '/favicon.ico',
      '/favicon.png',
      '/apple-touch-icon.png',
      '/favicon-32x32.png',
      '/favicon-16x16.png'
    ];

    // Try to fetch from common locations
    for (const path of faviconPaths) {
      try {
        const faviconUrl = `${baseUrl}${path}`;
        if (await checkUrlExists(faviconUrl)) {
          return faviconUrl;
        }
      } catch (error) {
        // Continue to next path
      }
    }

    // Fallback: return default favicon URL
    return `${baseUrl}/favicon.ico`;
  } catch (error) {
    // If URL parsing fails, return null
    return null;
  }
}

/**
 * Check if a URL exists and is accessible
 */
function checkUrlExists(url) {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const client = urlObj.protocol === 'https:' ? https : http;
    
    const req = client.get(url, { timeout: 3000 }, (res) => {
      resolve(res.statusCode === 200);
      res.destroy();
    });

    req.on('error', () => resolve(false));
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
  });
}


