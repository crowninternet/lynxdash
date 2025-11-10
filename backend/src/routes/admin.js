import express from 'express';
import { body, validationResult } from 'express-validator';
import User from '../models/User.js';
import { authenticateToken, requireAdmin } from '../middleware/auth.js';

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

      // Create user
      const user = User.create(username, email, password, is_admin || false);
      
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
    res.status(500).json({ message: 'Error deleting user' });
  }
});

export default router;

