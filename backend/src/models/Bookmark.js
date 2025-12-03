import db from '../config/database.js';

class Bookmark {
  static findAllByUserId(userId, categoryId = null, favoritesOnly = false) {
    let query = 'SELECT * FROM bookmarks WHERE user_id = ?';
    const params = [userId];

    if (favoritesOnly) {
      query += ' AND is_favorite = 1';
    } else if (categoryId !== null) {
      query += ' AND category_id = ?';
      params.push(categoryId);
    }

    // Sort: manually ordered bookmarks first (by order_index), then alphabetically by title (case-insensitive)
    // Only bookmarks with order_index > 0 are considered manually ordered
    // Bookmarks with order_index IS NULL or order_index = 0 sort alphabetically
    // Use UPPER(title) for case-insensitive alphabetical sorting
    query += ' ORDER BY CASE WHEN order_index IS NULL OR order_index = 0 THEN 1 ELSE 0 END, order_index ASC, UPPER(title) ASC';
    const stmt = db.prepare(query);
    return stmt.all(...params);
  }

  static findById(id, userId) {
    const stmt = db.prepare('SELECT * FROM bookmarks WHERE id = ? AND user_id = ?');
    return stmt.get(id, userId);
  }

  static search(userId, searchTerm) {
    const stmt = db.prepare(`
      SELECT * FROM bookmarks 
      WHERE user_id = ? 
      AND (title LIKE ? OR url LIKE ? OR description LIKE ?)
      ORDER BY CASE WHEN order_index IS NULL OR order_index = 0 THEN 1 ELSE 0 END, order_index ASC, UPPER(title) ASC
    `);
    const searchPattern = `%${searchTerm}%`;
    return stmt.all(userId, searchPattern, searchPattern, searchPattern);
  }

  static create(userId, categoryId, title, url, iconUrl = null, description = null) {
    // Set order_index to NULL so new bookmarks sort alphabetically by default
    // Only set explicit order_index when bookmarks are manually reordered
    const stmt = db.prepare(`
      INSERT INTO bookmarks (user_id, category_id, title, url, icon_url, description, order_index) 
      VALUES (?, ?, ?, ?, ?, ?, NULL)
    `);
    const result = stmt.run(userId, categoryId, title, url, iconUrl, description);
    return this.findById(result.lastInsertRowid, userId);
  }

  static update(id, userId, updates) {
    const allowedFields = ['title', 'url', 'icon_url', 'description', 'category_id', 'order_index', 'is_favorite'];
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

    // Always update updated_at
    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id, userId);

    const stmt = db.prepare(`UPDATE bookmarks SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`);
    stmt.run(...values);
    return this.findById(id, userId);
  }

  static delete(id, userId) {
    const stmt = db.prepare('DELETE FROM bookmarks WHERE id = ? AND user_id = ?');
    return stmt.run(id, userId);
  }

  static updateOrder(bookmarks) {
    const stmt = db.prepare('UPDATE bookmarks SET order_index = ? WHERE id = ? AND user_id = ?');
    const updateMany = db.transaction((items) => {
      for (const item of items) {
        stmt.run(item.order_index, item.id, item.user_id);
      }
    });
    updateMany(bookmarks);
  }
}

export default Bookmark;

