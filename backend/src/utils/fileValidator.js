/**
 * File validation utilities
 * Validates file uploads for security and compliance
 */

import fs from 'fs';

// Magic bytes for common image formats
const MAGIC_BYTES = {
  'image/jpeg': [
    [0xFF, 0xD8, 0xFF], // JPEG
  ],
  'image/jpg': [
    [0xFF, 0xD8, 0xFF], // JPEG (same as image/jpeg)
  ],
  'image/png': [
    [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A], // PNG
  ],
};

// Allowed MIME types for background images
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png'];
const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png'];

/**
 * Validates file magic bytes against declared MIME type
 * @param {string} filePath - Path to the file
 * @param {string} declaredMimeType - MIME type declared in upload
 * @returns {boolean} - True if magic bytes match declared type
 */
export function validateMagicBytes(filePath, declaredMimeType) {
  try {
    const buffer = fs.readFileSync(filePath);
    const magicBytes = Array.from(buffer.slice(0, 10));
    
    const expectedBytes = MAGIC_BYTES[declaredMimeType];
    if (!expectedBytes) {
      return false;
    }
    
    // Check if file starts with any of the expected magic byte sequences
    return expectedBytes.some(expected => {
      return expected.every((byte, index) => magicBytes[index] === byte);
    });
  } catch (error) {
    return false;
  }
}

/**
 * Validates file extension
 * @param {string} filename - Original filename
 * @returns {boolean} - True if extension is allowed
 */
export function validateFileExtension(filename) {
  const ext = filename.toLowerCase().substring(filename.lastIndexOf('.'));
  return ALLOWED_EXTENSIONS.includes(ext);
}

/**
 * Validates MIME type
 * @param {string} mimeType - MIME type
 * @returns {boolean} - True if MIME type is allowed
 */
export function validateMimeType(mimeType) {
  return ALLOWED_MIME_TYPES.includes(mimeType);
}

/**
 * Gets image dimensions using sharp (if available) or basic validation
 * @param {string} filePath - Path to the image file
 * @returns {Promise<{width: number, height: number} | null>} - Image dimensions or null
 */
export async function getImageDimensions(filePath) {
  try {
    // Try to use sharp if available
    let sharp;
    try {
      sharp = (await import('sharp')).default;
    } catch {
      sharp = null;
    }
    
    if (sharp) {
      const metadata = await sharp(filePath).metadata();
      return {
        width: metadata.width,
        height: metadata.height
      };
    }
    
    // Fallback: Read PNG/JPEG headers for basic dimension extraction
    const buffer = fs.readFileSync(filePath);
    
    // For PNG files, dimensions are at bytes 16-23
    if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47) {
      const width = buffer.readUInt32BE(16);
      const height = buffer.readUInt32BE(20);
      return { width, height };
    }
    
    // For JPEG files, dimensions are in SOF markers (more complex)
    // For now, return null and let sharp handle it if available
    return null;
  } catch (error) {
    return null;
  }
}

/**
 * Validates image file comprehensively
 * @param {Object} file - Multer file object
 * @param {number} maxWidth - Maximum allowed width in pixels
 * @returns {Promise<{valid: boolean, error?: string}>} - Validation result
 */
export async function validateImageFile(file, maxWidth = 1920) {
  // Check file exists
  if (!file || !file.path) {
    return { valid: false, error: 'No file provided' };
  }
  
  // Check file size (20MB max)
  const maxSize = 20 * 1024 * 1024; // 20MB
  if (file.size > maxSize) {
    return { valid: false, error: 'File size exceeds 20MB limit' };
  }
  
  // Validate MIME type
  if (!validateMimeType(file.mimetype)) {
    return { valid: false, error: 'Only PNG and JPG files are allowed' };
  }
  
  // Validate file extension
  if (!validateFileExtension(file.originalname)) {
    return { valid: false, error: 'Invalid file extension. Only .png, .jpg, and .jpeg are allowed' };
  }
  
  // Validate magic bytes (actual file content)
  if (!validateMagicBytes(file.path, file.mimetype)) {
    return { valid: false, error: 'File content does not match declared file type' };
  }
  
  // Check image dimensions
  try {
    const dimensions = await getImageDimensions(file.path);
    if (dimensions) {
      if (dimensions.width > maxWidth) {
        return { valid: false, error: `Image width (${dimensions.width}px) exceeds maximum allowed width of ${maxWidth}px. Please resize the image before uploading.` };
      }
    }
  } catch (error) {
    // If we can't read dimensions, still allow the file (dimension check is best-effort)
    // This prevents blocking valid files if sharp is not available
  }
  
  return { valid: true };
}

/**
 * Cleans up a file if validation fails
 * @param {string} filePath - Path to file to delete
 */
export function cleanupFile(filePath) {
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (error) {
    // Ignore cleanup errors
  }
}

