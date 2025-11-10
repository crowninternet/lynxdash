import db from '../config/database.js';
import bcrypt from 'bcryptjs';

// Strong password hashing with increased rounds (12 rounds = ~300ms, good balance)
const BCRYPT_ROUNDS = 12;

class User {
  static create(username, email, password, isAdmin = false) {
    // Use async hashing for better performance and security
    const passwordHash = bcrypt.hashSync(password, BCRYPT_ROUNDS);
    const stmt = db.prepare('INSERT INTO users (username, email, password_hash, is_admin) VALUES (?, ?, ?, ?)');
    const result = stmt.run(username, email, passwordHash, isAdmin ? 1 : 0);
    return this.findById(result.lastInsertRowid);
  }

  static findById(id) {
    const stmt = db.prepare('SELECT id, username, email, dark_mode, background_image, background_opacity, zip_code, is_admin, created_at FROM users WHERE id = ?');
    return stmt.get(id);
  }

  static findByUsername(username) {
    const stmt = db.prepare('SELECT * FROM users WHERE username = ?');
    return stmt.get(username);
  }

  static findByEmail(email) {
    const stmt = db.prepare('SELECT * FROM users WHERE email = ?');
    return stmt.get(email);
  }

  static verifyPassword(user, password) {
    if (!user || !user.password_hash) {
      return false;
    }
    return bcrypt.compareSync(password, user.password_hash);
  }

  static updatePassword(userId, newPassword) {
    const passwordHash = bcrypt.hashSync(newPassword, BCRYPT_ROUNDS);
    const stmt = db.prepare('UPDATE users SET password_hash = ? WHERE id = ?');
    stmt.run(passwordHash, userId);
    return this.findById(userId);
  }

  static update(userId, updates) {
    const allowedFields = ['username', 'email', 'dark_mode', 'background_image', 'background_opacity', 'zip_code', 'is_admin'];
    const fields = [];
    const values = [];

    Object.keys(updates).forEach(key => {
      if (allowedFields.includes(key)) {
        fields.push(`${key} = ?`);
        // Convert boolean is_admin to integer
        if (key === 'is_admin') {
          values.push(updates[key] ? 1 : 0);
        } else {
          values.push(updates[key]);
        }
      }
    });

    if (fields.length === 0) {
      return this.findById(userId);
    }

    values.push(userId);
    const stmt = db.prepare(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`);
    stmt.run(...values);
    return this.findById(userId);
  }

  static getAll() {
    const stmt = db.prepare('SELECT id, username, email, dark_mode, background_image, background_opacity, zip_code, is_admin, created_at FROM users ORDER BY created_at DESC');
    return stmt.all();
  }

  static delete(userId) {
    const stmt = db.prepare('DELETE FROM users WHERE id = ?');
    stmt.run(userId);
    return true;
  }

  static validatePasswordStrength(password) {
    const errors = [];
    
    if (password.length < 8) {
      errors.push('Password must be at least 8 characters long');
    }
    if (!/[A-Z]/.test(password)) {
      errors.push('Password must contain at least one uppercase letter');
    }
    if (!/[a-z]/.test(password)) {
      errors.push('Password must contain at least one lowercase letter');
    }
    if (!/[0-9]/.test(password)) {
      errors.push('Password must contain at least one number');
    }
    if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
      errors.push('Password must contain at least one special character');
    }
    
    return {
      isValid: errors.length === 0,
      errors
    };
  }
}

export default User;

