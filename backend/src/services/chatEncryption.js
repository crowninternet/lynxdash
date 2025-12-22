import crypto from 'crypto';
import { encrypt, decrypt } from '../utils/encryption.js';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const SALT_LENGTH = 64;
const TAG_LENGTH = 16;

/**
 * Generate a disposable cipher key for a chat session
 * @returns {string} - Random 32-byte key as hex string
 */
export function generateChatCipherKey() {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Encrypt a message using a chat session cipher key
 * @param {string} message - Plain text message to encrypt
 * @param {string} cipherKey - Chat session cipher key (hex string)
 * @returns {string|null} - Encrypted string (format: iv:salt:tag:encrypted) or null if encryption fails
 */
export function encryptChatMessage(message, cipherKey) {
  if (!message || !cipherKey) return null;
  
  try {
    const iv = crypto.randomBytes(IV_LENGTH);
    const salt = crypto.randomBytes(SALT_LENGTH);
    
    // Derive key from cipher key and salt
    const key = crypto.pbkdf2Sync(cipherKey, salt, 100000, 32, 'sha256');
    
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
    
    let encrypted = cipher.update(message, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const tag = cipher.getAuthTag();
    
    // Return format: iv:salt:tag:encrypted
    return `${iv.toString('hex')}:${salt.toString('hex')}:${tag.toString('hex')}:${encrypted}`;
  } catch (error) {
    console.error('Chat message encryption error:', error);
    return null;
  }
}

/**
 * Decrypt a message using a chat session cipher key
 * @param {string} encryptedMessage - Encrypted string (format: iv:salt:tag:encrypted)
 * @param {string} cipherKey - Chat session cipher key (hex string)
 * @returns {string|null} - Decrypted message or null if decryption fails
 */
export function decryptChatMessage(encryptedMessage, cipherKey) {
  if (!encryptedMessage || !cipherKey) return null;
  
  try {
    const parts = encryptedMessage.split(':');
    if (parts.length !== 4) {
      throw new Error('Invalid encrypted format');
    }
    
    const [ivHex, saltHex, tagHex, encrypted] = parts;
    
    const iv = Buffer.from(ivHex, 'hex');
    const salt = Buffer.from(saltHex, 'hex');
    const tag = Buffer.from(tagHex, 'hex');
    
    // Derive key from cipher key and salt
    const key = crypto.pbkdf2Sync(cipherKey, salt, 100000, 32, 'sha256');
    
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(tag);
    
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  } catch (error) {
    console.error('Chat message decryption error:', error);
    return null;
  }
}

/**
 * Encrypt a cipher key for storage in database
 * Uses the system encryption key
 * @param {string} cipherKey - Plain cipher key to encrypt
 * @returns {string|null} - Encrypted cipher key or null if encryption fails
 */
export function encryptCipherKeyForStorage(cipherKey) {
  if (!cipherKey) return null;
  return encrypt(cipherKey);
}

/**
 * Decrypt a cipher key from database
 * Uses the system encryption key
 * @param {string} encryptedCipherKey - Encrypted cipher key
 * @returns {string|null} - Decrypted cipher key or null if decryption fails
 */
export function decryptCipherKeyFromStorage(encryptedCipherKey) {
  if (!encryptedCipherKey) return null;
  return decrypt(encryptedCipherKey);
}

/**
 * Encrypt binary data using a chat session cipher key
 * @param {Buffer} buffer - Binary data to encrypt
 * @param {string} cipherKey - Chat session cipher key (hex string)
 * @returns {string|null} - Encrypted hex string (format: iv:salt:tag:encrypted) or null if encryption fails
 */
export function encryptChatBinary(buffer, cipherKey) {
  if (!buffer || !cipherKey) return null;
  
  try {
    const iv = crypto.randomBytes(IV_LENGTH);
    const salt = crypto.randomBytes(SALT_LENGTH);
    
    // Derive key from cipher key and salt
    const key = crypto.pbkdf2Sync(cipherKey, salt, 100000, 32, 'sha256');
    
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
    
    // Encrypt binary data
    let encrypted = cipher.update(buffer);
    encrypted = Buffer.concat([encrypted, cipher.final()]);
    
    const tag = cipher.getAuthTag();
    
    // Return format: iv:salt:tag:encrypted (all as hex strings)
    return `${iv.toString('hex')}:${salt.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
  } catch (error) {
    console.error('Chat binary encryption error:', error);
    return null;
  }
}

/**
 * Decrypt binary data using a chat session cipher key
 * @param {string} encryptedHex - Encrypted hex string (format: iv:salt:tag:encrypted)
 * @param {string} cipherKey - Chat session cipher key (hex string)
 * @returns {Buffer|null} - Decrypted binary data or null if decryption fails
 */
export function decryptChatBinary(encryptedHex, cipherKey) {
  if (!encryptedHex || !cipherKey) return null;
  
  try {
    const parts = encryptedHex.split(':');
    if (parts.length !== 4) {
      throw new Error('Invalid encrypted format');
    }
    
    const [ivHex, saltHex, tagHex, encryptedDataHex] = parts;
    
    const iv = Buffer.from(ivHex, 'hex');
    const salt = Buffer.from(saltHex, 'hex');
    const tag = Buffer.from(tagHex, 'hex');
    const encrypted = Buffer.from(encryptedDataHex, 'hex');
    
    // Derive key from cipher key and salt
    const key = crypto.pbkdf2Sync(cipherKey, salt, 100000, 32, 'sha256');
    
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(tag);
    
    let decrypted = decipher.update(encrypted);
    decrypted = Buffer.concat([decrypted, decipher.final()]);
    
    return decrypted;
  } catch (error) {
    console.error('Chat binary decryption error:', error);
    return null;
  }
}

