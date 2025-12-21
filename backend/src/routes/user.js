import express from 'express';
import { body, validationResult } from 'express-validator';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { promises as fsPromises } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import db from '../config/database.js';
import User from '../models/User.js';
import Note from '../models/Note.js';
import Bookmark from '../models/Bookmark.js';
import Category from '../models/Category.js';
import NoteCategory from '../models/NoteCategory.js';
import SharedNote from '../models/SharedNote.js';
import { decryptNote, decrypt } from '../utils/encryption.js';
import { authenticateToken } from '../middleware/auth.js';
import emailService from '../services/email.js';
import { scanFile } from '../utils/fileSecurity.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

// Default background image - never delete this file
const DEFAULT_BACKGROUND_IMAGE = '/uploads/images/bg_5_1766357566580_lynx_bkgrnd.jpg';

// Configure multer for file uploads
const uploadsDir = join(__dirname, '../../uploads/images');
// Ensure uploads directory exists
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    // Generate unique filename: userId_timestamp_originalname
    const userId = req.user.id;
    const timestamp = Date.now();
    const ext = path.extname(file.originalname);
    const name = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9]/g, '_');
    cb(null, `bg_${userId}_${timestamp}_${name}${ext}`);
  }
});

const fileFilter = (req, file, cb) => {
  // Accept only image files
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new Error('Only image files are allowed'), false);
  }
};

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 20 * 1024 * 1024 // 20MB limit
  },
  fileFilter: fileFilter
});

import { calculateStorageUsage, checkStorageAvailable } from '../utils/storage.js';

// Error handling middleware for multer errors
const handleMulterError = (err, req, res, next) => {
  if (err) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        message: 'Image size rejected: File exceeds 20MB limit. Maximum allowed size is 20MB.',
        reason: 'file_size_exceeded',
        maxSize: '20MB'
      });
    }
    if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      return res.status(400).json({
        message: 'Image upload rejected: Unexpected file field. Please use the "background_image" field name.',
        reason: 'invalid_field_name'
      });
    }
    // Handle fileFilter errors (file type rejection)
    if (err.message && err.message.includes('Only image files')) {
      return res.status(400).json({
        message: 'Image type rejected: Only image files are allowed (JPEG, PNG, GIF, WebP, etc.)',
        reason: 'file_type_rejected'
      });
    }
    // Handle other multer errors
    return res.status(400).json({
      message: err.message || 'Image upload failed',
      reason: 'upload_error'
    });
  }
  next();
};

// Upload background image
router.post('/upload-background-image', upload.single('background_image'), handleMulterError, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No image file provided' });
    }

    // Check storage limit before upload
    const user = await User.findById(req.user.id);
    if (!user) {
      await fsPromises.unlink(req.file.path).catch(() => {});
      return res.status(404).json({ message: 'User not found' });
    }
    
    // Calculate storage after upload (subtract old image if exists, add new)
    const storageInfo = await calculateStorageUsage(req.user.id);
    let storageAfterUpload = storageInfo.totalUsed;
    if (user.background_image) {
      const oldImagePath = join(uploadsDir, path.basename(user.background_image));
      if (fs.existsSync(oldImagePath)) {
        try {
          const oldStats = await fsPromises.stat(oldImagePath);
          storageAfterUpload -= oldStats.size;
        } catch (err) {
          // Ignore error
        }
      }
    }
    storageAfterUpload += req.file.size;
    
    if (storageAfterUpload > storageInfo.maxStorage) {
      await fsPromises.unlink(req.file.path).catch(() => {});
      return res.status(413).json({ 
        message: 'Storage limit exceeded. Please free up space by removing files, notes, or bookmarks before uploading.',
        storageUsed: storageInfo.totalUsed,
        storageLimit: storageInfo.maxStorage
      });
    }

    // Read file buffer for scanning
    const fileBuffer = await fsPromises.readFile(req.file.path);

    // Security scan
    const scanResult = await scanFile(
      fileBuffer,
      req.file.originalname,
      req.file.mimetype,
      {
        enableVirusScan: process.env.ENABLE_VIRUS_SCAN === 'true',
        strictMode: true,
      }
    );

    if (!scanResult.safe) {
      // Delete uploaded file if scan fails
      await fsPromises.unlink(req.file.path).catch(() => {});
      console.error('[ImageUpload] Security scan failed:', {
        filename: req.file.originalname,
        issues: scanResult.issues,
      });
      
      // Create detailed error message
      let errorMessage = 'Image upload rejected: ';
      if (scanResult.issues.length > 0) {
        errorMessage += scanResult.issues.join('; ');
      } else {
        errorMessage += 'Security validation failed';
      }
      
      return res.status(400).json({
        message: errorMessage,
        issues: scanResult.issues,
        filename: req.file.originalname,
        reason: 'security_scan_failed'
      });
    }

    if (scanResult.warnings.length > 0) {
      console.warn('[ImageUpload] Security warnings:', {
        filename: req.file.originalname,
        warnings: scanResult.warnings,
      });
    }


    // Delete old background image if it exists (but never delete the default background image)
    if (user.background_image && user.background_image !== DEFAULT_BACKGROUND_IMAGE) {
      const oldImagePath = join(uploadsDir, path.basename(user.background_image));
      if (fs.existsSync(oldImagePath)) {
        try {
          await fsPromises.unlink(oldImagePath);
        } catch (err) {
          console.error('Error deleting old image:', err);
        }
      }
    }

    // Store the relative path to the image (will be served from /uploads/images/)
    const imagePath = `/uploads/images/${req.file.filename}`;
    
    // Update user's background_image
    const updatedUser = await User.update(req.user.id, { background_image: imagePath });
    
    res.json({
      id: updatedUser.id,
      username: updatedUser.username,
      email: updatedUser.email,
      first_name: updatedUser.first_name || null,
      last_name: updatedUser.last_name || null,
      dark_mode: updatedUser.dark_mode || 0,
      background_image: updatedUser.background_image || null,
      background_opacity: updatedUser.background_opacity || 10,
      zip_code: updatedUser.zip_code || null,
      created_at: updatedUser.created_at
    });
  } catch (error) {
    console.error('Error uploading background image:', error);
    // Delete uploaded file on error
    if (req.file && fs.existsSync(req.file.path)) {
      await fsPromises.unlink(req.file.path).catch(() => {});
    }
    res.status(500).json({ message: 'Error uploading background image' });
  }
});

// Get current user profile
router.get('/profile', async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json({
      id: user.id,
      username: user.username,
      email: user.email,
      first_name: user.first_name || null,
      last_name: user.last_name || null,
      dark_mode: user.dark_mode || 0,
      background_image: user.background_image || null,
      background_opacity: user.background_opacity || 10,
      zip_code: user.zip_code || null,
      is_admin: user.is_admin || 0,
      created_at: user.created_at
    });
  } catch (error) {
    console.error('Error fetching profile:', error);
    res.status(500).json({ message: 'Error fetching profile' });
  }
});

// Update user profile
router.put('/profile', [
  // Username cannot be changed - removed validation
  body('email')
    .optional()
    .isEmail()
    .normalizeEmail()
    .withMessage('Must be a valid email'),
  body('first_name')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('First name must be 100 characters or less'),
  body('last_name')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Last name must be 100 characters or less'),
  body('dark_mode')
    .optional()
    .isBoolean()
    .withMessage('Dark mode must be a boolean'),
  
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const user = User.findById(req.user.id);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      const updates = {};
      // Username cannot be changed - removed from updates
      
      // Handle email change - requires verification
      if (req.body.email !== undefined && req.body.email !== user.email) {
        const newEmail = req.body.email;
        
        // Check if email already exists
        const existingUser = User.findByEmail(newEmail);
        if (existingUser && existingUser.id !== req.user.id) {
          return res.status(400).json({ message: 'Email already exists' });
        }
        
        // Generate verification code for email change
        const verificationCode = User.generateVerificationCode();
        const expiresAt = new Date();
        expiresAt.setMinutes(expiresAt.getMinutes() + 10);
        
        // Store pending email and verification code
        const stmt = db.prepare(`
          UPDATE users 
          SET pending_email = ?,
              verification_code = ?, 
              verification_expires_at = ?,
              is_verified = 0
          WHERE id = ?
        `);
        stmt.run(newEmail, verificationCode, expiresAt.toISOString(), req.user.id);
        
        // Send verification email to new address
        try {
          await emailService.sendVerificationEmail(newEmail, user.username, verificationCode);
          
          return res.status(200).json({ 
            message: 'Email change requested. Please check your new email for verification code.',
            requiresVerification: true,
            email: newEmail
          });
        } catch (emailError) {
          console.error('Error sending verification email:', emailError);
          // Revert the pending email change
          db.prepare('UPDATE users SET pending_email = NULL, verification_code = NULL, verification_expires_at = NULL, is_verified = ? WHERE id = ?').run(user.is_verified ? 1 : 0, req.user.id);
          return res.status(500).json({ 
            message: 'Error sending verification email. Please try again later.' 
          });
        }
      }
      
      // If email is the same or not provided, proceed with other updates
      if (req.body.first_name !== undefined) updates.first_name = req.body.first_name || null;
      if (req.body.last_name !== undefined) updates.last_name = req.body.last_name || null;
      if (req.body.dark_mode !== undefined) updates.dark_mode = req.body.dark_mode ? 1 : 0;
      if (req.body.background_opacity !== undefined) updates.background_opacity = req.body.background_opacity;
      if (req.body.zip_code !== undefined) {
        // Convert empty string to null, otherwise use the provided value
        updates.zip_code = req.body.zip_code === '' || req.body.zip_code === null ? null : req.body.zip_code;
      }
      
      // Handle background_image removal (set to null)
      // Never delete the default background image file - users can remove it from their profile but the file stays on server
      if (req.body.remove_background_image === true) {
        if (user.background_image && user.background_image !== DEFAULT_BACKGROUND_IMAGE) {
          // Only delete user-uploaded images, not the default
          const oldImagePath = join(uploadsDir, path.basename(user.background_image));
          if (fs.existsSync(oldImagePath)) {
            try {
              fs.unlinkSync(oldImagePath);
              console.log(`[User] Deleted user-uploaded background image: ${user.background_image}`);
            } catch (err) {
              console.error('Error deleting old image:', err);
            }
          }
        } else if (user.background_image === DEFAULT_BACKGROUND_IMAGE) {
          console.log(`[User] User removed default background image from profile, but file is preserved: ${DEFAULT_BACKGROUND_IMAGE}`);
        }
        updates.background_image = null;
      }

      const updatedUser = User.update(req.user.id, updates);
      res.json({
        id: updatedUser.id,
        username: updatedUser.username,
        email: updatedUser.email,
        first_name: updatedUser.first_name || null,
        last_name: updatedUser.last_name || null,
        dark_mode: updatedUser.dark_mode || 0,
        background_image: updatedUser.background_image || null,
        background_opacity: updatedUser.background_opacity || 10,
        zip_code: updatedUser.zip_code || null,
        is_admin: updatedUser.is_admin || 0,
        created_at: updatedUser.created_at
      });
    } catch (error) {
      console.error('Error updating profile:', error);
      res.status(500).json({ message: 'Error updating profile' });
    }
  }
]);

// Update password
router.put('/password', [
  body('currentPassword').notEmpty().withMessage('Current password is required'),
  body('newPassword').isLength({ min: 8 }).withMessage('New password must be at least 8 characters'),
  
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const user = User.findById(req.user.id);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      // Verify current password
      if (!User.verifyPassword(user, req.body.currentPassword)) {
        return res.status(401).json({ message: 'Current password is incorrect' });
      }

      // Validate new password strength
      const passwordValidation = User.validatePasswordStrength(req.body.newPassword);
      if (!passwordValidation.isValid) {
        return res.status(400).json({ 
          message: 'Password does not meet requirements',
          errors: passwordValidation.errors
        });
      }

      User.updatePassword(req.user.id, req.body.newPassword);
      res.json({ message: 'Password updated successfully' });
    } catch (error) {
      console.error('Error updating password:', error);
      res.status(500).json({ message: 'Error updating password' });
    }
  }
]);

// Set or update notes cipher key
router.put('/notes-cipher-key', [
  body('cipherKey')
    .notEmpty()
    .withMessage('Cipher key is required')
    .custom((value) => {
      if (typeof value !== 'string') {
        throw new Error('Cipher key must be a string');
      }
      const trimmed = value.trim();
      if (trimmed.length === 0) {
        throw new Error('Cipher key cannot be empty');
      }
      return true;
    }),
  body('oldCipherKey')
    .optional()
    .custom((value) => {
      if (value !== null && value !== undefined) {
        if (typeof value !== 'string') {
          throw new Error('Old cipher key must be a string');
        }
        const trimmed = value.trim();
        if (trimmed.length === 0) {
          throw new Error('Old cipher key cannot be empty');
        }
      }
      return true;
    }),
  
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation failed',
        errors: errors.array() 
      });
    }

    try {
      const user = User.findById(req.user.id);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      const newCipherKey = String(req.body.cipherKey).trim();
      const oldCipherKey = req.body.oldCipherKey ? String(req.body.oldCipherKey).trim() : null;
      
      if (!newCipherKey || newCipherKey.length === 0) {
        return res.status(400).json({ message: 'Cipher key cannot be empty' });
      }

      // Validate cipher key strength (same requirements as password)
      const cipherKeyValidation = User.validatePasswordStrength(newCipherKey);
      if (!cipherKeyValidation.isValid) {
        return res.status(400).json({ 
          message: 'Cipher key does not meet strength requirements',
          errors: cipherKeyValidation.errors
        });
      }

      // If old cipher key is provided, re-encrypt all notes
      if (oldCipherKey) {
        const oldKey = User.getNotesCipherKey(req.user.id);
        if (!oldKey) {
          return res.status(400).json({ message: 'No existing cipher key found' });
        }
        
        // Verify old key matches
        if (oldKey !== oldCipherKey) {
          return res.status(401).json({ message: 'Old cipher key is incorrect' });
        }

        // Re-encrypt all notes with new key
        const reencryptedCount = Note.reencryptAllNotes(req.user.id, oldCipherKey, newCipherKey);
        console.log(`Re-encrypted ${reencryptedCount} notes for user ${req.user.id}`);
      }

      // Set new cipher key
      User.setNotesCipherKey(req.user.id, newCipherKey);
      res.json({ message: 'Cipher key updated successfully' });
    } catch (error) {
      console.error('Error updating cipher key:', error);
      console.error('Error stack:', error.stack);
      res.status(500).json({ 
        message: 'Error updating cipher key',
        error: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  }
]);

// Get notes cipher key status (doesn't return the key itself)
router.get('/notes-cipher-key', async (req, res) => {
  try {
    const user = User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const hasKey = !!user.notes_cipher_key;
    res.json({ hasKey });
  } catch (error) {
    console.error('Error checking cipher key:', error);
    res.status(500).json({ message: 'Error checking cipher key' });
  }
});

// Export all user data
router.get('/export', async (req, res) => {
  try {
    const userId = req.user.id;
    const user = User.findById(userId);
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Fetch all user data
    const bookmarks = Bookmark.findAllByUserId(userId);
    const notes = Note.findAllByUserId(userId);
    const categories = Category.findAllByUserId(userId);
    const noteCategories = NoteCategory.findAllByUserId(userId);
    const sharedNotes = SharedNote.findAllByUserId(userId);

    // Get user's master cipher key for decrypting notes
    const masterKey = Note.getUserMasterKey(userId);
    
    // Decrypt notes if cipher key exists
    const decryptedNotes = notes.map(note => {
      const noteData = {
        id: note.id,
        category_id: note.category_id,
        title: note.title,
        description: note.description,
        icon_url: note.icon_url,
        order_index: note.order_index,
        created_at: note.created_at,
        updated_at: note.updated_at,
        content: null // Will be set if decryption succeeds
      };

      // Try to decrypt if master key exists
      if (masterKey && note.encrypted_content) {
        try {
          const decryptedContent = decryptNote(note.encrypted_content, masterKey);
          if (decryptedContent !== null) {
            noteData.content = decryptedContent;
          } else {
            noteData.content = '[Decryption failed - content unavailable]';
          }
        } catch (error) {
          console.error(`Error decrypting note ${note.id}:`, error);
          noteData.content = '[Decryption error - content unavailable]';
        }
      } else if (note.encrypted_content) {
        noteData.content = '[Encrypted - cipher key not set]';
      }

      return noteData;
    });

    // Compile export data (exclude sensitive information)
    const exportData = {
      export_date: new Date().toISOString(),
      profile: {
        username: user.username,
        email: user.email,
        first_name: user.first_name || null,
        last_name: user.last_name || null,
        created_at: user.created_at,
        last_login: user.last_login || null,
        dark_mode: user.dark_mode || 0,
        zip_code: user.zip_code || null
        // Exclude: password_hash, notes_cipher_key, is_admin, verification_code
      },
      bookmarks: bookmarks.map(b => ({
        id: b.id,
        category_id: b.category_id,
        title: b.title,
        url: b.url,
        icon_url: b.icon_url,
        description: b.description,
        order_index: b.order_index,
        created_at: b.created_at,
        updated_at: b.updated_at
      })),
      notes: decryptedNotes,
      categories: categories.map(c => ({
        id: c.id,
        name: c.name,
        color: c.color,
        icon: c.icon,
        order_index: c.order_index,
        created_at: c.created_at
      })),
      note_categories: noteCategories.map(nc => ({
        id: nc.id,
        name: nc.name,
        color: nc.color,
        icon: nc.icon,
        order_index: nc.order_index,
        created_at: nc.created_at
      })),
      shared_notes: sharedNotes.map(sn => ({
        id: sn.id,
        note_id: sn.note_id,
        recipient_email: sn.recipient_email,
        share_token: sn.share_token,
        expires_after_visits: sn.expires_after_visits,
        expires_at: sn.expires_at,
        visit_count: sn.visit_count,
        created_at: sn.created_at
      }))
    };

    // Set headers for JSON download
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="lynx-export-${Date.now()}.json"`);
    res.json(exportData);
  } catch (error) {
    console.error('Error exporting data:', error);
    res.status(500).json({ message: 'Error exporting data', error: error.message });
  }
});

// Delete user account
router.delete('/account', [
  body('confirmUsername')
    .notEmpty()
    .withMessage('Username confirmation is required'),
  
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const userId = req.user.id;
      const user = User.findById(userId);
      
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      // Verify username matches
      if (req.body.confirmUsername !== user.username) {
        return res.status(400).json({ message: 'Username confirmation does not match' });
      }

      // Delete user's background image if it exists (but never delete the default background image)
      if (user.background_image && user.background_image !== DEFAULT_BACKGROUND_IMAGE) {
        const imagePath = join(uploadsDir, path.basename(user.background_image));
        if (fs.existsSync(imagePath)) {
          try {
            fs.unlinkSync(imagePath);
            console.log(`[User] Deleted user-uploaded background image on account deletion: ${user.background_image}`);
          } catch (err) {
            console.error('Error deleting background image:', err);
            // Continue with account deletion even if image deletion fails
          }
        }
      } else if (user.background_image === DEFAULT_BACKGROUND_IMAGE) {
        console.log(`[User] User account deleted with default background image, but default file is preserved: ${DEFAULT_BACKGROUND_IMAGE}`);
      }

      // Delete user account (cascade deletes will handle related data)
      const stmt = db.prepare('DELETE FROM users WHERE id = ?');
      stmt.run(userId);

      res.json({ message: 'Account deleted successfully' });
    } catch (error) {
      console.error('Error deleting account:', error);
      res.status(500).json({ message: 'Error deleting account', error: error.message });
    }
  }
]);

// MFA Routes

// Get MFA status
router.get('/mfa/status', async (req, res) => {
  try {
    const status = User.getMFAStatus(req.user.id);
    if (!status) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json(status);
  } catch (error) {
    console.error('Error getting MFA status:', error);
    res.status(500).json({ message: 'Error getting MFA status' });
  }
});

// Setup MFA - Generate secret and QR code
router.post('/mfa/setup', async (req, res) => {
  try {
    const user = User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    if (user.mfa_enabled === 1 || user.mfa_enabled === true) {
      return res.status(400).json({ message: 'MFA is already enabled' });
    }
    
    const result = User.generateMFASecret(req.user.id, user.username);
    
    res.json({
      secret: result.secret,
      qrCodeUrl: result.qrCodeUrl
    });
  } catch (error) {
    console.error('Error setting up MFA:', error);
    res.status(500).json({ message: 'Error setting up MFA' });
  }
});

// Verify MFA setup code
router.post('/mfa/verify-setup', [
  body('code')
    .notEmpty()
    .withMessage('MFA code is required')
    .isLength({ min: 6, max: 6 })
    .withMessage('MFA code must be 6 digits'),
  
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    
    try {
      const { code } = req.body;
      const result = User.verifyMFASetup(req.user.id, code);
      
      if (!result.valid) {
        return res.status(400).json({ message: result.message });
      }
      
      res.json({ message: 'MFA setup verified successfully' });
    } catch (error) {
      console.error('Error verifying MFA setup:', error);
      res.status(500).json({ message: 'Error verifying MFA setup' });
    }
  }
]);

// Enable MFA after verification
router.post('/mfa/enable', [
  body('code')
    .notEmpty()
    .withMessage('MFA code is required')
    .isLength({ min: 6, max: 6 })
    .withMessage('MFA code must be 6 digits'),
  
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    
    try {
      const user = User.findById(req.user.id);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }
      
      if (!user.mfa_secret) {
        return res.status(400).json({ message: 'MFA secret not found. Please run setup first.' });
      }
      
      // Verify the code one more time
      const verifyResult = User.verifyMFASetup(req.user.id, req.body.code);
      if (!verifyResult.valid) {
        return res.status(400).json({ message: verifyResult.message });
      }
      
      // Decrypt secret to enable MFA
      const decryptedSecret = decrypt(user.mfa_secret);
      if (!decryptedSecret) {
        return res.status(500).json({ message: 'Failed to decrypt MFA secret' });
      }
      
      // Enable MFA and generate backup codes
      const backupCodes = User.enableMFA(req.user.id, decryptedSecret);
      
      // Also return the status
      const status = User.getBackupCodes(req.user.id);
      res.json({
        message: 'MFA enabled successfully',
        backupCodes: backupCodes,
        status: status
      });
    } catch (error) {
      console.error('Error enabling MFA:', error);
      res.status(500).json({ message: 'Error enabling MFA' });
    }
  }
]);

// Disable MFA
router.post('/mfa/disable', [
  body('password')
    .notEmpty()
    .withMessage('Password is required'),
  
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    
    try {
      // Need to get user with password_hash for verification
      const userStmt = db.prepare('SELECT id, username, email, password_hash, mfa_enabled FROM users WHERE id = ?');
      const user = userStmt.get(req.user.id);
      
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }
      
      // Verify password
      if (!User.verifyPassword(user, req.body.password)) {
        return res.status(401).json({ message: 'Invalid password' });
      }
      
      User.disableMFA(req.user.id);
      res.json({ message: 'MFA disabled successfully' });
    } catch (error) {
      console.error('Error disabling MFA:', error);
      res.status(500).json({ message: 'Error disabling MFA' });
    }
  }
]);

// Get backup codes status
router.get('/mfa/backup-codes', async (req, res) => {
  try {
    const status = User.getBackupCodes(req.user.id);
    if (!status) {
      return res.status(404).json({ message: 'User not found or MFA not enabled' });
    }
    res.json(status);
  } catch (error) {
    console.error('Error getting backup codes status:', error);
    res.status(500).json({ message: 'Error getting backup codes status' });
  }
});

// Regenerate backup codes
router.post('/mfa/regenerate-backup-codes', [
  body('password')
    .notEmpty()
    .withMessage('Password is required'),
  
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    
    try {
      // Need to get user with password_hash for verification
      const userStmt = db.prepare('SELECT id, username, email, password_hash, mfa_enabled FROM users WHERE id = ?');
      const user = userStmt.get(req.user.id);
      
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }
      
      if (user.mfa_enabled !== 1 && user.mfa_enabled !== true) {
        return res.status(400).json({ message: 'MFA is not enabled' });
      }
      
      // Verify password
      if (!User.verifyPassword(user, req.body.password)) {
        return res.status(401).json({ message: 'Invalid password' });
      }
      
      const backupCodes = User.generateBackupCodes(req.user.id);
      
      // Also return the status
      const status = User.getBackupCodes(req.user.id);
      res.json({
        message: 'Backup codes regenerated successfully',
        backupCodes: backupCodes,
        status: status
      });
    } catch (error) {
      console.error('Error regenerating backup codes:', error);
      res.status(500).json({ message: 'Error regenerating backup codes' });
    }
  }
]);

// Get storage usage for current user
router.get('/storage-usage', async (req, res) => {
  try {
    const storageInfo = await calculateStorageUsage(req.user.id);
    res.json(storageInfo);
  } catch (error) {
    console.error('Error calculating storage usage:', error);
    res.status(500).json({ message: 'Error calculating storage usage' });
  }
});

export default router;

