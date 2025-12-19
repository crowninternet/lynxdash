import express from 'express';
import { body, validationResult } from 'express-validator';
import User from '../models/User.js';
import { authenticateToken, requireAdmin } from '../middleware/auth.js';
import emailService from '../services/email.js';

const router = express.Router();

// All routes require authentication and admin access
router.use(authenticateToken);
router.use(requireAdmin);

// GET /api/admin/users - List all users
router.get('/users', async (req, res) => {
  try {
    const users = User.getAll();
    // Remove password_hash from response
    const sanitizedUsers = users.map(user => ({
      id: user.id,
      username: user.username,
      email: user.email,
      dark_mode: user.dark_mode || 0,
      background_image: user.background_image || null,
      background_opacity: user.background_opacity || 10,
      zip_code: user.zip_code || '85142',
      is_admin: user.is_admin || 0,
      is_suspended: user.is_suspended || 0,
      last_login_at: user.last_login_at || null,
      created_at: user.created_at
    }));
    res.json(sanitizedUsers);
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ message: 'Error fetching users' });
  }
});

// GET /api/admin/users/:id - Get single user details
router.get('/users/:id', async (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    const user = User.findById(userId);
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Remove password_hash from response
    res.json({
      id: user.id,
      username: user.username,
      email: user.email,
      dark_mode: user.dark_mode || 0,
      background_image: user.background_image || null,
      background_opacity: user.background_opacity || 10,
      zip_code: user.zip_code || '85142',
      is_admin: user.is_admin || 0,
      is_suspended: user.is_suspended || 0,
      last_login_at: user.last_login_at || null,
      created_at: user.created_at
    });
  } catch (error) {
    console.error('Error fetching user:', error);
    res.status(500).json({ message: 'Error fetching user' });
  }
});

// POST /api/admin/users - Create new user
router.post('/users', [
  body('username')
    .trim()
    .isLength({ min: 3, max: 30 })
    .withMessage('Username must be between 3 and 30 characters')
    .matches(/^[a-zA-Z0-9_]+$/)
    .withMessage('Username can only contain letters, numbers, and underscores'),
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Must be a valid email'),
  body('password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters'),
  body('is_admin')
    .optional()
    .isBoolean()
    .withMessage('is_admin must be a boolean'),
  
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { username, email, password, is_admin } = req.body;

    try {
      // Validate password strength
      const passwordValidation = User.validatePasswordStrength(password);
      if (!passwordValidation.isValid) {
        return res.status(400).json({ 
          message: 'Password does not meet requirements',
          errors: passwordValidation.errors
        });
      }

      // Check if user exists
      if (User.findByUsername(username)) {
        return res.status(400).json({ message: 'Username already exists' });
      }

      if (User.findByEmail(email)) {
        return res.status(400).json({ message: 'Email already exists' });
      }

      // Create user - admins created by admin are automatically verified
      const user = User.create(username, email, password, is_admin || false, true); // isVerified = true for admin-created users
      
      res.status(201).json({
        message: 'User created successfully',
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          dark_mode: user.dark_mode || 0,
          background_image: user.background_image || null,
          background_opacity: user.background_opacity || 10,
          zip_code: user.zip_code || '85142',
          is_admin: user.is_admin || 0,
          created_at: user.created_at
        }
      });
    } catch (error) {
      console.error('Error creating user:', error);
      res.status(500).json({ message: 'Error creating user' });
    }
  }
]);

// PUT /api/admin/users/:id - Update user
router.put('/users/:id', [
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
  body('is_admin')
    .optional()
    .isBoolean()
    .withMessage('is_admin must be a boolean'),
  body('background_opacity')
    .optional()
    .isInt({ min: 10, max: 100 })
    .withMessage('Background opacity must be between 10 and 100'),
  body('zip_code')
    .optional()
    .trim()
    .matches(/^[0-9]{5}$/)
    .withMessage('Zip code must be 5 digits'),
  
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const userId = parseInt(req.params.id);
      const currentUser = User.findById(userId);
      
      if (!currentUser) {
        return res.status(404).json({ message: 'User not found' });
      }

      // Prevent admin from deleting themselves
      if (userId === req.user.id && req.body.is_admin === false) {
        return res.status(400).json({ message: 'Cannot remove admin status from yourself' });
      }

      const updates = {};
      if (req.body.username !== undefined) updates.username = req.body.username;
      if (req.body.email !== undefined) updates.email = req.body.email;
      if (req.body.dark_mode !== undefined) updates.dark_mode = req.body.dark_mode ? 1 : 0;
      if (req.body.is_admin !== undefined) updates.is_admin = req.body.is_admin;
      if (req.body.background_opacity !== undefined) updates.background_opacity = req.body.background_opacity;
      if (req.body.zip_code !== undefined) updates.zip_code = req.body.zip_code;

      // Check if username already exists (if changing username)
      if (updates.username && updates.username !== currentUser.username) {
        const existingUser = User.findByUsername(updates.username);
        if (existingUser && existingUser.id !== userId) {
          return res.status(400).json({ message: 'Username already exists' });
        }
      }

      // Check if email already exists (if changing email)
      if (updates.email && updates.email !== currentUser.email) {
        const existingUser = User.findByEmail(updates.email);
        if (existingUser && existingUser.id !== userId) {
          return res.status(400).json({ message: 'Email already exists' });
        }
      }

      const updatedUser = User.update(userId, updates);
      
      res.json({
        message: 'User updated successfully',
        user: {
          id: updatedUser.id,
          username: updatedUser.username,
          email: updatedUser.email,
          dark_mode: updatedUser.dark_mode || 0,
          background_image: updatedUser.background_image || null,
          background_opacity: updatedUser.background_opacity || 10,
          zip_code: updatedUser.zip_code || '85142',
          is_admin: updatedUser.is_admin || 0,
          created_at: updatedUser.created_at
        }
      });
    } catch (error) {
      console.error('Error updating user:', error);
      res.status(500).json({ message: 'Error updating user' });
    }
  }
]);

// DELETE /api/admin/users/:id - Delete user
router.delete('/users/:id', async (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    
    if (isNaN(userId)) {
      return res.status(400).json({ message: 'Invalid user ID' });
    }
    
    // Prevent admin from deleting themselves
    if (userId === req.user.id) {
      return res.status(400).json({ message: 'Cannot delete yourself' });
    }

    const user = User.findById(userId);
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    User.delete(userId);
    
    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Error deleting user:', error);
    console.error('Error stack:', error.stack);
    res.status(500).json({ 
      message: 'Error deleting user',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// SendGrid Configuration Routes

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

// Configure SendGrid API key and sender email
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

// Send test email to verify SendGrid configuration
router.post('/test-sendgrid', [
  body('email').isEmail().normalizeEmail().withMessage('Valid email address is required'),
  
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { email } = req.body;

      await emailService.sendTestEmail(email);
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
      }
      
      res.status(500).json({ message: errorMessage });
    }
  }
]);

// Admin Email Configuration Routes

// Get admin email
router.get('/admin-email', async (req, res) => {
  try {
    const adminEmail = await emailService.getAdminEmail();
    res.json({ 
      adminEmail: adminEmail || null,
      configured: !!adminEmail
    });
  } catch (error) {
    console.error('Error retrieving admin email:', error);
    res.status(500).json({ message: 'Error retrieving admin email' });
  }
});

// Set admin email
router.post('/admin-email', [
  body('email').isEmail().normalizeEmail().withMessage('Valid email address is required'),
  
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { email } = req.body;
      console.log(`[Admin Email API] Setting admin email to: ${email}`);
      const success = await emailService.setAdminEmail(email);
      
      if (success) {
        // Verify it was saved by retrieving it
        const verifyEmail = await emailService.getAdminEmail();
        console.log(`[Admin Email API] Admin email configured successfully. Verified: ${verifyEmail}`);
        res.json({ 
          message: 'Admin email configured successfully.',
          adminEmail: verifyEmail || email
        });
      } else {
        console.error('[Admin Email API] Failed to configure admin email');
        res.status(500).json({ message: 'Error configuring admin email. Please check server logs.' });
      }
    } catch (error) {
      console.error('[Admin Email API] Error configuring admin email:', error);
      console.error('[Admin Email API] Error stack:', error.stack);
      res.status(500).json({ 
        message: 'Error configuring admin email',
        error: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  }
]);

// Suspend user
router.post('/users/:id/suspend', async (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    
    // Prevent admin from suspending themselves
    if (userId === req.user.id) {
      return res.status(400).json({ message: 'Cannot suspend yourself' });
    }

    const user = User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    User.suspend(userId);
    res.json({ message: 'User suspended successfully' });
  } catch (error) {
    console.error('Error suspending user:', error);
    res.status(500).json({ message: 'Error suspending user' });
  }
});

// Unsuspend user
router.post('/users/:id/unsuspend', async (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    const user = User.findById(userId);
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    User.unsuspend(userId);
    
    // Send email notification
    try {
      await emailService.sendUnsuspendNotification(user.email, user.username);
    } catch (emailError) {
      console.error('Error sending unsuspend notification email:', emailError);
      // Don't fail the request if email fails
    }

    res.json({ message: 'User unsuspended successfully. Notification email sent.' });
  } catch (error) {
    console.error('Error unsuspending user:', error);
    res.status(500).json({ message: 'Error unsuspending user' });
  }
});

// Get pending unsuspend requests
router.get('/unsuspend-requests', async (req, res) => {
  try {
    const requests = User.getPendingUnsuspendRequests();
    res.json(requests);
  } catch (error) {
    console.error('Error fetching unsuspend requests:', error);
    res.status(500).json({ message: 'Error fetching unsuspend requests' });
  }
});

// Approve unsuspend request
router.post('/unsuspend-requests/:id/approve', async (req, res) => {
  try {
    const requestId = parseInt(req.params.id);
    const user = User.approveUnsuspendRequest(requestId);
    
    if (!user) {
      return res.status(404).json({ message: 'Unsuspend request not found' });
    }

    // Send email notification
    try {
      await emailService.sendUnsuspendNotification(user.email, user.username);
    } catch (emailError) {
      console.error('Error sending unsuspend notification email:', emailError);
      // Don't fail the request if email fails
    }

    res.json({ message: 'Unsuspend request approved. User has been unsuspended and notified.' });
  } catch (error) {
    console.error('Error approving unsuspend request:', error);
    res.status(500).json({ message: 'Error approving unsuspend request' });
  }
});

// Reject unsuspend request
router.post('/unsuspend-requests/:id/reject', async (req, res) => {
  try {
    const requestId = parseInt(req.params.id);
    User.rejectUnsuspendRequest(requestId);
    res.json({ message: 'Unsuspend request rejected' });
  } catch (error) {
    console.error('Error rejecting unsuspend request:', error);
    res.status(500).json({ message: 'Error rejecting unsuspend request' });
  }
});

export default router;

