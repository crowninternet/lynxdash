import express from 'express';
import { body, validationResult } from 'express-validator';
import User from '../models/User.js';
import PasswordResetToken from '../models/PasswordResetToken.js';
import emailService from '../services/email.js';
import { generateToken, generateRefreshToken, verifyRefreshToken } from '../middleware/auth.js';

// Performance timing helper
const performance = globalThis.performance || require('perf_hooks').performance;

const router = express.Router();

// Register
router.post('/register', [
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
  
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { username, email, password } = req.body;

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
      const user = User.create(username, email, password);
      const accessToken = generateToken(user);
      const refreshToken = generateRefreshToken(user);

      res.status(201).json({
        message: 'User created successfully',
        accessToken,
        refreshToken,
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          dark_mode: user.dark_mode || 0
        }
      });
    } catch (error) {
      console.error('Registration error:', error);
      res.status(500).json({ message: 'Error creating user' });
    }
  }
]);

// Login
router.post('/login', [
  body('username').trim().notEmpty().withMessage('Username is required'),
  body('password').notEmpty().withMessage('Password is required'),
  
  async (req, res) => {
    const startTime = performance.now();
    console.log('[Auth] Login request received at', startTime);
    
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { username, password } = req.body;

    try {
      const findUserStart = performance.now();
      const user = User.findByUsername(username);
      console.log('[Auth] User lookup took', performance.now() - findUserStart, 'ms');
      
      if (!user) {
        return res.status(401).json({ message: 'Invalid credentials' });
      }

      const verifyStart = performance.now();
      const isValid = User.verifyPassword(user, password);
      console.log('[Auth] Password verification took', performance.now() - verifyStart, 'ms');
      
      if (!isValid) {
        return res.status(401).json({ message: 'Invalid credentials' });
      }

      const tokenStart = performance.now();
      const accessToken = generateToken(user);
      const refreshToken = generateRefreshToken(user);
      console.log('[Auth] Token generation took', performance.now() - tokenStart, 'ms');

      console.log('[Auth] Total login time:', performance.now() - startTime, 'ms');
      
      res.json({
        message: 'Login successful',
        accessToken,
        refreshToken,
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          dark_mode: user.dark_mode || 0,
          background_image: user.background_image || null,
          background_opacity: user.background_opacity || 10
        }
      });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ message: 'Error during login' });
    }
  }
]);

// Refresh token endpoint
router.post('/refresh', [
  body('refreshToken').notEmpty().withMessage('Refresh token is required'),
  
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { refreshToken } = req.body;
      const decoded = verifyRefreshToken(refreshToken);
      
      const user = User.findById(decoded.id);
      if (!user) {
        return res.status(401).json({ message: 'User not found' });
      }

      const newAccessToken = generateToken(user);
      const newRefreshToken = generateRefreshToken(user);

      res.json({
        accessToken: newAccessToken,
        refreshToken: newRefreshToken
      });
    } catch (error) {
      console.error('Refresh token error:', error.message);
      return res.status(401).json({ 
        message: 'Invalid or expired refresh token',
        code: 'REFRESH_TOKEN_INVALID'
      });
    }
  }
]);

// Request password reset
router.post('/forgot-password', [
  body('email').isEmail().normalizeEmail().withMessage('Must be a valid email'),
  
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { email } = req.body;
      const user = User.findByEmail(email);

      // Don't reveal if email exists or not (security best practice)
      if (!user) {
        return res.json({ 
          message: 'If an account with that email exists, a password reset link has been sent.' 
        });
      }

      // Create reset token
      const token = PasswordResetToken.create(user.id, 1); // 1 hour expiry

      // Generate reset URL
      const baseUrl = process.env.FRONTEND_URL || req.protocol + '://' + req.get('host');
      const resetUrl = `${baseUrl}/reset-password?token=${token}`;

      // Send email
      try {
        await emailService.sendPasswordResetEmail(user.email, token, resetUrl);
        res.json({ 
          message: 'If an account with that email exists, a password reset link has been sent.' 
        });
      } catch (emailError) {
        console.error('Error sending password reset email:', emailError);
        res.status(500).json({ 
          message: 'Error sending password reset email. Please try again later.' 
        });
      }
    } catch (error) {
      console.error('Password reset request error:', error);
      res.status(500).json({ message: 'Error processing password reset request' });
    }
  }
]);

// Verify reset token
router.get('/verify-reset-token/:token', async (req, res) => {
  try {
    const { token } = req.params;
    const tokenData = PasswordResetToken.findByToken(token);

    if (!tokenData) {
      return res.status(400).json({ 
        message: 'Invalid or expired reset token',
        valid: false
      });
    }

    res.json({ 
      message: 'Token is valid',
      valid: true,
      email: tokenData.email
    });
  } catch (error) {
    console.error('Token verification error:', error);
    res.status(500).json({ message: 'Error verifying token' });
  }
});

// Reset password
router.post('/reset-password', [
  body('token').notEmpty().withMessage('Reset token is required'),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
  
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { token, password } = req.body;

      // Verify token
      const tokenData = PasswordResetToken.findByToken(token);
      if (!tokenData) {
        return res.status(400).json({ 
          message: 'Invalid or expired reset token' 
        });
      }

      // Validate password strength
      const passwordValidation = User.validatePasswordStrength(password);
      if (!passwordValidation.isValid) {
        return res.status(400).json({ 
          message: 'Password does not meet requirements',
          errors: passwordValidation.errors
        });
      }

      // Update password
      User.updatePassword(tokenData.user_id, password);

      // Mark token as used
      PasswordResetToken.markAsUsed(token);

      // Clean up expired tokens
      PasswordResetToken.deleteExpired();

      res.json({ 
        message: 'Password reset successfully. You can now log in with your new password.' 
      });
    } catch (error) {
      console.error('Password reset error:', error);
      res.status(500).json({ message: 'Error resetting password' });
    }
  }
]);

export default router;
