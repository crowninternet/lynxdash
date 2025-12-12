import sgMail from '@sendgrid/mail';
import db from '../config/database.js';
import { sanitizeError, sanitizeEmail } from '../utils/logSanitizer.js';
import { encrypt, decrypt } from '../utils/encryption.js';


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

  /**
   * Get email header with logo image
   * @param {string} baseUrl - Base URL of the server (e.g., https://example.com)
   * @returns {string} - HTML header with logo image
   */
  getEmailHeader(baseUrl = null) {
    // Determine base URL if not provided
    if (!baseUrl) {
      baseUrl = process.env.FRONTEND_URL || process.env.BASE_URL || 'https://localhost:3001';
    }
    
    // Use the specific email logo URL - always use https://lynxdash.com/uploads/images/email-logo.png
    const logoUrl = 'https://lynxdash.com/uploads/images/email-logo.png';
    
    return `
      <div style="text-align: center; margin-bottom: 20px;">
        <img src="${logoUrl}" alt="Lynx" style="height: 75px; width: auto; max-width: 200px;" />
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
      console.error('Failed to initialize SendGrid:', sanitizeError(error));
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
      console.error('Error retrieving SendGrid config:', sanitizeError(error));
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
      console.error('Error retrieving SendGrid API key:', sanitizeError(error));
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
      console.error('Error retrieving SendGrid sender email:', sanitizeError(error));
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
      console.error('Error storing SendGrid sender email:', sanitizeError(error));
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
      console.error('Error storing SendGrid API key:', sanitizeError(error));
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
      console.error('Error configuring SendGrid:', sanitizeError(error));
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
    
    // Extract base URL from resetUrl for logo
    const baseUrl = resetUrl.split('/').slice(0, 3).join('/');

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
            ${this.getEmailHeader(baseUrl)}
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
      console.error('Error sending email:', sanitizeError(error));
      if (error.response) {
        console.error('SendGrid error details:', sanitizeError(error.response.body));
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

    // Get base URL from environment or use default
    const baseUrl = process.env.FRONTEND_URL || process.env.BASE_URL || null;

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
            ${this.getEmailHeader(baseUrl)}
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
      console.error('Error sending test email:', sanitizeError(error), 'to:', sanitizeEmail(email));
      if (error.response) {
        console.error('SendGrid error details:', sanitizeError(error.response.body));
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

    // Get base URL from environment or use default
    const baseUrl = process.env.FRONTEND_URL || process.env.BASE_URL || null;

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
            ${this.getEmailHeader(baseUrl)}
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
      console.error('Error sending verification email:', sanitizeError(error), 'to:', sanitizeEmail(email));
      if (error.response) {
        console.error('SendGrid error details:', sanitizeError(error.response.body));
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

    // Get base URL from environment or use default
    const baseUrl = process.env.FRONTEND_URL || process.env.BASE_URL || null;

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
            ${this.getEmailHeader(baseUrl)}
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
      console.error('Error sending unsuspend notification email:', sanitizeError(error), 'to:', sanitizeEmail(userEmail));
      if (error.response) {
        console.error('SendGrid error details:', sanitizeError(error.response.body));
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
    
    // Extract base URL from shareUrl for logo
    const baseUrl = shareUrl.split('/').slice(0, 3).join('/');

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
            ${this.getEmailHeader(baseUrl)}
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
      console.error('Error sending shared note email:', sanitizeError(error), 'to:', sanitizeEmail(recipientEmail));
      if (error.response) {
        console.error('SendGrid error details:', sanitizeError(error.response.body));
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
      to: sanitizeEmail(toEmail),
      from: senderEmail,
      noteTitle,
      recipientEmail,
      readAt,
      visitCount
    });

    const readDate = new Date(readAt).toLocaleString();
    const visitInfo = visitCount ? ` (Visit #${visitCount})` : '';
    
    // Get base URL from environment or use default
    const baseUrl = process.env.FRONTEND_URL || process.env.BASE_URL || null;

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
            ${this.getEmailHeader(baseUrl)}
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
      console.error('[EmailService] Error sending shared note read notification:', sanitizeError(error), 'to:', sanitizeEmail(toEmail));
      if (error.response) {
        console.error('[EmailService] SendGrid error details:', JSON.stringify(sanitizeError(error.response.body), null, 2));
      }
      if (error.message) {
        console.error('[EmailService] Error message:', sanitizeError(error).message);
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

