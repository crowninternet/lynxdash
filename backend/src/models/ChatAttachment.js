import db from '../config/database.js';
import { encryptChatBinary, decryptChatBinary, encryptChatMessage, decryptChatMessage } from '../services/chatEncryption.js';
import ChatSession from './ChatSession.js';

class ChatAttachment {
  /**
   * Create a new chat attachment
   * @param {number} messageId - Chat message ID
   * @param {number} sessionId - Chat session ID
   * @param {number} senderId - User ID of sender
   * @param {string} filename - Original filename
   * @param {string} mimeType - MIME type
   * @param {number} fileSize - File size in bytes
   * @param {Buffer} fileData - Binary file data
   * @param {string} cipherKey - Chat session cipher key (hex string)
   * @returns {Object} Created attachment
   */
  static create(messageId, sessionId, senderId, filename, mimeType, fileSize, fileData, cipherKey) {
    if (!cipherKey) {
      throw new Error('Chat cipher key is required');
    }

    // Encrypt filename and mime_type using chat cipher key
    const encryptedFilename = encryptChatMessage(filename, cipherKey);
    const encryptedMimeType = encryptChatMessage(mimeType, cipherKey);
    
    if (!encryptedFilename || !encryptedMimeType) {
      throw new Error('Failed to encrypt filename or mime type');
    }

    // Encrypt binary file data using chat cipher key
    const encryptedDataHex = encryptChatBinary(fileData, cipherKey);
    if (!encryptedDataHex) {
      throw new Error('Failed to encrypt file data');
    }

    // Store hex string as UTF-8 text in BLOB (format: "iv:salt:tag:encrypted")
    const encryptedDataBuffer = Buffer.from(encryptedDataHex, 'utf8');

    const stmt = db.prepare(`
      INSERT INTO chat_attachments (chat_message_id, chat_session_id, sender_id, filename, mime_type, file_size, encrypted_data)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const result = stmt.run(messageId, sessionId, senderId, encryptedFilename, encryptedMimeType, fileSize, encryptedDataBuffer);
    
    return {
      id: result.lastInsertRowid,
      chat_message_id: messageId,
      chat_session_id: sessionId,
      sender_id: senderId,
      filename: filename,
      mime_type: mimeType,
      file_size: fileSize,
      downloaded_by_recipient: 0,
      downloaded_at: null,
      created_at: new Date().toISOString()
    };
  }

  /**
   * Find attachment by message ID (returns metadata only, not binary data)
   * @param {number} messageId - Chat message ID
   * @param {number} sessionId - Chat session ID
   * @param {number} userId - User ID (to verify participation and get cipher key)
   * @returns {Object|null} Attachment metadata or null
   */
  static findByMessageId(messageId, sessionId, userId) {
    // Verify user is a participant and get cipher key
    const cipherKey = ChatSession.getCipherKeyForUser(sessionId, userId);
    if (!cipherKey) {
      throw new Error('User is not a participant in this chat session or cipher key not found');
    }

    const stmt = db.prepare(`
      SELECT id, chat_message_id, chat_session_id, sender_id, filename, mime_type, file_size, 
             downloaded_by_recipient, downloaded_at, created_at
      FROM chat_attachments
      WHERE chat_message_id = ? AND chat_session_id = ?
    `);
    
    const attachment = stmt.get(messageId, sessionId);
    if (!attachment) {
      return null;
    }

    // Decrypt filename and mime_type
    const decryptedFilename = decryptChatMessage(attachment.filename, cipherKey);
    const decryptedMimeType = decryptChatMessage(attachment.mime_type, cipherKey);
    
    if (!decryptedFilename || !decryptedMimeType) {
      throw new Error('Failed to decrypt filename or mime type');
    }

    return {
      id: attachment.id,
      chat_message_id: attachment.chat_message_id,
      chat_session_id: attachment.chat_session_id,
      sender_id: attachment.sender_id,
      filename: decryptedFilename,
      mime_type: decryptedMimeType,
      file_size: attachment.file_size,
      downloaded_by_recipient: attachment.downloaded_by_recipient === 1,
      downloaded_at: attachment.downloaded_at,
      created_at: attachment.created_at
    };
  }

  /**
   * Find attachment by ID with decrypted binary data
   * @param {number} id - Attachment ID
   * @param {number} sessionId - Chat session ID
   * @param {number} userId - User ID (to verify participation and get cipher key)
   * @returns {Object|null} Attachment with decrypted binary data or null
   */
  static findByIdDecrypted(id, sessionId, userId) {
    // Verify user is a participant and get cipher key
    const cipherKey = ChatSession.getCipherKeyForUser(sessionId, userId);
    if (!cipherKey) {
      throw new Error('User is not a participant in this chat session or cipher key not found');
    }

    const stmt = db.prepare(`
      SELECT id, chat_message_id, chat_session_id, sender_id, filename, mime_type, file_size, 
             encrypted_data, downloaded_by_recipient, downloaded_at, created_at
      FROM chat_attachments
      WHERE id = ? AND chat_session_id = ?
    `);
    
    const attachment = stmt.get(id, sessionId);
    if (!attachment) {
      return null;
    }

    // Decrypt filename and mime_type
    const decryptedFilename = decryptChatMessage(attachment.filename, cipherKey);
    const decryptedMimeType = decryptChatMessage(attachment.mime_type, cipherKey);
    
    if (!decryptedFilename || !decryptedMimeType) {
      throw new Error('Failed to decrypt filename or mime type');
    }

    // Read hex string from BLOB as UTF-8 text and decrypt (format: "iv:salt:tag:encrypted")
    const encryptedDataHex = attachment.encrypted_data.toString('utf8');
    const decryptedData = decryptChatBinary(encryptedDataHex, cipherKey);
    
    if (!decryptedData) {
      throw new Error('Failed to decrypt file data');
    }

    return {
      id: attachment.id,
      chat_message_id: attachment.chat_message_id,
      chat_session_id: attachment.chat_session_id,
      sender_id: attachment.sender_id,
      filename: decryptedFilename,
      mime_type: decryptedMimeType,
      file_size: attachment.file_size,
      data: decryptedData,
      downloaded_by_recipient: attachment.downloaded_by_recipient === 1,
      downloaded_at: attachment.downloaded_at,
      created_at: attachment.created_at
    };
  }

  /**
   * Mark attachment as downloaded by recipient
   * @param {number} id - Attachment ID
   * @param {number} sessionId - Chat session ID
   * @returns {boolean} True if updated, false if not found
   */
  static markAsDownloaded(id, sessionId) {
    const stmt = db.prepare(`
      UPDATE chat_attachments
      SET downloaded_by_recipient = 1, downloaded_at = CURRENT_TIMESTAMP
      WHERE id = ? AND chat_session_id = ?
    `);
    const result = stmt.run(id, sessionId);
    return result.changes > 0;
  }

  /**
   * Delete attachment by ID
   * @param {number} id - Attachment ID
   * @param {number} sessionId - Chat session ID
   * @returns {boolean} True if deleted, false if not found
   */
  static delete(id, sessionId) {
    const stmt = db.prepare('DELETE FROM chat_attachments WHERE id = ? AND chat_session_id = ?');
    const result = stmt.run(id, sessionId);
    return result.changes > 0;
  }

  /**
   * Delete all attachments for a message
   * @param {number} messageId - Chat message ID
   * @param {number} sessionId - Chat session ID
   * @returns {number} Number of attachments deleted
   */
  static deleteByMessageId(messageId, sessionId) {
    const stmt = db.prepare('DELETE FROM chat_attachments WHERE chat_message_id = ? AND chat_session_id = ?');
    const result = stmt.run(messageId, sessionId);
    return result.changes;
  }

  /**
   * Check if message has an attachment
   * @param {number} messageId - Chat message ID
   * @param {number} sessionId - Chat session ID
   * @returns {boolean} True if message has attachment
   */
  static hasAttachment(messageId, sessionId) {
    const stmt = db.prepare('SELECT COUNT(*) as count FROM chat_attachments WHERE chat_message_id = ? AND chat_session_id = ?');
    const result = stmt.get(messageId, sessionId);
    return result.count > 0;
  }
}

export default ChatAttachment;


