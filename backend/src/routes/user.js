import express from 'express';
import { body, validationResult } from 'express-validator';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import User from '../models/User.js';
import emailService from '../services/email.js';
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

// Configure SendGrid API key and sender email (admin function)
router.post('/configure-sendgrid', [
  body('senderEmail').isEmail().normalizeEmail().withMessage('Valid sender email address is required'),
  body('apiKey').optional().notEmpty().withMessage('SendGrid API key must not be empty if provided'),
  
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { apiKey, senderEmail } = req.body;
      
      // Check if SendGrid is already configured
      const existingConfig = await emailService.getSendGridConfig();
      
      // If API key is not provided but SendGrid is already configured, keep existing API key
      if (!apiKey && existingConfig.configured) {
        // Update only sender email, keep existing API key
        const success = await emailService.setSendGridSenderEmail(senderEmail);
        if (success) {
          const config = await emailService.getSendGridConfig();
          res.json({ 
            message: 'SendGrid sender email updated successfully.',
            config: config
          });
        } else {
          res.status(500).json({ message: 'Error updating SendGrid configuration' });
        }
      } else {
        // API key is provided or this is initial configuration
        if (!apiKey) {
          return res.status(400).json({ message: 'API key is required for initial configuration' });
        }
        
        const success = await emailService.configureSendGrid(apiKey, senderEmail);
        
        if (success) {
          // Return the configuration so frontend can display it
          const config = await emailService.getSendGridConfig();
          res.json({ 
            message: 'SendGrid configured successfully. Make sure your sender email is verified in SendGrid dashboard.',
            config: config
          });
        } else {
          res.status(500).json({ message: 'Error configuring SendGrid' });
        }
      }
    } catch (error) {
      console.error('Error configuring SendGrid:', error);
      res.status(500).json({ message: 'Error configuring SendGrid' });
    }
  }
]);

// Get SendGrid configuration
router.get('/sendgrid-config', async (req, res) => {
  try {
    const config = await emailService.getSendGridConfig();
    res.json(config);
  } catch (error) {
    console.error('Error retrieving SendGrid config:', error);
    res.status(500).json({ message: 'Error retrieving SendGrid configuration' });
  }
});

// Send test email to verify SendGrid configuration
router.post('/test-sendgrid', async (req, res) => {
  try {
    const user = User.findById(req.user.id);
    if (!user || !user.email) {
      return res.status(400).json({ message: 'User email not found' });
    }

    await emailService.sendTestEmail(user.email);
    res.json({ 
      message: 'Test email sent successfully! Please check your inbox.' 
    });
  } catch (error) {
    console.error('Error sending test email:', error);
    
    // Provide more specific error messages
    let errorMessage = 'Error sending test email';
    if (error.message.includes('not initialized')) {
      errorMessage = 'SendGrid API key not configured. Please configure SendGrid first.';
    } else if (error.message.includes('sender email not configured')) {
      errorMessage = 'SendGrid sender email not configured. Please configure SendGrid first.';
    } else if (error.response?.body?.errors) {
      // SendGrid API errors
      const sendGridErrors = error.response.body.errors;
      errorMessage = sendGridErrors.map(e => e.message || e).join(', ');
    } else if (error.message) {
      errorMessage = error.message;
    }
    
    res.status(500).json({ message: errorMessage });
  }
});

export default router;

