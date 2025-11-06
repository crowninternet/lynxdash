import db from '../config/database.js';
import crypto from 'crypto';

class PasswordResetToken {
  /**
   * Create a new password reset token
   */
  static create(userId, expiresInHours = 1) {
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + expiresInHours);

    const stmt = db.prepare(`
      INSERT INTO password_reset_tokens (user_id, token, expires_at)
      VALUES (?, ?, ?)
    `);
    stmt.run(userId, token, expiresAt.toISOString());

    return token;
  }

  /**
   * Find token by token string
   */
  static findByToken(token) {
    const stmt = db.prepare(`
      SELECT prt.*, u.id as user_id, u.email, u.username
      FROM password_reset_tokens prt
      JOIN users u ON prt.user_id = u.id
      WHERE prt.token = ? AND prt.used = 0 AND prt.expires_at > datetime('now')
    `);
    return stmt.get(token);
  }

  /**
   * Mark token as used
   */
  static markAsUsed(token) {
    const stmt = db.prepare('UPDATE password_reset_tokens SET used = 1 WHERE token = ?');
    stmt.run(token);
  }

  /**
   * Delete expired tokens
   */
  static deleteExpired() {
    const stmt = db.prepare("DELETE FROM password_reset_tokens WHERE expires_at < datetime('now') OR used = 1");
    stmt.run();
  }

  /**
   * Delete all tokens for a user
   */
  static deleteByUserId(userId) {
    const stmt = db.prepare('DELETE FROM password_reset_tokens WHERE user_id = ?');
    stmt.run(userId);
  }
}

export default PasswordResetToken;


