import express from 'express';
import { body, validationResult } from 'express-validator';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import ChatSession from '../models/ChatSession.js';
import PasswordResetToken from '../models/PasswordResetToken.js';
import emailService from '../services/email.js';
import { generateToken, generateRefreshToken, verifyRefreshToken, JWT_SECRET, authenticateToken } from '../middleware/auth.js';
import db from '../config/database.js';
import { isUsernameBlocked } from '../utils/blockedUsernames.js';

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
    .isLength({ min: 12 })
    .withMessage('Password must be at least 12 characters'),
  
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

      // Check if username is blocked
      if (isUsernameBlocked(username)) {
        return res.status(400).json({ 
          message: 'Registration failed',
          errors: [{ field: 'username', message: 'Username is not allowed. Please choose a different username.' }]
        });
      }
      
      // Check if user exists - check both username and email
      const existingUsername = User.findByUsername(username);
      const existingEmail = User.findByEmail(email);
      
      const errors = [];
      if (existingUsername) {
        errors.push({ field: 'username', message: 'Username already exists' });
      }
      if (existingEmail) {
        errors.push({ field: 'email', message: 'Email already exists' });
      }
      
      if (errors.length > 0) {
        return res.status(400).json({ 
          message: 'Registration failed',
          errors: errors
        });
      }

      // Create unverified user with sample data
      const user = User.create(username, email, password, false, false);
      
      // Send verification email
      try {
        await emailService.sendVerificationEmail(user.email, user.username, user.verification_code);
      } catch (emailError) {
        console.error('Error sending verification email:', emailError);
        // Delete the user if email fails to send
        User.delete(user.id);
        return res.status(500).json({ 
          message: 'Error sending verification email. Please try again later.' 
        });
      }

      // Send admin notification email (non-blocking - don't fail registration if this fails)
      try {
        await emailService.sendAdminNewUserNotification(
          user.username,
          user.email,
          user.id,
          user.created_at
        );
      } catch (adminEmailError) {
        // Log error but don't fail registration
        console.error('Error sending admin notification email:', adminEmailError);
      }

      res.status(201).json({
        message: 'Account created successfully. Please check your email for verification code.',
        requiresVerification: true,
        userId: user.id,
        email: user.email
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
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { username, password } = req.body;

    try {
      const user = User.findByUsername(username);
      
      if (!user) {
        return res.status(401).json({ message: 'Invalid credentials' });
      }

      const isValid = User.verifyPassword(user, password);
      
      if (!isValid) {
        return res.status(401).json({ message: 'Invalid credentials' });
      }

      // Check if user is verified (admins are exempt from verification requirement)
      const isAdmin = user.is_admin === 1 || user.is_admin === true;
      if (!isAdmin && (user.is_verified === 0 || user.is_verified === false)) {
        // If user has no verification_code, they're a pre-existing account - auto-verify them
        if (!user.verification_code || user.verification_code === '') {
          // Auto-verify pre-existing users
          db.prepare('UPDATE users SET is_verified = 1 WHERE id = ?').run(user.id);
          // Refresh user object
          user.is_verified = 1;
        } else {
          // User needs to verify their email
          return res.status(403).json({ 
            message: 'Email not verified. Please check your email for verification code.',
            code: 'EMAIL_NOT_VERIFIED',
            user_id: user.id,
            email: user.email
          });
        }
      }

      // Check if user is suspended
      if (user.is_suspended === 1 || user.is_suspended === true) {
        return res.status(403).json({ 
          message: 'Account is suspended',
          code: 'ACCOUNT_SUSPENDED',
          user_id: user.id
        });
      }

      // Check if MFA is enabled (handle NULL/undefined cases)
      const mfaEnabled = user.mfa_enabled === 1 || user.mfa_enabled === true;
      if (mfaEnabled) {
        // Generate temporary token for MFA verification
        const mfaToken = jwt.sign(
          { id: user.id, username: user.username, mfaPending: true },
          JWT_SECRET,
          { expiresIn: '5m' }
        );
        
        return res.json({
          message: 'MFA verification required',
          requiresMFA: true,
          mfaToken: mfaToken
        });
      }

      // Update last login time
      User.updateLastLogin(user.id);

      const accessToken = generateToken(user);
      const refreshToken = generateRefreshToken(user);
      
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
          background_opacity: user.background_opacity || 10,
          zip_code: user.zip_code || null,
          is_admin: user.is_admin || 0
        }
      });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ message: 'Error during login' });
    }
  }
]);

// Logout endpoint - terminate all active chat sessions
router.post('/logout', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    
    // Terminate all active chat sessions for this user
    const terminatedCount = ChatSession.terminateAllForUser(userId);
    if (terminatedCount > 0) {
      console.log(`[Auth] Terminated ${terminatedCount} chat session(s) for user ${userId} on logout`);
    }
    
    res.json({ 
      message: 'Logout successful',
      chatSessionsTerminated: terminatedCount
    });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ message: 'Logout failed', error: error.message });
  }
});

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

      // Generate reset URL (ensure https://)
      let baseUrl = process.env.FRONTEND_URL || req.protocol + '://' + req.get('host');
      // Normalize to https://
      if (baseUrl.startsWith('http://')) {
        baseUrl = baseUrl.replace('http://', 'https://');
      } else if (!baseUrl.startsWith('https://')) {
        baseUrl = 'https://' + baseUrl.replace(/^https?:\/\//, '');
      }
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

// Handle suspended user actions
router.post('/suspended-user-action', [
  body('user_id').isInt().withMessage('User ID is required'),
  body('action').isIn(['delete', 'request_unsuspend']).withMessage('Action must be delete or request_unsuspend'),
  body('password').notEmpty().withMessage('Password is required for verification'),
  
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { user_id, action, password } = req.body;
      
      // Fetch user with password_hash for verification
      const userStmt = db.prepare('SELECT * FROM users WHERE id = ?');
      const user = userStmt.get(user_id);
      
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      // Verify password
      const isValid = User.verifyPassword(user, password);
      if (!isValid) {
        return res.status(401).json({ message: 'Invalid password' });
      }

      // Verify user is actually suspended
      if (!user.is_suspended || user.is_suspended === 0) {
        return res.status(400).json({ message: 'User is not suspended' });
      }

      if (action === 'delete') {
        // Delete the user account
        User.delete(user_id);
        res.json({ message: 'Account deleted successfully' });
      } else if (action === 'request_unsuspend') {
        // Create unsuspend request
        const request = User.createUnsuspendRequest(user_id);
        
        // Send admin notification email (non-blocking - don't fail request if this fails)
        try {
          const emailSent = await emailService.sendAdminUnsuspendRequestNotification(
            user.username,
            user.email,
            user_id,
            request.id,
            request.requested_at || new Date().toISOString()
          );
          if (!emailSent) {
            console.warn(`[Unsuspend Request] Admin notification email was not sent for request ${request.id} from user ${user.username}`);
          } else {
            console.log(`[Unsuspend Request] Admin notification email sent successfully for request ${request.id} from user ${user.username}`);
          }
        } catch (adminEmailError) {
          console.error('[Unsuspend Request] Error sending admin notification email:', adminEmailError);
          console.error('[Unsuspend Request] Error stack:', adminEmailError.stack);
          // Continue even if email fails
        }
        
        res.json({ 
          message: 'Unsuspend request submitted. An admin will review your request.',
          request_id: request.id
        });
      }
    } catch (error) {
      console.error('Suspended user action error:', error);
      res.status(500).json({ message: 'Error processing request' });
    }
  }
]);

// Verify email with code
router.post('/verify-email', [
  body('user_id').isInt().withMessage('User ID is required'),
  body('code').isLength({ min: 6, max: 6 }).withMessage('Verification code must be 6 digits'),
  
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { user_id, code } = req.body;
      const result = User.verifyEmail(user_id, code);
      
      if (!result.success) {
        return res.status(400).json({ message: result.message });
      }

      // Generate tokens for verified user
      const user = User.findById(user_id);
      
      // Update last login time
      User.updateLastLogin(user_id);
      
      const accessToken = generateToken(user);
      const refreshToken = generateRefreshToken(user);

      res.json({
        message: result.message,
        accessToken,
        refreshToken,
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          dark_mode: user.dark_mode || 0,
          zip_code: user.zip_code || null,
          is_admin: user.is_admin || 0
        }
      });
    } catch (error) {
      console.error('Email verification error:', error);
      res.status(500).json({ message: 'Error verifying email' });
    }
  }
]);

// Verify MFA code during login
router.post('/verify-mfa', [
  body('mfaToken').notEmpty().withMessage('MFA token is required'),
  body('code').notEmpty().withMessage('MFA code is required'),
  
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { mfaToken, code } = req.body;
      
      // Verify MFA token
      let decoded;
      try {
        decoded = jwt.verify(mfaToken, JWT_SECRET);
      } catch (err) {
        return res.status(401).json({ message: 'Invalid or expired MFA token' });
      }
      
      if (!decoded.mfaPending || !decoded.id) {
        return res.status(401).json({ message: 'Invalid MFA token' });
      }
      
      const user = User.findById(decoded.id);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }
      
      // Verify MFA code (TOTP or backup code)
      let verified = false;
      
      // Try TOTP code first
      const totpResult = User.verifyMFACode(user.id, code);
      if (totpResult.valid) {
        verified = true;
      } else {
        // Try backup code
        const backupResult = User.verifyBackupCode(user.id, code);
        if (backupResult.valid) {
          verified = true;
        }
      }
      
      if (!verified) {
        return res.status(401).json({ message: 'Invalid MFA code' });
      }
      
      // Update last login time
      User.updateLastLogin(user.id);
      
      const accessToken = generateToken(user);
      const refreshToken = generateRefreshToken(user);
      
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
          background_opacity: user.background_opacity || 10,
          zip_code: user.zip_code || null,
          is_admin: user.is_admin || 0
        }
      });
    } catch (error) {
      console.error('MFA verification error:', error);
      res.status(500).json({ message: 'Error verifying MFA code' });
    }
  }
]);

// Resend verification code
router.post('/resend-verification', [
  body('user_id').isInt().withMessage('User ID is required'),
  
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { user_id } = req.body;
      const result = User.resendVerificationCode(user_id);
      
      if (!result.success) {
        return res.status(400).json({ message: result.message });
      }

      // Get user for email
      const user = User.findById(user_id);
      
      // Send verification email
      try {
        await emailService.sendVerificationEmail(user.email, user.username, result.code);
        res.json({ 
          message: 'Verification code resent. Please check your email.',
          expiresAt: result.expiresAt
        });
      } catch (emailError) {
        console.error('Error sending verification email:', emailError);
        res.status(500).json({ 
          message: 'Error sending verification email. Please try again later.' 
        });
      }
    } catch (error) {
      console.error('Resend verification error:', error);
      res.status(500).json({ message: 'Error resending verification code' });
    }
  }
]);

export default router;
