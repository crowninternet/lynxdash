import db from '../config/database.js';
import bcrypt from 'bcryptjs';
import speakeasy from 'speakeasy';
import Category from './Category.js';
import Bookmark from './Bookmark.js';
import { encrypt, decrypt } from '../utils/encryption.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

// Strong password hashing with increased rounds (12 rounds = ~300ms, good balance)
const BCRYPT_ROUNDS = 12;

class User {
  static generateVerificationCode() {
    // Generate 6-digit code
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  static create(username, email, password, isAdmin = false, isVerified = false) {
    // Use async hashing for better performance and security
    const passwordHash = bcrypt.hashSync(password, BCRYPT_ROUNDS);
    
    let verificationCode = null;
    let verificationExpiresAt = null;
    
    // Admins are always verified, regular users need verification unless explicitly set
    const shouldVerify = isAdmin ? false : !isVerified;
    
    if (shouldVerify) {
      verificationCode = this.generateVerificationCode();
      // Set expiration to 10 minutes from now
      const expiresAt = new Date();
      expiresAt.setMinutes(expiresAt.getMinutes() + 10);
      verificationExpiresAt = expiresAt.toISOString();
    }
    
    const stmt = db.prepare(`
      INSERT INTO users (username, email, password_hash, is_admin, is_verified, verification_code, verification_expires_at, dark_mode, background_image, background_opacity, zip_code) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(
      username, 
      email, 
      passwordHash, 
      isAdmin ? 1 : 0,
      isAdmin ? 1 : (isVerified ? 1 : 0), // Admins always verified
      verificationCode,
      verificationExpiresAt,
      1, // dark_mode = 1 (true) by default for new users
      '/uploads/images/bg_5_1763072481257_lynx.jpg', // Default background image
      50, // background_opacity = 50% by default for new users
      '10036' // zip_code = 10036 by default for new users
    );
    
    const user = this.findById(result.lastInsertRowid);
    
    // Create sample bookmarks and categories for new users (not admins)
    if (!isAdmin && user) {
      this.createSampleData(user.id);
    }
    
    // Return user with verification code for email sending
    return {
      ...user,
      verification_code: verificationCode
    };
  }

  static createSampleData(userId) {
    // Create sample categories
    const generalCategory = Category.create(userId, 'General', '#3B82F6', 'FolderIcon');
    const techCategory = Category.create(userId, 'Technology', '#10B981', 'ComputerDesktopIcon');
    
    // Create sample bookmarks
    Bookmark.create(
      userId,
      generalCategory.id,
      'Welcome to Lynx',
      'https://github.com',
      null,
      'Your personal dashboard for organizing bookmarks'
    );
    
    Bookmark.create(
      userId,
      techCategory.id,
      'React Documentation',
      'https://react.dev',
      null,
      'Official React documentation'
    );
    
    Bookmark.create(
      userId,
      techCategory.id,
      'Tailwind CSS',
      'https://tailwindcss.com',
      null,
      'Utility-first CSS framework'
    );
    
    Bookmark.create(
      userId,
      generalCategory.id,
      'Example Bookmark',
      'https://example.com',
      null,
      'This is a sample bookmark - feel free to edit or delete it'
    );
  }

  static findById(id) {
    const stmt = db.prepare('SELECT id, username, email, first_name, last_name, dark_mode, background_image, background_opacity, zip_code, is_admin, is_suspended, is_verified, verification_code, verification_expires_at, pending_email, last_login_at, notes_cipher_key, mfa_enabled, mfa_secret, mfa_backup_codes, created_at FROM users WHERE id = ?');
    return stmt.get(id);
  }

  static findByUsername(username) {
    const stmt = db.prepare('SELECT id, username, email, password_hash, first_name, last_name, dark_mode, background_image, background_opacity, zip_code, is_admin, is_suspended, is_verified, verification_code, verification_expires_at, pending_email, last_login_at, notes_cipher_key, mfa_enabled, mfa_secret, mfa_backup_codes, created_at FROM users WHERE username = ?');
    return stmt.get(username);
  }

  static findByEmail(email) {
    const stmt = db.prepare('SELECT id, username, email, password_hash, first_name, last_name, dark_mode, background_image, background_opacity, zip_code, is_admin, is_suspended, is_verified, verification_code, verification_expires_at, pending_email, last_login_at, notes_cipher_key, mfa_enabled, mfa_secret, mfa_backup_codes, created_at FROM users WHERE email = ?');
    return stmt.get(email);
  }

  static verifyPassword(user, password) {
    if (!user || !user.password_hash) {
      return false;
    }
    return bcrypt.compareSync(password, user.password_hash);
  }

  static updatePassword(userId, newPassword) {
    const passwordHash = bcrypt.hashSync(newPassword, BCRYPT_ROUNDS);
    
    // Store current password in history before updating
    const currentUser = this.findByIdWithPassword(userId);
    if (currentUser && currentUser.password_hash) {
      this.addPasswordToHistory(userId, currentUser.password_hash);
    }
    
    // Update password
    const stmt = db.prepare('UPDATE users SET password_hash = ? WHERE id = ?');
    stmt.run(passwordHash, userId);
    
    // Clean up old password history (keep only last 5 passwords)
    this.cleanupPasswordHistory(userId, 5);
    
    return this.findById(userId);
  }

  /**
   * Add password to history
   * @param {number} userId - User ID
   * @param {string} passwordHash - Hashed password to store
   */
  static addPasswordToHistory(userId, passwordHash) {
    const stmt = db.prepare('INSERT INTO password_history (user_id, password_hash) VALUES (?, ?)');
    stmt.run(userId, passwordHash);
  }

  /**
   * Check if password was used recently (last 5 passwords)
   * @param {number} userId - User ID
   * @param {string} password - Plain text password to check
   * @param {number} historyCount - Number of recent passwords to check (default: 5)
   * @returns {boolean} - True if password was found in history
   */
  static checkPasswordHistory(userId, password, historyCount = 5) {
    const stmt = db.prepare(`
      SELECT password_hash 
      FROM password_history 
      WHERE user_id = ? 
      ORDER BY created_at DESC 
      LIMIT ?
    `);
    const history = stmt.all(userId, historyCount);
    
    // Check if password matches any in history
    for (const entry of history) {
      if (bcrypt.compareSync(password, entry.password_hash)) {
        return true;
      }
    }
    
    return false;
  }

  /**
   * Clean up password history, keeping only the most recent N passwords
   * @param {number} userId - User ID
   * @param {number} keepCount - Number of passwords to keep (default: 5)
   */
  static cleanupPasswordHistory(userId, keepCount = 5) {
    // Get IDs of passwords to keep
    const keepStmt = db.prepare(`
      SELECT id 
      FROM password_history 
      WHERE user_id = ? 
      ORDER BY created_at DESC 
      LIMIT ?
    `);
    const keepIds = keepStmt.all(userId, keepCount).map(row => row.id);
    
    if (keepIds.length > 0) {
      // Delete all passwords except the ones to keep
      const placeholders = keepIds.map(() => '?').join(',');
      const deleteStmt = db.prepare(`
        DELETE FROM password_history 
        WHERE user_id = ? 
        AND id NOT IN (${placeholders})
      `);
      deleteStmt.run(userId, ...keepIds);
    } else {
      // If no passwords to keep, delete all for this user
      const deleteStmt = db.prepare('DELETE FROM password_history WHERE user_id = ?');
      deleteStmt.run(userId);
    }
  }

  /**
   * Find user by ID including password_hash (for password operations)
   * @param {number} id - User ID
   * @returns {Object|null} - User object with password_hash
   */
  static findByIdWithPassword(id) {
    const stmt = db.prepare('SELECT id, username, email, password_hash, first_name, last_name, dark_mode, background_image, background_opacity, zip_code, is_admin, is_suspended, is_verified, verification_code, verification_expires_at, pending_email, last_login_at, notes_cipher_key, mfa_enabled, mfa_secret, mfa_backup_codes, created_at FROM users WHERE id = ?');
    return stmt.get(id);
  }

  static update(userId, updates) {
    const allowedFields = ['username', 'email', 'first_name', 'last_name', 'dark_mode', 'background_image', 'background_opacity', 'zip_code', 'is_admin', 'is_suspended'];
    const fields = [];
    const values = [];

    Object.keys(updates).forEach(key => {
      if (allowedFields.includes(key)) {
        fields.push(`${key} = ?`);
        // Convert boolean is_admin and is_suspended to integer
        if (key === 'is_admin' || key === 'is_suspended') {
          values.push(updates[key] ? 1 : 0);
        } else {
          values.push(updates[key]);
        }
      }
    });

    if (fields.length === 0) {
      return this.findById(userId);
    }

    values.push(userId);
    const stmt = db.prepare(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`);
    stmt.run(...values);
    return this.findById(userId);
  }

  static getAll() {
    const stmt = db.prepare('SELECT id, username, email, first_name, last_name, dark_mode, background_image, background_opacity, zip_code, is_admin, is_suspended, is_verified, last_login_at, created_at FROM users ORDER BY created_at DESC');
    return stmt.all();
  }

  static updateLastLogin(userId) {
    const stmt = db.prepare('UPDATE users SET last_login_at = CURRENT_TIMESTAMP WHERE id = ?');
    stmt.run(userId);
  }

  static verifyEmail(userId, code) {
    const user = this.findById(userId);
    if (!user) {
      return { success: false, message: 'User not found' };
    }
    
    // Check if this is an email change verification (has pending_email)
    const isEmailChange = user.pending_email && user.pending_email !== '';
    
    if (!isEmailChange && (user.is_verified === 1 || user.is_verified === true)) {
      return { success: false, message: 'Email already verified' };
    }
    
    if (!user.verification_code || user.verification_code !== code) {
      return { success: false, message: 'Invalid verification code' };
    }
    
    const expiresAt = new Date(user.verification_expires_at);
    if (expiresAt < new Date()) {
      return { success: false, message: 'Verification code has expired' };
    }
    
    // If this is an email change, update the email address
    if (isEmailChange) {
      const stmt = db.prepare(`
        UPDATE users 
        SET email = ?,
            pending_email = NULL,
            is_verified = 1, 
            verification_code = NULL, 
            verification_expires_at = NULL 
        WHERE id = ?
      `);
      stmt.run(user.pending_email, userId);
      return { success: true, message: 'Email address updated and verified successfully' };
    } else {
      // Regular email verification
      const stmt = db.prepare('UPDATE users SET is_verified = 1, verification_code = NULL, verification_expires_at = NULL WHERE id = ?');
      stmt.run(userId);
      return { success: true, message: 'Email verified successfully' };
    }
  }

  static deleteExpiredUnverifiedAccounts() {
    const stmt = db.prepare(`
      DELETE FROM users 
      WHERE is_verified = 0 
      AND verification_expires_at IS NOT NULL 
      AND datetime(verification_expires_at) < datetime('now')
    `);
    const result = stmt.run();
    return result.changes;
  }

  /**
   * Delete a user by ID
   * @param {number} userId - User ID to delete
   * @returns {boolean} - True if user was deleted, false if not found
   */
  static delete(userId) {
    const user = this.findById(userId);
    if (!user) {
      return false;
    }

    // Delete user's background image if it exists and is not the default
    if (user.background_image && user.background_image !== '/uploads/images/bg_5_1763072481257_lynx.jpg') {
      try {
        const __filename = fileURLToPath(import.meta.url);
        const __dirname = dirname(__filename);
        const uploadsDir = join(__dirname, '../../uploads/images');
        const imagePath = join(uploadsDir, path.basename(user.background_image));
        if (fs.existsSync(imagePath)) {
          fs.unlinkSync(imagePath);
        }
      } catch (err) {
        console.error('Error deleting background image:', err);
        // Continue with account deletion even if image deletion fails
      }
    }

    // Delete user account (cascade deletes will handle related data)
    const stmt = db.prepare('DELETE FROM users WHERE id = ?');
    stmt.run(userId);
    return true;
  }

  static resendVerificationCode(userId) {
    const user = this.findById(userId);
    if (!user) {
      return { success: false, message: 'User not found' };
    }
    
    if (user.is_verified === 1 || user.is_verified === true) {
      return { success: false, message: 'Email already verified' };
    }
    
    const verificationCode = this.generateVerificationCode();
    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + 10);
    
    const stmt = db.prepare('UPDATE users SET verification_code = ?, verification_expires_at = ? WHERE id = ?');
    stmt.run(verificationCode, expiresAt.toISOString(), userId);
    
    return { success: true, code: verificationCode, expiresAt: expiresAt.toISOString() };
  }

  static validatePasswordStrength(password) {
    const errors = [];
    
    if (password.length < 12) {
      errors.push('Password must be at least 12 characters long');
    }
    if (!/[A-Z]/.test(password)) {
      errors.push('Password must contain at least one uppercase letter');
    }
    if (!/[a-z]/.test(password)) {
      errors.push('Password must contain at least one lowercase letter');
    }
    if (!/[0-9]/.test(password)) {
      errors.push('Password must contain at least one number');
    }
    if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
      errors.push('Password must contain at least one special character');
    }
    
    return {
      isValid: errors.length === 0,
      errors
    };
  }

  static suspend(userId) {
    return this.update(userId, { is_suspended: true });
  }

  static unsuspend(userId) {
    return this.update(userId, { is_suspended: false });
  }

  // Unsuspend request methods
  static createUnsuspendRequest(userId) {
    // Check if there's already a pending request
    const existing = db.prepare('SELECT id FROM unsuspend_requests WHERE user_id = ? AND status = ?').get(userId, 'pending');
    if (existing) {
      return existing; // Return existing request
    }
    
    const stmt = db.prepare('INSERT INTO unsuspend_requests (user_id, status) VALUES (?, ?)');
    const result = stmt.run(userId, 'pending');
    return { id: result.lastInsertRowid, user_id: userId, status: 'pending', requested_at: new Date().toISOString() };
  }

  static getPendingUnsuspendRequests() {
    const stmt = db.prepare(`
      SELECT ur.id, ur.user_id, ur.requested_at, ur.status, u.username, u.email
      FROM unsuspend_requests ur
      JOIN users u ON ur.user_id = u.id
      WHERE ur.status = 'pending'
      ORDER BY ur.requested_at DESC
    `);
    return stmt.all();
  }

  static approveUnsuspendRequest(requestId) {
    const request = db.prepare('SELECT user_id FROM unsuspend_requests WHERE id = ?').get(requestId);
    if (!request) {
      return null;
    }
    
    // Update request status
    db.prepare('UPDATE unsuspend_requests SET status = ? WHERE id = ?').run('approved', requestId);
    
    // Unsuspend the user and return user object
    const user = this.unsuspend(request.user_id);
    return user;
  }

  static rejectUnsuspendRequest(requestId) {
    const stmt = db.prepare('UPDATE unsuspend_requests SET status = ? WHERE id = ?');
    stmt.run('rejected', requestId);
    return true;
  }

  // Notes cipher key methods
  static setNotesCipherKey(userId, cipherKey) {
    if (!cipherKey || typeof cipherKey !== 'string') {
      throw new Error('Cipher key must be a non-empty string');
    }
    
    // Encrypt the cipher key using system encryption before storing
    const encryptedKey = encrypt(cipherKey);
    if (!encryptedKey) {
      throw new Error('Failed to encrypt cipher key');
    }
    
    const stmt = db.prepare('UPDATE users SET notes_cipher_key = ? WHERE id = ?');
    stmt.run(encryptedKey, userId);
    return this.findById(userId);
  }

  static getNotesCipherKey(userId) {
    const user = this.findById(userId);
    if (!user || !user.notes_cipher_key) {
      return null;
    }
    // Decrypt the stored cipher key
    const decrypted = decrypt(user.notes_cipher_key);
    if (!decrypted) {
      throw new Error('Failed to decrypt cipher key');
    }
    return decrypted;
  }

  // MFA Methods
  static getMFAStatus(userId) {
    const user = this.findById(userId);
    if (!user) {
      return null;
    }
    return {
      enabled: user.mfa_enabled === 1 || user.mfa_enabled === true,
      hasSecret: !!user.mfa_secret
    };
  }

  static generateMFASecret(userId, username) {
    const secret = speakeasy.generateSecret({
      name: `Dashy (${username})`,
      issuer: 'Dashy'
    });
    
    // Store the secret temporarily (encrypted) - will be enabled after verification
    const encryptedSecret = encrypt(secret.base32);
    const stmt = db.prepare('UPDATE users SET mfa_secret = ? WHERE id = ?');
    stmt.run(encryptedSecret, userId);
    
    return {
      secret: secret.base32,
      qrCodeUrl: secret.otpauth_url
    };
  }

  static verifyMFASetup(userId, code) {
    const user = this.findById(userId);
    if (!user || !user.mfa_secret) {
      return { valid: false, message: 'MFA secret not found' };
    }
    
    const decryptedSecret = decrypt(user.mfa_secret);
    if (!decryptedSecret) {
      return { valid: false, message: 'Failed to decrypt MFA secret' };
    }
    
    const verified = speakeasy.totp.verify({
      secret: decryptedSecret,
      encoding: 'base32',
      token: code,
      window: 2 // Allow 2 time steps (60 seconds) of tolerance
    });
    
    return {
      valid: verified,
      message: verified ? 'MFA code verified' : 'Invalid MFA code'
    };
  }

  static enableMFA(userId, secret) {
    // Generate backup codes
    const backupCodes = this.generateBackupCodes(userId);
    
    // Encrypt and store the secret
    const encryptedSecret = encrypt(secret);
    const stmt = db.prepare('UPDATE users SET mfa_enabled = 1, mfa_secret = ? WHERE id = ?');
    stmt.run(encryptedSecret, userId);
    
    return backupCodes;
  }

  static disableMFA(userId) {
    const stmt = db.prepare('UPDATE users SET mfa_enabled = 0, mfa_secret = NULL, mfa_backup_codes = NULL WHERE id = ?');
    stmt.run(userId);
    return true;
  }

  static verifyMFACode(userId, code) {
    const user = this.findById(userId);
    if (!user || !user.mfa_enabled || user.mfa_enabled === 0) {
      return { valid: false, message: 'MFA is not enabled' };
    }
    
    if (!user.mfa_secret) {
      return { valid: false, message: 'MFA secret not found' };
    }
    
    const decryptedSecret = decrypt(user.mfa_secret);
    if (!decryptedSecret) {
      return { valid: false, message: 'Failed to decrypt MFA secret' };
    }
    
    const verified = speakeasy.totp.verify({
      secret: decryptedSecret,
      encoding: 'base32',
      token: code,
      window: 2 // Allow 2 time steps (60 seconds) of tolerance
    });
    
    return {
      valid: verified,
      message: verified ? 'MFA code verified' : 'Invalid MFA code'
    };
  }

  static generateBackupCodes(userId) {
    const codes = [];
    for (let i = 0; i < 10; i++) {
      // Generate 6-digit backup codes
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      codes.push(code);
    }
    
    // Hash each backup code using bcrypt
    const hashedCodes = codes.map(code => bcrypt.hashSync(code, 10));
    
    // Store hashed codes as JSON array
    const stmt = db.prepare('UPDATE users SET mfa_backup_codes = ? WHERE id = ?');
    stmt.run(JSON.stringify(hashedCodes), userId);
    
    // Return plain codes (only shown once)
    return codes;
  }

  static verifyBackupCode(userId, code) {
    const user = this.findById(userId);
    if (!user || !user.mfa_enabled || user.mfa_enabled === 0) {
      return { valid: false, message: 'MFA is not enabled' };
    }
    
    if (!user.mfa_backup_codes) {
      return { valid: false, message: 'No backup codes found' };
    }
    
    try {
      const hashedCodes = JSON.parse(user.mfa_backup_codes);
      
      // Find and remove the matching code
      let foundIndex = -1;
      for (let i = 0; i < hashedCodes.length; i++) {
        if (bcrypt.compareSync(code, hashedCodes[i])) {
          foundIndex = i;
          break;
        }
      }
      
      if (foundIndex === -1) {
        return { valid: false, message: 'Invalid backup code' };
      }
      
      // Remove the used code
      hashedCodes.splice(foundIndex, 1);
      
      // Update database with remaining codes
      const stmt = db.prepare('UPDATE users SET mfa_backup_codes = ? WHERE id = ?');
      stmt.run(JSON.stringify(hashedCodes), userId);
      
      return { valid: true, message: 'Backup code verified and consumed' };
    } catch (error) {
      console.error('Error verifying backup code:', error);
      return { valid: false, message: 'Error verifying backup code' };
    }
  }

  static getBackupCodes(userId) {
    const user = this.findById(userId);
    if (!user || !user.mfa_backup_codes) {
      return null;
    }
    
    try {
      const hashedCodes = JSON.parse(user.mfa_backup_codes);
      return {
        count: hashedCodes.length,
        hasCodes: hashedCodes.length > 0
      };
    } catch (error) {
      return null;
    }
  }
}

export default User;

