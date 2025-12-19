import sharp from 'sharp';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

/**
 * File signature (magic bytes) definitions
 * These are more reliable than MIME types which can be spoofed
 */
const FILE_SIGNATURES = {
  // Images
  'image/jpeg': [
    [0xFF, 0xD8, 0xFF], // JPEG
  ],
  'image/png': [
    [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A], // PNG
  ],
  'image/gif': [
    [0x47, 0x49, 0x46, 0x38, 0x37, 0x61], // GIF87a
    [0x47, 0x49, 0x46, 0x38, 0x39, 0x61], // GIF89a
  ],
  'image/webp': [
    [0x52, 0x49, 0x46, 0x46], // RIFF (WebP starts with RIFF, WEBP identifier is at offset 8)
  ],
  // Documents
  'application/pdf': [
    [0x25, 0x50, 0x44, 0x46], // %PDF
  ],
  'application/msword': [
    [0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1], // MS Office (DOC, XLS, PPT)
  ],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': [
    [0x50, 0x4B, 0x03, 0x04], // ZIP/Office Open XML (DOCX, XLSX)
  ],
  'application/vnd.ms-excel': [
    [0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1], // MS Office
  ],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': [
    [0x50, 0x4B, 0x03, 0x04], // ZIP/Office Open XML
  ],
  'text/csv': [
    // CSV files don't have a standard magic byte, but we can check for text patterns
  ],
};

/**
 * Dangerous file patterns that indicate potential malware
 */
const MALICIOUS_PATTERNS = [
  // Script injection patterns
  /<script[^>]*>/i,
  /javascript:/i,
  /onerror\s*=/i,
  /onload\s*=/i,
  /onclick\s*=/i,
  /eval\s*\(/i,
  /document\.write/i,
  /\.exec\s*\(/i,
  /\.system\s*\(/i,
  // PHP code
  /<\?php/i,
  /<\?=/i,
  // Shell commands
  /bin\/sh/i,
  /bin\/bash/i,
  /cmd\.exe/i,
  /powershell/i,
  // SQL injection patterns
  /union\s+select/i,
  /drop\s+table/i,
  /delete\s+from/i,
  // Base64 encoded executables (common in malware)
  /TVqQAAMAAAAEAAAA/i, // PE header in base64
];

/**
 * Check if buffer matches a file signature
 */
function matchesFileSignature(buffer, mimeType) {
  const signatures = FILE_SIGNATURES[mimeType];
  if (!signatures || signatures.length === 0) {
    // For types without signatures (like CSV), we'll do other checks
    return null;
  }

  for (const signature of signatures) {
    if (buffer.length < signature.length) {
      continue;
    }
    
    let matches = true;
    for (let i = 0; i < signature.length; i++) {
      if (buffer[i] !== signature[i]) {
        matches = false;
        break;
      }
    }
    
    if (matches) {
      // Special check for WebP: verify WEBP identifier at offset 8
      if (mimeType === 'image/webp' && buffer.length >= 12) {
        const hasWebp = buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50;
        return hasWebp;
      }
      return true;
    }
  }
  
  return false;
}

/**
 * Scan buffer for malicious patterns
 */
function scanForMaliciousPatterns(buffer, filename) {
  const issues = [];
  
  // Convert buffer to string for pattern matching (first 1MB to avoid memory issues)
  const maxScanSize = Math.min(buffer.length, 1024 * 1024);
  const bufferString = buffer.slice(0, maxScanSize).toString('utf8', 0, maxScanSize);
  
  // Check for malicious patterns
  for (const pattern of MALICIOUS_PATTERNS) {
    if (pattern.test(bufferString)) {
      issues.push(`Potentially malicious pattern detected: ${pattern.toString()}`);
    }
  }
  
  // Check filename for dangerous extensions
  const dangerousExtensions = ['.exe', '.bat', '.cmd', '.com', '.scr', '.vbs', '.js', '.jar', '.sh', '.php', '.asp', '.aspx', '.jsp'];
  const lowerFilename = filename.toLowerCase();
  for (const ext of dangerousExtensions) {
    if (lowerFilename.endsWith(ext)) {
      issues.push(`Dangerous file extension detected: ${ext}`);
    }
  }
  
  // Check for double extensions (e.g., file.pdf.exe)
  const parts = lowerFilename.split('.');
  if (parts.length > 2) {
    const lastExt = parts[parts.length - 1];
    const secondLastExt = parts[parts.length - 2];
    if (dangerousExtensions.includes(`.${lastExt}`) || dangerousExtensions.includes(`.${secondLastExt}`)) {
      issues.push('Suspicious double extension detected');
    }
  }
  
  return issues;
}

/**
 * Validate image file using Sharp
 */
async function validateImage(buffer, mimeType) {
  try {
    const metadata = await sharp(buffer).metadata();
    
    // Check if image dimensions are reasonable (prevent decompression bombs)
    const maxDimension = 10000; // 10,000 pixels max
    if (metadata.width > maxDimension || metadata.height > maxDimension) {
      throw new Error(`Image dimensions too large: ${metadata.width}x${metadata.height}`);
    }
    
    // Check file size vs pixel count (detect decompression bombs)
    const pixelCount = metadata.width * metadata.height;
    const bytesPerPixel = buffer.length / pixelCount;
    if (bytesPerPixel < 0.1) { // Suspiciously low bytes per pixel
      throw new Error('Potential decompression bomb detected');
    }
    
    // Verify image format matches expected MIME type
    const formatMap = {
      'jpeg': 'image/jpeg',
      'png': 'image/png',
      'gif': 'image/gif',
      'webp': 'image/webp',
    };
    
    if (formatMap[metadata.format] !== mimeType) {
      throw new Error(`Image format mismatch: expected ${mimeType}, got ${metadata.format}`);
    }
    
    return { valid: true, metadata };
  } catch (error) {
    return { valid: false, error: error.message };
  }
}

/**
 * Check if ClamAV is available (optional virus scanning)
 */
async function checkClamAVAvailable() {
  try {
    await execAsync('which clamdscan || which clamscan');
    return true;
  } catch {
    return false;
  }
}

/**
 * Scan file with ClamAV if available
 */
async function scanWithClamAV(buffer, tempPath) {
  const fs = await import('fs/promises');
  
  try {
    // Write buffer to temp file for scanning
    await fs.writeFile(tempPath, buffer);
    
    // Try clamdscan first (daemon mode, faster)
    try {
      const { stdout } = await execAsync(`clamdscan "${tempPath}"`);
      await fs.unlink(tempPath);
      
      if (stdout.includes('FOUND')) {
        return { clean: false, threat: stdout.match(/FOUND: (.+)/)?.[1] || 'Unknown threat' };
      }
      return { clean: true };
    } catch (error) {
      // Fall back to clamscan
      try {
        const { stdout } = await execAsync(`clamscan "${tempPath}"`);
        await fs.unlink(tempPath);
        
        if (stdout.includes('FOUND')) {
          return { clean: false, threat: stdout.match(/FOUND: (.+)/)?.[1] || 'Unknown threat' };
        }
        return { clean: true };
      } catch (clamError) {
        await fs.unlink(tempPath).catch(() => {});
        throw new Error('ClamAV scan failed');
      }
    }
  } catch (error) {
    await fs.unlink(tempPath).catch(() => {});
    throw error;
  }
}

/**
 * Comprehensive file security scan
 * @param {Buffer} buffer - File buffer to scan
 * @param {string} filename - Original filename
 * @param {string} mimeType - Declared MIME type
 * @param {Object} options - Scan options
 * @returns {Promise<Object>} Scan result
 */
export async function scanFile(buffer, filename, mimeType, options = {}) {
  const {
    enableVirusScan = false,
    tempDir = '/tmp',
    strictMode = true,
  } = options;
  
  const result = {
    safe: true,
    issues: [],
    warnings: [],
    metadata: {},
  };
  
  try {
    // 1. Check file size
    if (buffer.length === 0) {
      result.safe = false;
      result.issues.push('File is empty');
      return result;
    }
    
    // 2. Validate file signature (magic bytes)
    const signatureMatch = matchesFileSignature(buffer, mimeType);
    if (signatureMatch === false) {
      result.safe = false;
      result.issues.push(`File signature does not match declared MIME type: ${mimeType}`);
    } else if (signatureMatch === null && strictMode) {
      // For files without signatures, we'll do other checks
      result.warnings.push(`File type ${mimeType} does not have a standard signature - relying on other checks`);
    }
    
    // 3. Scan for malicious patterns
    const patternIssues = scanForMaliciousPatterns(buffer, filename);
    if (patternIssues.length > 0) {
      result.safe = false;
      result.issues.push(...patternIssues);
    }
    
    // 4. Validate images specifically
    if (mimeType.startsWith('image/')) {
      const imageValidation = await validateImage(buffer, mimeType);
      if (!imageValidation.valid) {
        result.safe = false;
        result.issues.push(`Image validation failed: ${imageValidation.error}`);
      } else {
        result.metadata.image = imageValidation.metadata;
      }
    }
    
    // 5. Virus scanning (optional, requires ClamAV)
    if (enableVirusScan) {
      const clamAvailable = await checkClamAVAvailable();
      if (clamAvailable) {
        const crypto = await import('crypto');
        const path = await import('path');
        const tempPath = path.join(tempDir, `scan_${crypto.randomBytes(16).toString('hex')}`);
        
        try {
          const virusResult = await scanWithClamAV(buffer, tempPath);
          if (!virusResult.clean) {
            result.safe = false;
            result.issues.push(`Virus detected: ${virusResult.threat}`);
          }
        } catch (error) {
          result.warnings.push(`Virus scan unavailable: ${error.message}`);
        }
      } else {
        result.warnings.push('ClamAV not available - virus scanning skipped');
      }
    }
    
    // 6. Additional checks for Office documents
    if (mimeType.includes('office') || mimeType.includes('msword') || mimeType.includes('spreadsheet')) {
      // Check for embedded macros (potential malware vector)
      const bufferString = buffer.slice(0, Math.min(buffer.length, 1024 * 1024)).toString('utf8', 0, Math.min(buffer.length, 1024 * 1024));
      if (bufferString.includes('VBA') || bufferString.includes('Macro') || bufferString.includes('AutoOpen')) {
        result.warnings.push('Office document contains macros - ensure macros are disabled when opening');
      }
    }
    
    return result;
  } catch (error) {
    result.safe = false;
    result.issues.push(`Scan error: ${error.message}`);
    return result;
  }
}

/**
 * Quick validation for file uploads
 * Returns true if file passes basic security checks
 */
export async function isFileSafe(buffer, filename, mimeType, options = {}) {
  const scanResult = await scanFile(buffer, filename, mimeType, options);
  return scanResult.safe;
}

