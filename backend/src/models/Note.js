import db from '../config/database.js';
import { encryptNote, decryptNote, decrypt } from '../utils/encryption.js';

class Note {
  /**
   * Get user's master cipher key (decrypted)
   */
  static getUserMasterKey(userId) {
    const stmt = db.prepare('SELECT notes_cipher_key FROM users WHERE id = ?');
    const result = stmt.get(userId);
    if (!result || !result.notes_cipher_key) {
      return null;
    }
    // Decrypt the stored cipher key (it's stored encrypted using system encryption)
    return decrypt(result.notes_cipher_key);
  }

  static findAllByUserId(userId, categoryId = null, favoritesOnly = false) {
    let query = 'SELECT id, user_id, category_id, title, encrypted_content, description, icon_url, order_index, is_favorite, created_at, updated_at FROM notes WHERE user_id = ?';
    const params = [userId];

    if (favoritesOnly) {
      query += ' AND is_favorite = 1';
    } else if (categoryId !== null) {
      query += ' AND category_id = ?';
      params.push(categoryId);
    }

    // Sort: manually ordered notes first (by order_index), then alphabetically by title (case-insensitive)
    query += ' ORDER BY CASE WHEN order_index IS NULL OR order_index = 0 THEN 1 ELSE 0 END, order_index ASC, UPPER(title) ASC';
    const stmt = db.prepare(query);
    return stmt.all(...params);
  }

  static findById(id, userId) {
    const stmt = db.prepare('SELECT id, user_id, category_id, title, encrypted_content, description, icon_url, order_index, is_favorite, created_at, updated_at FROM notes WHERE id = ? AND user_id = ?');
    return stmt.get(id, userId);
  }

  /**
   * Get note with decrypted content
   */
  static findByIdDecrypted(id, userId) {
    const note = this.findById(id, userId);
    if (!note) {
      return null;
    }

    const masterKey = this.getUserMasterKey(userId);
    if (!masterKey) {
      throw new Error('User master cipher key not found');
    }

    const decryptedContent = decryptNote(note.encrypted_content, masterKey);
    if (decryptedContent === null) {
      throw new Error('Failed to decrypt note content');
    }

    return {
      ...note,
      content: decryptedContent
    };
  }

  static search(userId, searchTerm) {
    // First, search title and description (fast)
    const stmt = db.prepare(`
      SELECT id, user_id, category_id, title, encrypted_content, description, icon_url, order_index, is_favorite, created_at, updated_at FROM notes 
      WHERE user_id = ? 
      AND (title LIKE ? COLLATE NOCASE OR description LIKE ? COLLATE NOCASE)
      ORDER BY CASE WHEN order_index IS NULL OR order_index = 0 THEN 1 ELSE 0 END, order_index ASC, UPPER(title) ASC
    `);
    const searchPattern = `%${searchTerm}%`;
    const titleDescResults = stmt.all(userId, searchPattern, searchPattern);
    
    // Also search within decrypted content (slower but more comprehensive)
    const masterKey = this.getUserMasterKey(userId);
    if (!masterKey) {
      // If no cipher key, return title/description results only
      return titleDescResults;
    }
    
    // Get all user's notes to search content
    const allNotesStmt = db.prepare(`
      SELECT id, user_id, category_id, title, encrypted_content, description, icon_url, order_index, created_at, updated_at FROM notes 
      WHERE user_id = ?
      ORDER BY CASE WHEN order_index IS NULL OR order_index = 0 THEN 1 ELSE 0 END, order_index ASC, UPPER(title) ASC
    `);
    const allNotes = allNotesStmt.all(userId);
    
    const searchLower = searchTerm.toLowerCase();
    const contentResults = [];
    const titleDescIds = new Set(titleDescResults.map(n => n.id));
    
    // Search decrypted content for notes not already found
    for (const note of allNotes) {
      if (titleDescIds.has(note.id)) {
        continue; // Already found via title/description
      }
      
      try {
        const decryptedContent = decryptNote(note.encrypted_content, masterKey);
        if (decryptedContent && decryptedContent.toLowerCase().includes(searchLower)) {
          contentResults.push(note);
        }
      } catch (error) {
        // Skip notes that can't be decrypted
        console.error(`[Note.search] Error decrypting note ${note.id}:`, error.message);
      }
    }
    
    // Combine results: title/description matches first, then content matches
    return [...titleDescResults, ...contentResults];
  }

  static create(userId, categoryId, title, content, description = null, iconUrl = null) {
    const masterKey = this.getUserMasterKey(userId);
    if (!masterKey) {
      throw new Error('User master cipher key not found. Please set your cipher key in user settings.');
    }

    // Encrypt the content
    const encryptedContent = encryptNote(content, masterKey);
    if (!encryptedContent) {
      throw new Error('Failed to encrypt note content');
    }

    // Set order_index to NULL so new notes sort alphabetically by default
    const stmt = db.prepare(`
      INSERT INTO notes (user_id, category_id, title, encrypted_content, description, icon_url, order_index) 
      VALUES (?, ?, ?, ?, ?, ?, NULL)
    `);
    const result = stmt.run(userId, categoryId, title, encryptedContent, description, iconUrl);
    return this.findById(result.lastInsertRowid, userId);
  }

  static update(id, userId, updates) {
    const allowedFields = ['title', 'content', 'description', 'category_id', 'order_index', 'icon_url', 'is_favorite'];
    const fields = [];
    const values = [];

    // Handle content encryption separately
    let encryptedContent = null;
    if (updates.content !== undefined) {
      const masterKey = this.getUserMasterKey(userId);
      if (!masterKey) {
        throw new Error('User master cipher key not found. Please set your cipher key in user settings.');
      }
      encryptedContent = encryptNote(updates.content, masterKey);
      if (!encryptedContent) {
        throw new Error('Failed to encrypt note content');
      }
      fields.push('encrypted_content = ?');
      values.push(encryptedContent);
    }

    Object.keys(updates).forEach(key => {
      if (allowedFields.includes(key) && key !== 'content') {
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

    const stmt = db.prepare(`UPDATE notes SET ${fields.join(', ')} WHERE id = ? AND user_id = ?`);
    stmt.run(...values);
    return this.findById(id, userId);
  }

  static delete(id, userId) {
    const stmt = db.prepare('DELETE FROM notes WHERE id = ? AND user_id = ?');
    return stmt.run(id, userId);
  }

  static updateOrder(notes) {
    const stmt = db.prepare('UPDATE notes SET order_index = ? WHERE id = ? AND user_id = ?');
    const updateMany = db.transaction((items) => {
      for (const item of items) {
        stmt.run(item.order_index, item.id, item.user_id);
      }
    });
    updateMany(notes);
  }

  /**
   * Re-encrypt all notes for a user with a new master key
   * Used when user changes their cipher key
   */
  static reencryptAllNotes(userId, oldMasterKey, newMasterKey) {
    const notes = this.findAllByUserId(userId);
    const updateStmt = db.prepare('UPDATE notes SET encrypted_content = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?');
    
    const reencryptMany = db.transaction((noteList) => {
      for (const note of noteList) {
        // Decrypt with old key
        const decryptedContent = decryptNote(note.encrypted_content, oldMasterKey);
        if (decryptedContent === null) {
          console.error(`Failed to decrypt note ${note.id} with old key`);
          continue;
        }
        
        // Encrypt with new key
        const newEncryptedContent = encryptNote(decryptedContent, newMasterKey);
        if (!newEncryptedContent) {
          console.error(`Failed to encrypt note ${note.id} with new key`);
          continue;
        }
        
        // Update in database
        updateStmt.run(newEncryptedContent, note.id, userId);
      }
    });
    
    reencryptMany(notes);
    return notes.length;
  }
}

export default Note;

