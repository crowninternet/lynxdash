import db from '../config/database.js';

class NoteCategory {
  static findAllByUserId(userId) {
    const stmt = db.prepare('SELECT * FROM note_categories WHERE user_id = ? ORDER BY order_index ASC, created_at ASC');
    return stmt.all(userId);
  }

  static findById(id, userId) {
    const stmt = db.prepare('SELECT * FROM note_categories WHERE id = ? AND user_id = ?');
    return stmt.get(id, userId);
  }

  static create(userId, name, color = '#3B82F6', icon = 'folder') {
    // Get max order_index for this user
    const maxStmt = db.prepare('SELECT MAX(order_index) as max_order FROM note_categories WHERE user_id = ?');
    const maxResult = maxStmt.get(userId);
    const orderIndex = (maxResult?.max_order ?? -1) + 1;

    const stmt = db.prepare('INSERT INTO note_categories (user_id, name, color, icon, order_index) VALUES (?, ?, ?, ?, ?)');
    const result = stmt.run(userId, name, color, icon, orderIndex);
    return this.findById(result.lastInsertRowid, userId);
  }

  static update(id, userId, updates) {
    const allowedFields = ['name', 'color', 'icon', 'order_index'];
    const fields = [];
    const values = [];

    Object.keys(updates).forEach(key => {
      if (allowedFields.includes(key)) {
        fields.push(`${key} = ?`);
        values.push(updates[key]);
      }
    });

    if (fields.length === 0) {
      return this.findById(id, userId);
    }

    values.push(id, userId);
    const stmt = db.prepare(`UPDATE note_categories SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`);
    stmt.run(...values);
    return this.findById(id, userId);
  }

  static delete(id, userId) {
    const stmt = db.prepare('DELETE FROM note_categories WHERE id = ? AND user_id = ?');
    return stmt.run(id, userId);
  }

  static updateOrder(categories) {
    const stmt = db.prepare('UPDATE note_categories SET order_index = ? WHERE id = ? AND user_id = ?');
    const updateMany = db.transaction((items) => {
      for (const item of items) {
        stmt.run(item.order_index, item.id, item.user_id);
      }
    });
    updateMany(categories);
  }
}

export default NoteCategory;






