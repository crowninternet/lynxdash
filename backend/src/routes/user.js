import express from 'express';
import { body, validationResult } from 'express-validator';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import User from '../models/User.js';
import Note from '../models/Note.js';
import { authenticateToken } from '../middleware/auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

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

// Upload background image
router.post('/upload-background-image', upload.single('background_image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No image file provided' });
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      // Delete uploaded file if user not found
      fs.unlinkSync(req.file.path);
      return res.status(404).json({ message: 'User not found' });
    }

    // Delete old background image if it exists
    if (user.background_image) {
      const oldImagePath = join(uploadsDir, path.basename(user.background_image));
      if (fs.existsSync(oldImagePath)) {
        try {
          fs.unlinkSync(oldImagePath);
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
      dark_mode: updatedUser.dark_mode || 0,
      background_image: updatedUser.background_image || null,
      background_opacity: updatedUser.background_opacity || 10,
      zip_code: updatedUser.zip_code || '85142',
      created_at: updatedUser.created_at
    });
  } catch (error) {
    console.error('Error uploading background image:', error);
    // Delete uploaded file on error
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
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
      dark_mode: user.dark_mode || 0,
      background_image: user.background_image || null,
      background_opacity: user.background_opacity || 10,
      zip_code: user.zip_code || '85142',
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
  body('username')
    .optional()
    .trim()
    .isLength({ min: 3, max: 30 })
    .withMessage('Username must be between 3 and 30 characters')
    .matches(/^[a-zA-Z0-9_]+$/)
    .withMessage('Username can only contain letters, numbers, and underscores'),
  body('email')
    .optional()
    .isEmail()
    .normalizeEmail()
    .withMessage('Must be a valid email'),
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
      const updates = {};
      if (req.body.username !== undefined) updates.username = req.body.username;
      if (req.body.email !== undefined) updates.email = req.body.email;
      if (req.body.dark_mode !== undefined) updates.dark_mode = req.body.dark_mode ? 1 : 0;
      // Don't allow background_image to be updated via this endpoint - use upload endpoint instead
      // if (req.body.background_image !== undefined) updates.background_image = req.body.background_image || null;
      if (req.body.background_opacity !== undefined) updates.background_opacity = req.body.background_opacity;
      if (req.body.zip_code !== undefined) updates.zip_code = req.body.zip_code;
      
      // Handle background_image removal (set to null)
      if (req.body.remove_background_image === true) {
        const user = User.findById(req.user.id);
        if (user && user.background_image) {
          const oldImagePath = join(uploadsDir, path.basename(user.background_image));
          if (fs.existsSync(oldImagePath)) {
            try {
              fs.unlinkSync(oldImagePath);
            } catch (err) {
              console.error('Error deleting old image:', err);
            }
          }
        }
        updates.background_image = null;
      }

      // Check if username already exists (if changing username)
      if (updates.username) {
        const existingUser = User.findByUsername(updates.username);
        if (existingUser && existingUser.id !== req.user.id) {
          return res.status(400).json({ message: 'Username already exists' });
        }
      }

      // Check if email already exists (if changing email)
      if (updates.email) {
        const existingUser = User.findByEmail(updates.email);
        if (existingUser && existingUser.id !== req.user.id) {
          return res.status(400).json({ message: 'Email already exists' });
        }
      }

      const updatedUser = User.update(req.user.id, updates);
      res.json({
        id: updatedUser.id,
        username: updatedUser.username,
        email: updatedUser.email,
        dark_mode: updatedUser.dark_mode || 0,
        background_image: updatedUser.background_image || null,
        background_opacity: updatedUser.background_opacity || 10,
        zip_code: updatedUser.zip_code || '85142',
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

export default router;

