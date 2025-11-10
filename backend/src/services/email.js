import sgMail from '@sendgrid/mail';
import db from '../config/database.js';
import { encrypt, decrypt } from '../utils/encryption.js';

class EmailService {
  constructor() {
    this.initialized = false;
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

    const msg = {
      to: email,
      from: senderEmail,
      subject: 'Reset Your Dashy Password',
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
            <h2>Password Reset Request</h2>
            <p>You requested to reset your password for Dashy. Click the button below to reset your password:</p>
            <a href="${resetUrl}" class="button">Reset Password</a>
            <p>Or copy and paste this link into your browser:</p>
            <p style="word-break: break-all; color: #666;">${resetUrl}</p>
            <p>This link will expire in 1 hour.</p>
            <p>If you didn't request this password reset, please ignore this email.</p>
            <div class="footer">
              <p>This is an automated message from Dashy.</p>
            </div>
          </div>
        </body>
        </html>
      `,
      text: `
        Password Reset Request
        
        You requested to reset your password for Dashy. Click the link below to reset your password:
        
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
      subject: 'Dashy - SendGrid Test Email',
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
              <p>This is an automated test message from Dashy.</p>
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
        
        This is an automated test message from Dashy.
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
      subject: 'Verify Your Dashy Account',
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
            <h2>Verify Your Email Address</h2>
            <p>Hello ${username},</p>
            <p>Thank you for creating an account with Dashy! Please use the verification code below to activate your account:</p>
            <div class="code-box">${verificationCode}</div>
            <div class="warning-box">
              <strong>IMPORTANT:</strong> This code will expire in 10 minutes. If you don't verify your account within this time, your account will be automatically deleted. Please check your spam folder if you don't see this email.
            </div>
            <p>Enter this code in the verification screen to complete your registration.</p>
            <p>If you didn't create an account with Dashy, please ignore this email.</p>
            <div class="footer">
              <p>This is an automated message from Dashy.</p>
            </div>
          </div>
        </body>
        </html>
      `,
      text: `
        Verify Your Email Address
        
        Hello ${username},
        
        Thank you for creating an account with Dashy! Please use the verification code below to activate your account:
        
        ${verificationCode}
        
        IMPORTANT: This code will expire in 10 minutes. If you don't verify your account within this time, your account will be automatically deleted. Please check your spam folder if you don't see this email.
        
        Enter this code in the verification screen to complete your registration.
        
        If you didn't create an account with Dashy, please ignore this email.
        
        This is an automated message from Dashy.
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
      subject: 'Your Dashy Account Has Been Unsuspended',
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
            <h2>Account Unsuspended</h2>
            <div class="success-box">
              <h3>GOOD NEWS!</h3>
              <p>Your Dashy account has been unsuspended and you can now log in again.</p>
            </div>
            <p>Hello ${username},</p>
            <p>We're pleased to inform you that your account suspension has been lifted. You can now access your Dashy dashboard again.</p>
            <p>If you have any questions or concerns, please don't hesitate to contact support.</p>
            <div class="footer">
              <p>This is an automated message from Dashy.</p>
            </div>
          </div>
        </body>
        </html>
      `,
      text: `
        Account Unsuspended
        
        GOOD NEWS!
        
        Your Dashy account has been unsuspended and you can now log in again.
        
        Hello ${username},
        
        We're pleased to inform you that your account suspension has been lifted. You can now access your Dashy dashboard again.
        
        If you have any questions or concerns, please don't hesitate to contact support.
        
        This is an automated message from Dashy.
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
}

export default new EmailService();

