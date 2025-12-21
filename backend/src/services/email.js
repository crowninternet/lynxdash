import sgMail from '@sendgrid/mail';
import db from '../config/database.js';
import { encrypt, decrypt } from '../utils/encryption.js';

// Logo as base64 PNG for email compatibility (200px width, auto height)
const LOGO_BASE64 = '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';

class EmailService {
  constructor() {
    this.initialized = false;
  }

  /**
   * Normalize URL to ensure it always uses https:// protocol
   * @param {string} url - URL to normalize
   * @returns {string} - URL with https:// protocol
   */
  normalizeToHttps(url) {
    if (!url) return url;
    
    // Remove any existing protocol
    let normalized = url.trim();
    
    // If it starts with http://, replace with https://
    if (normalized.startsWith('http://')) {
      normalized = normalized.replace('http://', 'https://');
    }
    // If it doesn't start with https://, add it
    else if (!normalized.startsWith('https://')) {
      // Remove any existing protocol first, then add https://
      normalized = normalized.replace(/^https?:\/\//, '');
      normalized = 'https://' + normalized;
    }
    
    return normalized;
  }

  getEmailHeader() {
    return `
      <div style="text-align: center; margin-bottom: 20px;">
        <img src="data:image/png;base64,${LOGO_BASE64}" alt="Lynx" style="height: 50px; width: auto; max-width: 200px;" />
      </div>
    `;
  }

  /**
   * Initialize SendGrid with API key from database
   */
  async initialize() {
    if (this.initialized) return;

    try {
      const apiKey = await this.getSendGridApiKey();
      if (apiKey) {
        sgMail.setApiKey(apiKey);
        this.initialized = true;
        console.log('SendGrid initialized successfully');
      } else {
        console.warn('SendGrid API key not configured');
      }
    } catch (error) {
      console.error('Failed to initialize SendGrid:', error);
    }
  }

  /**
   * Get SendGrid configuration (sender email and masked API key)
   */
  async getSendGridConfig() {
    try {
      const senderEmail = await this.getSendGridSenderEmail();
      const apiKey = await this.getSendGridApiKey();
      
      let maskedApiKey = null;
      if (apiKey && apiKey.length > 6) {
        // Show last 6 characters of API key
        maskedApiKey = '••••••' + apiKey.slice(-6);
      }
      
      return {
        senderEmail: senderEmail || null,
        apiKeyMasked: maskedApiKey,
        configured: !!(senderEmail && apiKey)
      };
    } catch (error) {
      console.error('Error retrieving SendGrid config:', error);
      // Try to get at least the sender email even if API key decryption fails
      try {
        const senderEmail = await this.getSendGridSenderEmail();
        return {
          senderEmail: senderEmail || null,
          apiKeyMasked: null,
          configured: !!senderEmail
        };
      } catch (e) {
        return {
          senderEmail: null,
          apiKeyMasked: null,
          configured: false
        };
      }
    }
  }

  /**
   * Get SendGrid API key from database (decrypted)
   */
  async getSendGridApiKey() {
    try {
      const stmt = db.prepare('SELECT config_value FROM app_config WHERE config_key = ?');
      const result = stmt.get('sendgrid_api_key');
      if (result && result.config_value) {
        const decrypted = decrypt(result.config_value);
        if (decrypted) {
          return decrypted;
        }
      }
      return null;
    } catch (error) {
      console.error('Error retrieving SendGrid API key:', error);
      return null;
    }
  }

  /**
   * Get SendGrid sender email from database
   */
  async getSendGridSenderEmail() {
    try {
      const stmt = db.prepare('SELECT config_value FROM app_config WHERE config_key = ?');
      const result = stmt.get('sendgrid_sender_email');
      if (result && result.config_value) {
        const decrypted = decrypt(result.config_value);
        if (decrypted) {
          return decrypted;
        }
      }
      return process.env.SENDGRID_FROM_EMAIL || null;
    } catch (error) {
      console.error('Error retrieving SendGrid sender email:', error);
      return process.env.SENDGRID_FROM_EMAIL || null;
    }
  }

  /**
   * Set SendGrid sender email in database (encrypted)
   */
  async setSendGridSenderEmail(email) {
    try {
      const encrypted = encrypt(email);
      const stmt = db.prepare(`
        INSERT INTO app_config (config_key, config_value, updated_at)
        VALUES (?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(config_key) DO UPDATE SET
          config_value = excluded.config_value,
          updated_at = CURRENT_TIMESTAMP
      `);
      stmt.run('sendgrid_sender_email', encrypted);
      return true;
    } catch (error) {
      console.error('Error storing SendGrid sender email:', error);
      return false;
    }
  }

  /**
   * Set SendGrid API key in database (encrypted)
   */
  async setSendGridApiKey(apiKey) {
    try {
      const encrypted = encrypt(apiKey);
      const stmt = db.prepare(`
        INSERT INTO app_config (config_key, config_value, updated_at)
        VALUES (?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(config_key) DO UPDATE SET
          config_value = excluded.config_value,
          updated_at = CURRENT_TIMESTAMP
      `);
      stmt.run('sendgrid_api_key', encrypted);
      
      // Reinitialize SendGrid with new key
      sgMail.setApiKey(apiKey);
      this.initialized = true;
      return true;
    } catch (error) {
      console.error('Error storing SendGrid API key:', error);
      return false;
    }
  }

  /**
   * Configure SendGrid (API key and sender email)
   */
  async configureSendGrid(apiKey, senderEmail) {
    try {
      const apiKeySuccess = await this.setSendGridApiKey(apiKey);
      const emailSuccess = senderEmail ? await this.setSendGridSenderEmail(senderEmail) : true;
      return apiKeySuccess && emailSuccess;
    } catch (error) {
      console.error('Error configuring SendGrid:', error);
      return false;
    }
  }

  /**
   * Send password reset email
   */
  async sendPasswordResetEmail(email, resetToken, resetUrl) {
    await this.initialize();

    if (!this.initialized) {
      throw new Error('SendGrid not initialized. Please configure API key.');
    }

    const senderEmail = await this.getSendGridSenderEmail();
    if (!senderEmail) {
      throw new Error('SendGrid sender email not configured. Please configure a verified sender email address.');
    }

    // Ensure resetUrl uses https://
    resetUrl = this.normalizeToHttps(resetUrl);

    const msg = {
      to: email,
      from: senderEmail,
      subject: 'Reset Your Lynx Password',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .button { display: inline-block; padding: 12px 24px; background-color: #3b82f6; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0; }
            .button:hover { background-color: #2563eb; }
            .footer { margin-top: 30px; font-size: 12px; color: #666; }
          </style>
        </head>
        <body>
          <div class="container">
            ${this.getEmailHeader()}
            <h2>Password Reset Request</h2>
            <p>You requested to reset your password for Lynx. Click the button below to reset your password:</p>
            <a href="${resetUrl}" class="button">Reset Password</a>
            <p>Or copy and paste this link into your browser:</p>
            <p style="word-break: break-all; color: #666;">${resetUrl}</p>
            <p>This link will expire in 1 hour.</p>
            <p>If you didn't request this password reset, please ignore this email.</p>
            <div class="footer">
              <p>This is an automated message from Lynx.</p>
            </div>
          </div>
        </body>
        </html>
      `,
      text: `
        Password Reset Request
        
        You requested to reset your password for Lynx. Click the link below to reset your password:
        
        ${resetUrl}
        
        This link will expire in 1 hour.
        
        If you didn't request this password reset, please ignore this email.
      `
    };

    try {
      await sgMail.send(msg);
      return true;
    } catch (error) {
      console.error('Error sending email:', error);
      if (error.response) {
        console.error('SendGrid error details:', error.response.body);
      }
      throw error;
    }
  }

  /**
   * Send test email to verify SendGrid configuration
   */
  async sendTestEmail(toEmail) {
    await this.initialize();

    if (!this.initialized) {
      throw new Error('SendGrid not initialized. Please configure API key.');
    }

    const senderEmail = await this.getSendGridSenderEmail();
    if (!senderEmail) {
      throw new Error('SendGrid sender email not configured. Please configure a verified sender email address.');
    }

    const msg = {
      to: toEmail,
      from: senderEmail,
      subject: 'Lynx - SendGrid Test Email',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .success-box { background-color: #10b981; color: white; padding: 20px; border-radius: 5px; margin: 20px 0; text-align: center; }
            .footer { margin-top: 30px; font-size: 12px; color: #666; }
          </style>
        </head>
        <body>
          <div class="container">
            ${this.getEmailHeader()}
            <h2>SendGrid Configuration Test</h2>
            <div class="success-box">
              <h3>SUCCESS!</h3>
              <p>Your SendGrid configuration is working correctly. Password reset emails will be sent from this address.</p>
            </div>
            <p>This is a test email to verify that your SendGrid API key and sender email are configured correctly.</p>
            <p>If you received this email, it means:</p>
            <ul>
              <li>Your SendGrid API key is valid</li>
              <li>Your sender email is verified</li>
              <li>Email sending is working properly</li>
            </ul>
            <div class="footer">
              <p>This is an automated test message from Lynx.</p>
            </div>
          </div>
        </body>
        </html>
      `,
      text: `
        SendGrid Configuration Test
        
        SUCCESS!
        
        Your SendGrid configuration is working correctly. Password reset emails will be sent from this address.
        
        This is a test email to verify that your SendGrid API key and sender email are configured correctly.
        
        If you received this email, it means:
        - Your SendGrid API key is valid
        - Your sender email is verified
        - Email sending is working properly
        
        This is an automated test message from Lynx.
      `
    };

    try {
      await sgMail.send(msg);
      return true;
    } catch (error) {
      console.error('Error sending test email:', error);
      if (error.response) {
        console.error('SendGrid error details:', error.response.body);
      }
      throw error;
    }
  }

  /**
   * Send email verification code
   */
  async sendVerificationEmail(toEmail, username, verificationCode) {
    await this.initialize();

    if (!this.initialized) {
      throw new Error('SendGrid not initialized. Please configure API key.');
    }

    const senderEmail = await this.getSendGridSenderEmail();
    if (!senderEmail) {
      throw new Error('SendGrid sender email not configured. Please configure a verified sender email address.');
    }

    const msg = {
      to: toEmail,
      from: senderEmail,
      subject: 'Verify Your Lynx Account',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .code-box { background-color: #f3f4f6; border: 2px solid #3b82f6; border-radius: 8px; padding: 20px; text-align: center; margin: 20px 0; font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #1e40af; }
            .warning-box { background-color: #fef3c7; border-left: 4px solid #f59e0b; padding: 15px; margin: 20px 0; }
            .footer { margin-top: 30px; font-size: 12px; color: #666; }
          </style>
        </head>
        <body>
          <div class="container">
            ${this.getEmailHeader()}
            <h2>Verify Your Email Address</h2>
            <p>Hello ${username},</p>
            <p>Thank you for creating an account with Lynx! Please use the verification code below to activate your account:</p>
            <div class="code-box">${verificationCode}</div>
            <div class="warning-box">
              <strong>IMPORTANT:</strong> This code will expire in 10 minutes. If you don't verify your account within this time, your account will be automatically deleted. Please check your spam folder if you don't see this email.
            </div>
            <p>Enter this code in the verification screen to complete your registration.</p>
            <p>If you didn't create an account with Lynx, please ignore this email.</p>
            <div class="footer">
              <p>This is an automated message from Lynx.</p>
            </div>
          </div>
        </body>
        </html>
      `,
      text: `
        Verify Your Email Address
        
        Hello ${username},
        
        Thank you for creating an account with Lynx! Please use the verification code below to activate your account:
        
        ${verificationCode}
        
        IMPORTANT: This code will expire in 10 minutes. If you don't verify your account within this time, your account will be automatically deleted. Please check your spam folder if you don't see this email.
        
        Enter this code in the verification screen to complete your registration.
        
        If you didn't create an account with Lynx, please ignore this email.
        
        This is an automated message from Lynx.
      `
    };

    try {
      await sgMail.send(msg);
      return true;
    } catch (error) {
      console.error('Error sending verification email:', error);
      if (error.response) {
        console.error('SendGrid error details:', error.response.body);
      }
      throw error;
    }
  }

  /**
   * Send unsuspend notification email
   */
  async sendUnsuspendNotification(toEmail, username) {
    await this.initialize();

    if (!this.initialized) {
      throw new Error('SendGrid not initialized. Please configure API key.');
    }

    const senderEmail = await this.getSendGridSenderEmail();
    if (!senderEmail) {
      throw new Error('SendGrid sender email not configured. Please configure a verified sender email address.');
    }

    const msg = {
      to: toEmail,
      from: senderEmail,
      subject: 'Your Lynx Account Has Been Unsuspended',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .success-box { background-color: #10b981; color: white; padding: 20px; border-radius: 5px; margin: 20px 0; text-align: center; }
            .footer { margin-top: 30px; font-size: 12px; color: #666; }
          </style>
        </head>
        <body>
          <div class="container">
            ${this.getEmailHeader()}
            <h2>Account Unsuspended</h2>
            <div class="success-box">
              <h3>GOOD NEWS!</h3>
              <p>Your Lynx account has been unsuspended and you can now log in again.</p>
            </div>
            <p>Hello ${username},</p>
            <p>We're pleased to inform you that your account suspension has been lifted. You can now access your Lynx dashboard again.</p>
            <p>If you have any questions or concerns, please don't hesitate to contact support.</p>
            <div class="footer">
              <p>This is an automated message from Lynx.</p>
            </div>
          </div>
        </body>
        </html>
      `,
      text: `
        Account Unsuspended
        
        GOOD NEWS!
        
        Your Lynx account has been unsuspended and you can now log in again.
        
        Hello ${username},
        
        We're pleased to inform you that your account suspension has been lifted. You can now access your Lynx dashboard again.
        
        If you have any questions or concerns, please don't hesitate to contact support.
        
        This is an automated message from Lynx.
      `
    };

    try {
      await sgMail.send(msg);
      return true;
    } catch (error) {
      console.error('Error sending unsuspend notification email:', error);
      if (error.response) {
        console.error('SendGrid error details:', error.response.body);
      }
      throw error;
    }
  }

  /**
   * Send shared note email
   */
  async sendSharedNoteEmail(toEmail, noteTitle, shareUrl, senderInfo, expiresAfterVisits = null, expiresAfterTime = null) {
    await this.initialize();

    if (!this.initialized) {
      throw new Error('SendGrid not initialized. Please configure API key.');
    }

    const senderEmail = await this.getSendGridSenderEmail();
    if (!senderEmail) {
      throw new Error('SendGrid sender email not configured. Please configure a verified sender email address.');
    }

    // Ensure shareUrl uses https://
    shareUrl = this.normalizeToHttps(shareUrl);

    // Format expiration message
    let expirationMessage = '';
    if (expiresAfterVisits && expiresAfterTime) {
      expirationMessage = `This link will expire after ${expiresAfterVisits} visit${expiresAfterVisits > 1 ? 's' : ''} or ${this.formatTime(expiresAfterTime)}.`;
    } else if (expiresAfterVisits) {
      expirationMessage = `This link will expire after ${expiresAfterVisits} visit${expiresAfterVisits > 1 ? 's' : ''}.`;
    } else if (expiresAfterTime) {
      expirationMessage = `This link will expire in ${this.formatTime(expiresAfterTime)}.`;
    } else {
      expirationMessage = 'This link does not expire.';
    }

    const msg = {
      to: toEmail,
      from: senderEmail,
      subject: `Shared Note: ${noteTitle}`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .button { display: inline-block; padding: 12px 24px; background-color: #3b82f6; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0; }
            .button:hover { background-color: #2563eb; }
            .note-title { font-size: 20px; font-weight: bold; color: #1e40af; margin: 20px 0; }
            .info-box { background-color: #f3f4f6; border-left: 4px solid #3b82f6; padding: 15px; margin: 20px 0; }
            .footer { margin-top: 30px; font-size: 12px; color: #666; }
            .url-box { word-break: break-all; background-color: #f9fafb; padding: 10px; border-radius: 4px; margin: 10px 0; font-family: monospace; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="container">
            ${this.getEmailHeader()}
            <h2>A Note has been Shared with You!</h2>
            <p>${senderInfo} has shared a note with you from Lynx:</p>
            <div class="note-title">${noteTitle}</div>
            <p>Click the button below to view the note:</p>
            <a href="${shareUrl}" class="button">View Note</a>
            <p>Or copy and paste this link into your browser:</p>
            <div class="url-box">${shareUrl}</div>
            <div class="info-box">
              <strong>Note:</strong> ${expirationMessage}
            </div>
            <p>If you weren't expecting this email, you can safely ignore it.</p>
            <div class="footer">
              <p>This is an automated message from Lynx.</p>
            </div>
          </div>
        </body>
        </html>
      `,
      text: `
        A Note has been Shared with You!
        
        ${senderInfo} has shared a note with you from Lynx:
        
        ${noteTitle}
        
        Click the link below to view the note:
        
        ${shareUrl}
        
        Note: ${expirationMessage}
        
        If you weren't expecting this email, you can safely ignore it.
        
        This is an automated message from Lynx.
      `
    };

    try {
      await sgMail.send(msg);
      return true;
    } catch (error) {
      console.error('Error sending shared note email:', error);
      if (error.response) {
        console.error('SendGrid error details:', error.response.body);
      }
      throw error;
    }
  }

  /**
   * Send notification email when a shared note has been read
   * @param {string} toEmail - Sender's email address
   * @param {string} noteTitle - Title of the shared note
   * @param {string} recipientEmail - Recipient's email address
   * @param {string} readAt - ISO timestamp when note was read
   * @param {number} visitCount - Optional visit count (for tracking multiple reads)
   */
  async sendSharedNoteReadNotification(toEmail, noteTitle, recipientEmail, readAt, visitCount = null) {
    await this.initialize();

    if (!this.initialized) {
      console.error('[EmailService] SendGrid not initialized. Cannot send read notification.');
      throw new Error('SendGrid not initialized. Please configure API key.');
    }

    const senderEmail = await this.getSendGridSenderEmail();
    if (!senderEmail) {
      console.error('[EmailService] SendGrid sender email not configured. Cannot send read notification.');
      throw new Error('SendGrid sender email not configured. Please configure a verified sender email address.');
    }

    console.log('[EmailService] Sending read notification:', {
      to: toEmail,
      from: senderEmail,
      noteTitle,
      recipientEmail,
      readAt,
      visitCount
    });

    const readDate = new Date(readAt).toLocaleString();
    const visitInfo = visitCount ? ` (Visit #${visitCount})` : '';

    const msg = {
      to: toEmail,
      from: senderEmail,
      subject: `Your Shared Note "${noteTitle}" Has Been Read${visitInfo}`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .info-box { background-color: #dbeafe; border-left: 4px solid #3b82f6; padding: 15px; margin: 20px 0; }
            .note-title { font-size: 18px; font-weight: bold; color: #1e40af; margin: 10px 0; }
            .footer { margin-top: 30px; font-size: 12px; color: #666; }
          </style>
        </head>
        <body>
          <div class="container">
            ${this.getEmailHeader()}
            <h2>Your Shared Note Has Been Read</h2>
            <p>Good news! The note you shared has been opened and read by the recipient.</p>
            <div class="info-box">
              <div class="note-title">${noteTitle}</div>
              <p><strong>Recipient:</strong> ${recipientEmail}</p>
              <p><strong>Read at:</strong> ${readDate}</p>
              ${visitCount ? `<p><strong>Visit number:</strong> ${visitCount}</p>` : ''}
            </div>
            <p>You can view and manage all your shared notes from your Lynx dashboard.</p>
            <div class="footer">
              <p>This is an automated message from Lynx.</p>
            </div>
          </div>
        </body>
        </html>
      `,
      text: `
        Your Shared Note Has Been Read
        
        Good news! The note you shared has been opened and read by the recipient.
        
        Note: ${noteTitle}
        Recipient: ${recipientEmail}
        Read at: ${readDate}
        ${visitCount ? `Visit number: ${visitCount}` : ''}
        
        You can view and manage all your shared notes from your Lynx dashboard.
        
        This is an automated message from Lynx.
      `
    };

    try {
      console.log('[EmailService] Attempting to send email via SendGrid...');
      const result = await sgMail.send(msg);
      console.log('[EmailService] Email sent successfully:', {
        statusCode: result[0]?.statusCode,
        headers: result[0]?.headers
      });
      return true;
    } catch (error) {
      console.error('[EmailService] Error sending shared note read notification:', error);
      if (error.response) {
        console.error('[EmailService] SendGrid error details:', JSON.stringify(error.response.body, null, 2));
      }
      if (error.message) {
        console.error('[EmailService] Error message:', error.message);
      }
      throw error;
    }
  }

  /**
   * Get admin email from database or environment variable
   */
  async getAdminEmail() {
    try {
      const stmt = db.prepare('SELECT config_value FROM app_config WHERE config_key = ?');
      const result = stmt.get('admin_email');
      if (result && result.config_value) {
        const decrypted = decrypt(result.config_value);
        if (decrypted) {
          return decrypted;
        }
      }
      
      // Fallback to environment variable
      if (process.env.ADMIN_EMAIL) {
        return process.env.ADMIN_EMAIL;
      }
      
      // Last resort: try to get admin user's email from database
      try {
        const adminUserStmt = db.prepare('SELECT email FROM users WHERE is_admin = 1 LIMIT 1');
        const adminUser = adminUserStmt.get();
        if (adminUser && adminUser.email) {
          console.log(`[Admin Email] No admin email configured, using admin user email: ${adminUser.email}`);
          // Auto-configure it for future use
          this.setAdminEmail(adminUser.email).catch(err => {
            console.error('[Admin Email] Failed to auto-configure admin email:', err);
          });
          return adminUser.email;
        }
      } catch (adminUserError) {
        // Ignore errors when trying to get admin user email
      }
      
      return null;
    } catch (error) {
      console.error('[Admin Email] Error retrieving admin email:', error);
      return process.env.ADMIN_EMAIL || null;
    }
  }

  /**
   * Set admin email in database (encrypted)
   */
  async setAdminEmail(email) {
    try {
      if (!email || typeof email !== 'string' || email.trim().length === 0) {
        console.error('[Admin Email] Invalid email provided:', email);
        return false;
      }
      
      const emailTrimmed = email.trim();
      const encrypted = encrypt(emailTrimmed);
      
      if (!encrypted) {
        console.error('[Admin Email] Failed to encrypt email');
        return false;
      }
      
      const stmt = db.prepare(`
        INSERT INTO app_config (config_key, config_value, updated_at)
        VALUES (?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(config_key) DO UPDATE SET
          config_value = excluded.config_value,
          updated_at = CURRENT_TIMESTAMP
      `);
      stmt.run('admin_email', encrypted);
      
      // Verify it was saved
      const verifyStmt = db.prepare('SELECT config_value FROM app_config WHERE config_key = ?');
      const verifyResult = verifyStmt.get('admin_email');
      if (verifyResult && verifyResult.config_value) {
        const decrypted = decrypt(verifyResult.config_value);
        console.log(`[Admin Email] Successfully configured admin email: ${decrypted}`);
        return true;
      } else {
        console.error('[Admin Email] Email was not saved correctly - verification failed');
        return false;
      }
    } catch (error) {
      console.error('[Admin Email] Error storing admin email:', error);
      console.error('[Admin Email] Error stack:', error.stack);
      return false;
    }
  }

  /**
   * Send admin notification email when a suspended user requests unsuspension
   */
  async sendAdminUnsuspendRequestNotification(username, email, userId, requestId, requestedAt) {
    await this.initialize();

    if (!this.initialized) {
      console.error('[Admin Notification] SendGrid not initialized. Cannot send admin notification.');
      return false;
    }

    const adminEmail = await this.getAdminEmail();
    if (!adminEmail) {
      console.error('[Admin Notification] Admin email not configured. Skipping admin notification.');
      console.error('[Admin Notification] Please configure admin email via admin dashboard or ADMIN_EMAIL environment variable.');
      return false;
    }

    const senderEmail = await this.getSendGridSenderEmail();
    if (!senderEmail) {
      console.error('[Admin Notification] SendGrid sender email not configured. Cannot send admin notification.');
      return false;
    }
    
    console.log(`[Admin Notification] Sending unsuspend request notification to admin: ${adminEmail}`);

    const requestDate = new Date(requestedAt).toLocaleString();

    const msg = {
      to: adminEmail,
      from: senderEmail,
      subject: `Unsuspend Request: ${username}`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .info-box { background-color: #fef3c7; border-left: 4px solid #f59e0b; padding: 15px; margin: 20px 0; }
            .user-info { background-color: #f3f4f6; padding: 15px; border-radius: 5px; margin: 20px 0; }
            .user-info p { margin: 8px 0; }
            .button { display: inline-block; padding: 12px 24px; background-color: #3b82f6; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0; }
            .footer { margin-top: 30px; font-size: 12px; color: #666; }
          </style>
        </head>
        <body>
          <div class="container">
            ${this.getEmailHeader()}
            <h2>Unsuspend Request</h2>
            <p>A suspended user has requested their account to be unsuspended:</p>
            <div class="user-info">
              <p><strong>Username:</strong> ${username}</p>
              <p><strong>Email:</strong> ${email}</p>
              <p><strong>User ID:</strong> ${userId}</p>
              <p><strong>Request ID:</strong> ${requestId}</p>
              <p><strong>Request Date:</strong> ${requestDate}</p>
            </div>
            <div class="info-box">
              <p><strong>Action Required:</strong> Please review this request in the admin dashboard and approve or reject it.</p>
            </div>
            <p>You can view and manage this request from the admin dashboard.</p>
            <div class="footer">
              <p>This is an automated notification from Lynx.</p>
            </div>
          </div>
        </body>
        </html>
      `,
      text: `
        Unsuspend Request
        
        A suspended user has requested their account to be unsuspended:
        
        Username: ${username}
        Email: ${email}
        User ID: ${userId}
        Request ID: ${requestId}
        Request Date: ${requestDate}
        
        Action Required: Please review this request in the admin dashboard and approve or reject it.
        
        You can view and manage this request from the admin dashboard.
        
        This is an automated notification from Lynx.
      `
    };

    try {
      await sgMail.send(msg);
      console.log(`[Admin Notification] Email sent successfully to ${adminEmail} for unsuspend request from user: ${username}`);
      return true;
    } catch (error) {
      console.error('[Admin Notification] Error sending admin notification email:', error);
      console.error('[Admin Notification] Error message:', error.message);
      if (error.response) {
        console.error('[Admin Notification] SendGrid error details:', JSON.stringify(error.response.body, null, 2));
        if (error.response.body && error.response.body.errors) {
          const errors = error.response.body.errors;
          errors.forEach(err => {
            console.error(`[Admin Notification] SendGrid error: ${err.message || err}`);
          });
        }
      }
      if (error.stack) {
        console.error('[Admin Notification] Error stack:', error.stack);
      }
      // Don't throw error - admin notification failure shouldn't break the request
      return false;
    }
  }

  /**
   * Send admin notification email when a new user registers
   */
  async sendAdminNewUserNotification(username, email, userId, createdAt) {
    await this.initialize();

    if (!this.initialized) {
      console.warn('SendGrid not initialized. Cannot send admin notification.');
      return false;
    }

    const adminEmail = await this.getAdminEmail();
    if (!adminEmail) {
      console.warn('Admin email not configured. Skipping admin notification.');
      return false;
    }

    const senderEmail = await this.getSendGridSenderEmail();
    if (!senderEmail) {
      console.warn('SendGrid sender email not configured. Cannot send admin notification.');
      return false;
    }

    const registrationDate = new Date(createdAt).toLocaleString();

    const msg = {
      to: adminEmail,
      from: senderEmail,
      subject: `New User Registration: ${username}`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .info-box { background-color: #dbeafe; border-left: 4px solid #3b82f6; padding: 15px; margin: 20px 0; }
            .user-info { background-color: #f3f4f6; padding: 15px; border-radius: 5px; margin: 20px 0; }
            .user-info p { margin: 8px 0; }
            .footer { margin-top: 30px; font-size: 12px; color: #666; }
          </style>
        </head>
        <body>
          <div class="container">
            ${this.getEmailHeader()}
            <h2>New User Registration</h2>
            <p>A new user has registered for Lynx:</p>
            <div class="user-info">
              <p><strong>Username:</strong> ${username}</p>
              <p><strong>Email:</strong> ${email}</p>
              <p><strong>User ID:</strong> ${userId}</p>
              <p><strong>Registration Date:</strong> ${registrationDate}</p>
            </div>
            <div class="info-box">
              <p><strong>Note:</strong> The user must verify their email address before they can log in. The verification code expires in 10 minutes.</p>
            </div>
            <p>You can view and manage this user from the admin dashboard.</p>
            <div class="footer">
              <p>This is an automated notification from Lynx.</p>
            </div>
          </div>
        </body>
        </html>
      `,
      text: `
        New User Registration
        
        A new user has registered for Lynx:
        
        Username: ${username}
        Email: ${email}
        User ID: ${userId}
        Registration Date: ${registrationDate}
        
        Note: The user must verify their email address before they can log in. The verification code expires in 10 minutes.
        
        You can view and manage this user from the admin dashboard.
        
        This is an automated notification from Lynx.
      `
    };

    try {
      await sgMail.send(msg);
      console.log(`Admin notification sent to ${adminEmail} for new user: ${username}`);
      return true;
    } catch (error) {
      console.error('Error sending admin notification email:', error);
      if (error.response) {
        console.error('SendGrid error details:', error.response.body);
      }
      // Don't throw error - admin notification failure shouldn't break registration
      return false;
    }
  }

  /**
   * Send chat invite email
   * @param {string} toEmail - Recipient's email address
   * @param {string} recipientUsername - Recipient's username
   * @param {string} initiatorUsername - Initiator's username
   * @param {string} chatUrl - URL to join the chat
   * @param {number} sessionId - Chat session ID
   */
  async sendChatInviteEmail(toEmail, recipientUsername, initiatorUsername, chatUrl, sessionId) {
    await this.initialize();

    if (!this.initialized) {
      throw new Error('SendGrid not initialized. Please configure API key.');
    }

    const senderEmail = await this.getSendGridSenderEmail();
    if (!senderEmail) {
      throw new Error('SendGrid sender email not configured. Please configure a verified sender email address.');
    }

    // Ensure chatUrl uses https://
    chatUrl = this.normalizeToHttps(chatUrl);

    const msg = {
      to: toEmail,
      from: senderEmail,
      subject: `Chat Invitation from ${initiatorUsername}`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .button { display: inline-block; padding: 12px 24px; background-color: #3b82f6; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0; }
            .button:hover { background-color: #2563eb; }
            .info-box { background-color: #f3f4f6; border-left: 4px solid #3b82f6; padding: 15px; margin: 20px 0; }
            .footer { margin-top: 30px; font-size: 12px; color: #666; }
            .url-box { word-break: break-all; background-color: #f9fafb; padding: 10px; border-radius: 4px; margin: 10px 0; font-family: monospace; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="container">
            ${this.getEmailHeader()}
            <h2>Chat Invitation</h2>
            <p>Hello ${recipientUsername},</p>
            <p><strong>${initiatorUsername}</strong> has invited you to a secure, end-to-end encrypted chat session.</p>
            <div class="info-box">
              <p><strong>About this chat:</strong></p>
              <ul>
                <li>Messages are encrypted end-to-end</li>
                <li>Messages are disposed during chat session for security and privacy</li>
                <li>Each chat session uses a unique, disposable cipher key that can be reset by the chat participants</li>
              </ul>
            </div>
            <p>Click the button below to join the chat:</p>
            <a href="${chatUrl}" class="button">Join Chat</a>
            <p>Or copy and paste this link into your browser:</p>
            <div class="url-box">${chatUrl}</div>
            <p>If you're already logged in, you'll see a notification in your dashboard.</p>
            <p>If you weren't expecting this invitation, you can safely ignore this email.</p>
            <div class="footer">
              <p>This is an automated message from Lynx.</p>
            </div>
          </div>
        </body>
        </html>
      `,
      text: `
        Chat Invitation
        
        Hello ${recipientUsername},
        
        ${initiatorUsername} has invited you to a secure, end-to-end encrypted chat session.
        
        About this chat:
        - Messages are encrypted end-to-end
        - Messages are disposed during chat session for security and privacy
        - Each chat session uses a unique, disposable cipher key that can be reset by the chat participants
        
        Click the link below to join the chat:
        
        ${chatUrl}
        
        If you're already logged in, you'll see a notification in your dashboard.
        
        If you weren't expecting this invitation, you can safely ignore this email.
        
        This is an automated message from Lynx.
      `
    };

    try {
      await sgMail.send(msg);
      return true;
    } catch (error) {
      console.error('Error sending chat invite email:', error);
      if (error.response) {
        console.error('SendGrid error details:', error.response.body);
      }
      throw error;
    }
  }

  /**
   * Format time in seconds to human-readable format
   */
  formatTime(seconds) {
    if (seconds < 60) {
      return `${seconds} second${seconds !== 1 ? 's' : ''}`;
    } else if (seconds < 3600) {
      const minutes = Math.floor(seconds / 60);
      return `${minutes} minute${minutes !== 1 ? 's' : ''}`;
    } else if (seconds < 86400) {
      const hours = Math.floor(seconds / 3600);
      return `${hours} hour${hours !== 1 ? 's' : ''}`;
    } else {
      const days = Math.floor(seconds / 86400);
      return `${days} day${days !== 1 ? 's' : ''}`;
    }
  }
}

export default new EmailService();

