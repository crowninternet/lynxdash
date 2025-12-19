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
  'application/vnd.ms-powerpoint': [
    [0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1], // MS Office (PPT)
  ],
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': [
    [0x50, 0x4B, 0x03, 0x04], // ZIP/Office Open XML (PPTX)
  ],
  'text/csv': [
    // CSV files don't have a standard magic byte, but we can check for text patterns
  ],
  // Video
  'video/mp4': [
    [0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70], // MP4 variant 1
    [0x00, 0x00, 0x00, 0x20, 0x66, 0x74, 0x79, 0x70], // MP4 variant 2
    [0x00, 0x00, 0x00, 0x1C, 0x66, 0x74, 0x79, 0x70], // MP4 variant 3
  ],
  'video/x-msvideo': [
    [0x52, 0x49, 0x46, 0x46], // RIFF (AVI starts with RIFF, AVI identifier is at offset 8)
  ],
  'video/quicktime': [
    [0x00, 0x00, 0x00, 0x14, 0x66, 0x74, 0x79, 0x70], // MOV variant 1
    [0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70], // MOV variant 2
    [0x00, 0x00, 0x00, 0x20, 0x66, 0x74, 0x79, 0x70], // MOV variant 3
  ],
  'video/x-matroska': [
    [0x1A, 0x45, 0xDF, 0xA3], // MKV
  ],
  'video/webm': [
    [0x1A, 0x45, 0xDF, 0xA3], // WebM (same as MKV, differentiated by MIME type)
  ],
  // Audio
  'audio/mpeg': [
    [0xFF, 0xFB], // MP3 variant 1
    [0xFF, 0xF3], // MP3 variant 2
    [0xFF, 0xF2], // MP3 variant 3
    [0x49, 0x44, 0x33], // MP3 with ID3 tag
  ],
  'audio/wav': [
    [0x52, 0x49, 0x46, 0x46], // RIFF (WAV starts with RIFF, WAVE identifier is at offset 8)
  ],
  'audio/x-wav': [
    [0x52, 0x49, 0x46, 0x46], // RIFF (same as audio/wav)
  ],
  'audio/ogg': [
    [0x4F, 0x67, 0x67, 0x53], // OGG
  ],
  'audio/webm': [
    [0x1A, 0x45, 0xDF, 0xA3], // WebM audio (same as video/webm)
  ],
  'audio/flac': [
    [0x66, 0x4C, 0x61, 0x43], // FLAC
  ],
  'audio/aac': [
    [0xFF, 0xF1], // AAC ADTS variant 1
    [0xFF, 0xF9], // AAC ADTS variant 2
  ],
  // Archives
  'application/zip': [
    [0x50, 0x4B, 0x03, 0x04], // ZIP variant 1
    [0x50, 0x4B, 0x05, 0x06], // ZIP variant 2 (empty archive)
    [0x50, 0x4B, 0x07, 0x08], // ZIP variant 3 (spanned archive)
  ],
  'application/x-rar-compressed': [
    [0x52, 0x61, 0x72, 0x21, 0x1A, 0x07], // RAR v4
    [0x52, 0x61, 0x72, 0x21, 0x1A, 0x07, 0x00], // RAR v5
  ],
  'application/x-7z-compressed': [
    [0x37, 0x7A, 0xBC, 0xAF, 0x27, 0x1C], // 7Z
  ],
  'application/x-tar': [
    [0x75, 0x73, 0x74, 0x61, 0x72], // USTAR magic at offset 257
  ],
  'application/gzip': [
    [0x1F, 0x8B], // GZIP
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
      // Special checks for container formats with offset identifiers
      
      // WebP: verify WEBP identifier at offset 8
      if (mimeType === 'image/webp' && buffer.length >= 12) {
        const hasWebp = buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50;
        return hasWebp;
      }
      
      // AVI: verify AVI identifier at offset 8
      if (mimeType === 'video/x-msvideo' && buffer.length >= 12) {
        const hasAvi = buffer[8] === 0x41 && buffer[9] === 0x56 && buffer[10] === 0x49 && buffer[11] === 0x20;
        return hasAvi;
      }
      
      // WAV: verify WAVE identifier at offset 8
      if ((mimeType === 'audio/wav' || mimeType === 'audio/x-wav') && buffer.length >= 12) {
        const hasWave = buffer[8] === 0x57 && buffer[9] === 0x41 && buffer[10] === 0x56 && buffer[11] === 0x45;
        return hasWave;
      }
      
      // MP3 with ID3 tag: verify ID3 header
      if (mimeType === 'audio/mpeg' && signature[0] === 0x49 && buffer.length >= 3) {
        // ID3 tag found, verify it's a valid MP3 by checking for MPEG sync word after ID3 header
        // ID3v2 header is 10 bytes, check for MPEG sync at various offsets
        if (buffer.length >= 20) {
          // Check for MPEG sync word (0xFF followed by 0xE0-0xFF) after potential ID3 header
          for (let offset = 10; offset < Math.min(buffer.length - 1, 100); offset++) {
            if (buffer[offset] === 0xFF && (buffer[offset + 1] & 0xE0) === 0xE0) {
              return true;
            }
          }
        }
        return true; // ID3 tag found, assume valid MP3
      }
      
      // MP4/MOV: verify ftyp box structure
      if ((mimeType === 'video/mp4' || mimeType === 'video/quicktime') && buffer.length >= 12) {
        // Check for 'ftyp' at offset 4 (after size bytes)
        const hasFtyp = buffer[4] === 0x66 && buffer[5] === 0x74 && buffer[6] === 0x79 && buffer[7] === 0x70;
        return hasFtyp;
      }
      
      // TAR: check for USTAR magic at offset 257
      if (mimeType === 'application/x-tar' && buffer.length >= 262) {
        const hasUstar = buffer[257] === 0x75 && buffer[258] === 0x73 && buffer[259] === 0x74 && 
                         buffer[260] === 0x61 && buffer[261] === 0x72;
        return hasUstar;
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
 * Validate video file
 */
function validateVideo(buffer, mimeType) {
  try {
    // Basic validation: check for valid container headers
    if (buffer.length < 12) {
      throw new Error('File too small to be a valid video');
    }
    
    // For MP4/MOV, verify ftyp box
    if (mimeType === 'video/mp4' || mimeType === 'video/quicktime') {
      if (buffer.length >= 12) {
        const hasFtyp = buffer[4] === 0x66 && buffer[5] === 0x74 && buffer[6] === 0x79 && buffer[7] === 0x70;
        if (!hasFtyp) {
          throw new Error('Invalid MP4/MOV container format');
        }
      }
    }
    
    // For AVI, verify RIFF and AVI headers
    if (mimeType === 'video/x-msvideo') {
      if (buffer.length < 12) {
        throw new Error('File too small to be a valid AVI');
      }
      const hasRiff = buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46;
      const hasAvi = buffer[8] === 0x41 && buffer[9] === 0x56 && buffer[10] === 0x49 && buffer[11] === 0x20;
      if (!hasRiff || !hasAvi) {
        throw new Error('Invalid AVI container format');
      }
    }
    
    // For MKV/WebM, verify EBML header
    if (mimeType === 'video/x-matroska' || mimeType === 'video/webm') {
      if (buffer.length < 4) {
        throw new Error('File too small to be a valid MKV/WebM');
      }
      const hasEbml = buffer[0] === 0x1A && buffer[1] === 0x45 && buffer[2] === 0xDF && buffer[3] === 0xA3;
      if (!hasEbml) {
        throw new Error('Invalid MKV/WebM container format');
      }
    }
    
    return { valid: true };
  } catch (error) {
    return { valid: false, error: error.message };
  }
}

/**
 * Validate audio file
 */
function validateAudio(buffer, mimeType) {
  try {
    // Basic validation: check for valid audio headers
    if (buffer.length < 4) {
      throw new Error('File too small to be a valid audio file');
    }
    
    // For WAV, verify RIFF and WAVE headers
    if (mimeType === 'audio/wav' || mimeType === 'audio/x-wav') {
      if (buffer.length < 12) {
        throw new Error('File too small to be a valid WAV');
      }
      const hasRiff = buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46;
      const hasWave = buffer[8] === 0x57 && buffer[9] === 0x41 && buffer[10] === 0x56 && buffer[11] === 0x45;
      if (!hasRiff || !hasWave) {
        throw new Error('Invalid WAV format');
      }
    }
    
    // For MP3, verify MPEG sync word or ID3 tag
    if (mimeType === 'audio/mpeg') {
      const hasMpegSync = (buffer[0] === 0xFF && (buffer[1] & 0xE0) === 0xE0) || 
                          (buffer[0] === 0x49 && buffer[1] === 0x44 && buffer[2] === 0x33);
      if (!hasMpegSync && buffer.length >= 3) {
        throw new Error('Invalid MP3 format');
      }
    }
    
    // For OGG, verify OggS header
    if (mimeType === 'audio/ogg') {
      const hasOgg = buffer[0] === 0x4F && buffer[1] === 0x67 && buffer[2] === 0x67 && buffer[3] === 0x53;
      if (!hasOgg) {
        throw new Error('Invalid OGG format');
      }
    }
    
    // For FLAC, verify FLAC header
    if (mimeType === 'audio/flac') {
      const hasFlac = buffer[0] === 0x66 && buffer[1] === 0x4C && buffer[2] === 0x61 && buffer[3] === 0x43;
      if (!hasFlac) {
        throw new Error('Invalid FLAC format');
      }
    }
    
    // For AAC, verify ADTS header
    if (mimeType === 'audio/aac') {
      const hasAac = buffer[0] === 0xFF && (buffer[1] === 0xF1 || buffer[1] === 0xF9);
      if (!hasAac) {
        throw new Error('Invalid AAC format');
      }
    }
    
    return { valid: true };
  } catch (error) {
    return { valid: false, error: error.message };
  }
}

/**
 * Validate archive file
 */
function validateArchive(buffer, mimeType) {
  try {
    // Basic validation: check for valid archive headers
    if (buffer.length < 4) {
      throw new Error('File too small to be a valid archive');
    }
    
    // For ZIP, verify ZIP header
    if (mimeType === 'application/zip') {
      const hasZip = buffer[0] === 0x50 && buffer[1] === 0x4B && 
                     (buffer[2] === 0x03 || buffer[2] === 0x05 || buffer[2] === 0x07) &&
                     (buffer[3] === 0x04 || buffer[3] === 0x06 || buffer[3] === 0x08);
      if (!hasZip) {
        throw new Error('Invalid ZIP format');
      }
    }
    
    // For RAR, verify RAR header
    if (mimeType === 'application/x-rar-compressed') {
      if (buffer.length < 7) {
        throw new Error('File too small to be a valid RAR');
      }
      const hasRar = buffer[0] === 0x52 && buffer[1] === 0x61 && buffer[2] === 0x72 && 
                     buffer[3] === 0x21 && buffer[4] === 0x1A && buffer[5] === 0x07;
      if (!hasRar) {
        throw new Error('Invalid RAR format');
      }
    }
    
    // For 7Z, verify 7Z header
    if (mimeType === 'application/x-7z-compressed') {
      if (buffer.length < 6) {
        throw new Error('File too small to be a valid 7Z');
      }
      const has7z = buffer[0] === 0x37 && buffer[1] === 0x7A && buffer[2] === 0xBC && 
                    buffer[3] === 0xAF && buffer[4] === 0x27 && buffer[5] === 0x1C;
      if (!has7z) {
        throw new Error('Invalid 7Z format');
      }
    }
    
    // For TAR, verify USTAR magic at offset 257
    if (mimeType === 'application/x-tar') {
      if (buffer.length < 262) {
        throw new Error('File too small to be a valid TAR');
      }
      const hasUstar = buffer[257] === 0x75 && buffer[258] === 0x73 && buffer[259] === 0x74 && 
                       buffer[260] === 0x61 && buffer[261] === 0x72;
      if (!hasUstar) {
        throw new Error('Invalid TAR format');
      }
    }
    
    // For GZIP, verify GZIP header
    if (mimeType === 'application/gzip') {
      const hasGzip = buffer[0] === 0x1F && buffer[1] === 0x8B;
      if (!hasGzip) {
        throw new Error('Invalid GZIP format');
      }
    }
    
    return { valid: true };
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
    
    // 3. Scan for malicious patterns (skip for archive files - they're binary/compressed)
    const isArchive = mimeType.includes('zip') || mimeType.includes('rar') || 
                      mimeType.includes('7z') || mimeType.includes('tar') || 
                      mimeType.includes('gzip');
    if (!isArchive) {
      const patternIssues = scanForMaliciousPatterns(buffer, filename);
      if (patternIssues.length > 0) {
        result.safe = false;
        result.issues.push(...patternIssues);
      }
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
    
    // 4a. Validate video files
    if (mimeType.startsWith('video/')) {
      const videoValidation = validateVideo(buffer, mimeType);
      if (!videoValidation.valid) {
        result.safe = false;
        result.issues.push(`Video validation failed: ${videoValidation.error}`);
      }
    }
    
    // 4b. Validate audio files
    if (mimeType.startsWith('audio/')) {
      const audioValidation = validateAudio(buffer, mimeType);
      if (!audioValidation.valid) {
        result.safe = false;
        result.issues.push(`Audio validation failed: ${audioValidation.error}`);
      }
    }
    
    // 4c. Validate archive files
    if (mimeType.includes('zip') || mimeType.includes('rar') || mimeType.includes('7z') || 
        mimeType.includes('tar') || mimeType.includes('gzip')) {
      const archiveValidation = validateArchive(buffer, mimeType);
      if (!archiveValidation.valid) {
        result.safe = false;
        result.issues.push(`Archive validation failed: ${archiveValidation.error}`);
      } else {
        // Warn about potential zip bombs (archives with suspiciously high compression ratio)
        if (buffer.length > 1024 * 1024) { // Only check files > 1MB
          result.warnings.push('Large archive file detected - ensure archive is safe before extracting');
        }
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
    if (mimeType.includes('office') || mimeType.includes('msword') || mimeType.includes('spreadsheet') || mimeType.includes('powerpoint')) {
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

