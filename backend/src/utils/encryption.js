import crypto from 'crypto';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Encryption key - use environment variable or persistent file
// This ensures the same key is used across restarts
const KEY_FILE_PATH = join(__dirname, '../../data/.encryption_key');

function getEncryptionKey() {
  // First, try environment variable
  if (process.env.ENCRYPTION_KEY) {
    return process.env.ENCRYPTION_KEY;
  }
  
  // If key file exists, use it
  if (existsSync(KEY_FILE_PATH)) {
    try {
      return readFileSync(KEY_FILE_PATH, 'utf8').trim();
    } catch (error) {
      console.error('Error reading encryption key file:', error);
    }
  }
  
  // Generate new key and save it
  const newKey = crypto.randomBytes(32).toString('hex');
  try {
    // Ensure data directory exists
    const keyDir = dirname(KEY_FILE_PATH);
    if (!existsSync(keyDir)) {
      mkdirSync(keyDir, { recursive: true });
    }
    writeFileSync(KEY_FILE_PATH, newKey, { mode: 0o600 }); // Restrict permissions
    console.log('Generated new encryption key and saved to', KEY_FILE_PATH);
    return newKey;
  } catch (error) {
    console.error('Error saving encryption key:', error);
    // Fall back to in-memory key (will be lost on restart)
    return newKey;
  }
}

const ENCRYPTION_KEY = getEncryptionKey();
const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const SALT_LENGTH = 64;
const TAG_LENGTH = 16;

/**
 * Encrypts a string value
 * @param {string} text - Text to encrypt
 * @returns {string} - Encrypted string (format: iv:salt:tag:encrypted)
 */
export function encrypt(text) {
  if (!text) return null;
  
  const iv = crypto.randomBytes(IV_LENGTH);
  const salt = crypto.randomBytes(SALT_LENGTH);
  
  // Derive key from ENCRYPTION_KEY and salt
  const key = crypto.pbkdf2Sync(ENCRYPTION_KEY, salt, 100000, 32, 'sha256');
  
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  
  const tag = cipher.getAuthTag();
  
  // Return format: iv:salt:tag:encrypted
  return `${iv.toString('hex')}:${salt.toString('hex')}:${tag.toString('hex')}:${encrypted}`;
}

/**
 * Decrypts an encrypted string
 * @param {string} encryptedText - Encrypted string (format: iv:salt:tag:encrypted)
 * @returns {string|null} - Decrypted text or null if decryption fails
 */
export function decrypt(encryptedText) {
  if (!encryptedText) return null;
  
  try {
    const parts = encryptedText.split(':');
    if (parts.length !== 4) {
      throw new Error('Invalid encrypted format');
    }
    
    const [ivHex, saltHex, tagHex, encrypted] = parts;
    
    const iv = Buffer.from(ivHex, 'hex');
    const salt = Buffer.from(saltHex, 'hex');
    const tag = Buffer.from(tagHex, 'hex');
    
    // Derive key from ENCRYPTION_KEY and salt
    const key = crypto.pbkdf2Sync(ENCRYPTION_KEY, salt, 100000, 32, 'sha256');
    
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(tag);
    
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  } catch (error) {
    console.error('Decryption error:', error);
    return null;
  }
}

/**
 * Encrypts note content using a user's master cipher key
 * @param {string} text - Text to encrypt
 * @param {string} userMasterKey - User's master cipher key
 * @returns {string|null} - Encrypted string (format: iv:salt:tag:encrypted) or null if encryption fails
 */
export function encryptNote(text, userMasterKey) {
  if (!text || !userMasterKey) return null;
  
  try {
    const iv = crypto.randomBytes(IV_LENGTH);
    const salt = crypto.randomBytes(SALT_LENGTH);
    
    // Derive key from user's master key and salt
    const key = crypto.pbkdf2Sync(userMasterKey, salt, 100000, 32, 'sha256');
    
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
    
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const tag = cipher.getAuthTag();
    
    // Return format: iv:salt:tag:encrypted
    return `${iv.toString('hex')}:${salt.toString('hex')}:${tag.toString('hex')}:${encrypted}`;
  } catch (error) {
    console.error('Note encryption error:', error);
    return null;
  }
}

/**
 * Decrypts note content using a user's master cipher key
 * @param {string} encryptedText - Encrypted string (format: iv:salt:tag:encrypted)
 * @param {string} userMasterKey - User's master cipher key
 * @returns {string|null} - Decrypted text or null if decryption fails
 */
export function decryptNote(encryptedText, userMasterKey) {
  if (!encryptedText || !userMasterKey) return null;
  
  try {
    const parts = encryptedText.split(':');
    if (parts.length !== 4) {
      throw new Error('Invalid encrypted format');
    }
    
    const [ivHex, saltHex, tagHex, encrypted] = parts;
    
    const iv = Buffer.from(ivHex, 'hex');
    const salt = Buffer.from(saltHex, 'hex');
    const tag = Buffer.from(tagHex, 'hex');
    
    // Derive key from user's master key and salt
    const key = crypto.pbkdf2Sync(userMasterKey, salt, 100000, 32, 'sha256');
    
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(tag);
    
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  } catch (error) {
    console.error('Note decryption error:', error);
    return null;
  }
}

