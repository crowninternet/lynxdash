import db from '../config/database.js';

class Settings {
  static get(key) {
    const stmt = db.prepare('SELECT value, encrypted FROM global_settings WHERE key = ?');
    const result = stmt.get(key);
    return result ? result.value : null;
  }

  static set(key, value, encrypted = 0) {
    const stmt = db.prepare(`
      INSERT INTO global_settings (key, value, encrypted, updated_at)
      VALUES (?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(key) DO UPDATE SET
        value = excluded.value,
        encrypted = excluded.encrypted,
        updated_at = CURRENT_TIMESTAMP
    `);
    stmt.run(key, value, encrypted);
    return this.get(key);
  }

  static getAll() {
    const stmt = db.prepare('SELECT key, value, encrypted FROM global_settings');
    return stmt.all();
  }

  static delete(key) {
    const stmt = db.prepare('DELETE FROM global_settings WHERE key = ?');
    return stmt.run(key);
  }
}

export default Settings;


