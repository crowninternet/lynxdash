import db from '../config/database.js';
import { encryptBinary, decryptBinary, encryptNote, decryptNote, decrypt } from '../utils/encryption.js';

class NoteAttachment {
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

  /**
   * Create a new note attachment
   * @param {number} noteId - Note ID
   * @param {number} userId - User ID
   * @param {string} filename - Original filename
   * @param {string} mimeType - MIME type
   * @param {number} fileSize - File size in bytes
   * @param {Buffer} fileData - Binary file data
   * @returns {Object} Created attachment
   */
  static create(noteId, userId, filename, mimeType, fileSize, fileData) {
    const masterKey = this.getUserMasterKey(userId);
    if (!masterKey) {
      throw new Error('User master cipher key not found. Please set your cipher key in user settings.');
    }

    // Encrypt filename and mime_type
    const encryptedFilename = encryptNote(filename, masterKey);
    const encryptedMimeType = encryptNote(mimeType, masterKey);

    // Encrypt binary file data
    const encryptedDataHex = encryptBinary(fileData, masterKey);
    if (!encryptedDataHex) {
      throw new Error('Failed to encrypt file data');
    }

    // Store hex string as UTF-8 text in BLOB (format: "iv:salt:tag:encrypted")
    const encryptedDataBuffer = Buffer.from(encryptedDataHex, 'utf8');

    const stmt = db.prepare(`
      INSERT INTO note_attachments (note_id, user_id, filename, mime_type, file_size, encrypted_data)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const result = stmt.run(noteId, userId, encryptedFilename, encryptedMimeType, fileSize, encryptedDataBuffer);
    
    return {
      id: result.lastInsertRowid,
      note_id: noteId,
      user_id: userId,
      filename: filename,
      mime_type: mimeType,
      file_size: fileSize,
      created_at: new Date().toISOString()
    };
  }

  /**
   * Find attachment by note ID (returns metadata only, not binary data)
   * @param {number} noteId - Note ID
   * @param {number} userId - User ID
   * @returns {Object|null} Attachment metadata or null
   */
  static findByNoteId(noteId, userId) {
    const stmt = db.prepare(`
      SELECT id, note_id, user_id, filename, mime_type, file_size, created_at
      FROM note_attachments
      WHERE note_id = ? AND user_id = ?
    `);
    
    const attachment = stmt.get(noteId, userId);
    if (!attachment) {
      return null;
    }

    const masterKey = this.getUserMasterKey(userId);
    if (!masterKey) {
      throw new Error('User master cipher key not found. Please set your cipher key in user settings.');
    }

    // Decrypt filename and mime_type
    const decryptedFilename = decryptNote(attachment.filename, masterKey);
    const decryptedMimeType = decryptNote(attachment.mime_type, masterKey);

    return {
      id: attachment.id,
      note_id: attachment.note_id,
      user_id: attachment.user_id,
      filename: decryptedFilename,
      mime_type: decryptedMimeType,
      file_size: attachment.file_size,
      created_at: attachment.created_at
    };
  }

  /**
   * Find attachment by ID with decrypted binary data
   * @param {number} id - Attachment ID
   * @param {number} userId - User ID
   * @returns {Object|null} Attachment with decrypted binary data or null
   */
  static findByIdDecrypted(id, userId) {
    const stmt = db.prepare(`
      SELECT id, note_id, user_id, filename, mime_type, file_size, encrypted_data, created_at
      FROM note_attachments
      WHERE id = ? AND user_id = ?
    `);
    
    const attachment = stmt.get(id, userId);
    if (!attachment) {
      return null;
    }

    const masterKey = this.getUserMasterKey(userId);
    if (!masterKey) {
      throw new Error('User master cipher key not found. Please set your cipher key in user settings.');
    }

    // Decrypt filename and mime_type
    const decryptedFilename = decryptNote(attachment.filename, masterKey);
    const decryptedMimeType = decryptNote(attachment.mime_type, masterKey);

    // Read hex string from BLOB as UTF-8 text and decrypt (format: "iv:salt:tag:encrypted")
    const encryptedDataHex = attachment.encrypted_data.toString('utf8');
    const decryptedData = decryptBinary(encryptedDataHex, masterKey);
    
    if (!decryptedData) {
      throw new Error('Failed to decrypt file data');
    }

    return {
      id: attachment.id,
      note_id: attachment.note_id,
      user_id: attachment.user_id,
      filename: decryptedFilename,
      mime_type: decryptedMimeType,
      file_size: attachment.file_size,
      data: decryptedData,
      created_at: attachment.created_at
    };
  }

  /**
   * Delete attachment by ID
   * @param {number} id - Attachment ID
   * @param {number} userId - User ID
   * @returns {boolean} True if deleted, false if not found
   */
  static delete(id, userId) {
    const stmt = db.prepare('DELETE FROM note_attachments WHERE id = ? AND user_id = ?');
    const result = stmt.run(id, userId);
    return result.changes > 0;
  }

  /**
   * Delete all attachments for a note
   * @param {number} noteId - Note ID
   * @param {number} userId - User ID
   * @returns {number} Number of attachments deleted
   */
  static deleteByNoteId(noteId, userId) {
    const stmt = db.prepare('DELETE FROM note_attachments WHERE note_id = ? AND user_id = ?');
    const result = stmt.run(noteId, userId);
    return result.changes;
  }

  /**
   * Check if note has an attachment
   * @param {number} noteId - Note ID
   * @param {number} userId - User ID
   * @returns {boolean} True if note has attachment
   */
  static hasAttachment(noteId, userId) {
    const stmt = db.prepare('SELECT COUNT(*) as count FROM note_attachments WHERE note_id = ? AND user_id = ?');
    const result = stmt.get(noteId, userId);
    return result.count > 0;
  }
}

export default NoteAttachment;

