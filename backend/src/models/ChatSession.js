import db from '../config/database.js';
import { generateChatCipherKey, encryptCipherKeyForStorage, decryptCipherKeyFromStorage } from '../services/chatEncryption.js';
import User from './User.js';

class ChatSession {
  /**
   * Create a new chat session
   * @param {number} initiatorId - User ID of the person initiating the chat
   * @param {number} recipientId - User ID of the recipient
   * @returns {Object} - Created chat session with participants
   */
  static create(initiatorId, recipientId) {
    // Generate disposable cipher key for this session
    const cipherKey = generateChatCipherKey();
    const encryptedCipherKey = encryptCipherKeyForStorage(cipherKey);
    
    if (!encryptedCipherKey) {
      throw new Error('Failed to encrypt cipher key');
    }
    
    // Create chat session
    const sessionStmt = db.prepare(`
      INSERT INTO chat_sessions (initiator_id, cipher_key_encrypted, status)
      VALUES (?, ?, 'pending')
    `);
    const sessionResult = sessionStmt.run(initiatorId, encryptedCipherKey);
    const sessionId = sessionResult.lastInsertRowid;
    
    // Encrypt cipher key for each participant (using their user-specific encryption)
    // For now, we'll use the same encrypted key for both, but in a real system,
    // you might want to encrypt it differently for each user
    const initiatorEncrypted = encryptCipherKeyForStorage(cipherKey);
    const recipientEncrypted = encryptCipherKeyForStorage(cipherKey);
    
    // Add participants
    const participantStmt = db.prepare(`
      INSERT INTO chat_participants (chat_session_id, user_id, cipher_key_encrypted)
      VALUES (?, ?, ?)
    `);
    
    participantStmt.run(sessionId, initiatorId, initiatorEncrypted);
    participantStmt.run(sessionId, recipientId, recipientEncrypted);
    
    return this.findById(sessionId);
  }
  
  /**
   * Find chat session by ID
   * @param {number} sessionId - Chat session ID
   * @returns {Object|null} - Chat session or null
   */
  static findById(sessionId) {
    const stmt = db.prepare(`
      SELECT id, initiator_id, cipher_key_encrypted, status, created_at, updated_at
      FROM chat_sessions
      WHERE id = ?
    `);
    return stmt.get(sessionId);
  }
  
  /**
   * Get chat session with participants
   * @param {number} sessionId - Chat session ID
   * @returns {Object|null} - Chat session with participants array
   */
  static findByIdWithParticipants(sessionId) {
    const session = this.findById(sessionId);
    if (!session) return null;
    
    const participantsStmt = db.prepare(`
      SELECT cp.id, cp.user_id, cp.cipher_key_encrypted, cp.joined_at, 
             cp.cipher_key_acknowledged, cp.last_read_at,
             u.username, u.email
      FROM chat_participants cp
      JOIN users u ON cp.user_id = u.id
      WHERE cp.chat_session_id = ?
    `);
    const participants = participantsStmt.all(sessionId);
    
    return {
      ...session,
      participants
    };
  }
  
  /**
   * Get all chat sessions for a user
   * @param {number} userId - User ID
   * @returns {Array} - Array of chat sessions
   */
  static findByUserId(userId) {
    const stmt = db.prepare(`
      SELECT DISTINCT cs.id, cs.initiator_id, cs.status, cs.created_at, cs.updated_at,
             u1.username as initiator_username,
             u2.id as other_user_id, u2.username as other_username
      FROM chat_sessions cs
      JOIN chat_participants cp1 ON cs.id = cp1.chat_session_id
      JOIN chat_participants cp2 ON cs.id = cp2.chat_session_id
      JOIN users u1 ON cs.initiator_id = u1.id
      JOIN users u2 ON (cp2.user_id = u2.id AND cp2.user_id != ?)
      WHERE cp1.user_id = ?
        AND cs.status != 'closed'
      ORDER BY cs.updated_at DESC
    `);
    return stmt.all(userId, userId);
  }
  
  /**
   * Get active chat sessions for a user
   * @param {number} userId - User ID
   * @returns {Array} - Array of active chat sessions
   */
  static findActiveByUserId(userId) {
    const stmt = db.prepare(`
      SELECT DISTINCT cs.id, cs.initiator_id, cs.status, cs.created_at, cs.updated_at,
             u1.username as initiator_username,
             u2.id as other_user_id, u2.username as other_username
      FROM chat_sessions cs
      JOIN chat_participants cp1 ON cs.id = cp1.chat_session_id
      JOIN chat_participants cp2 ON cs.id = cp2.chat_session_id
      JOIN users u1 ON cs.initiator_id = u1.id
      JOIN users u2 ON (cp2.user_id = u2.id AND cp2.user_id != ?)
      WHERE cp1.user_id = ? AND cs.status = 'active'
      ORDER BY cs.updated_at DESC
    `);
    return stmt.all(userId, userId);
  }
  
  /**
   * Join a chat session (mark as active)
   * @param {number} sessionId - Chat session ID
   * @param {number} userId - User ID joining
   * @returns {Object|null} - Updated chat session or null
   */
  static join(sessionId, userId) {
    // Verify user is a participant
    const participantStmt = db.prepare(`
      SELECT id FROM chat_participants
      WHERE chat_session_id = ? AND user_id = ?
    `);
    const participant = participantStmt.get(sessionId, userId);
    
    if (!participant) {
      return null;
    }
    
    // Update session status to active
    const updateStmt = db.prepare(`
      UPDATE chat_sessions
      SET status = 'active', updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);
    updateStmt.run(sessionId);
    
    return this.findById(sessionId);
  }
  
  /**
   * Get cipher key for a participant
   * @param {number} sessionId - Chat session ID
   * @param {number} userId - User ID
   * @returns {string|null} - Decrypted cipher key or null
   */
  static getCipherKeyForUser(sessionId, userId) {
    const stmt = db.prepare(`
      SELECT cipher_key_encrypted
      FROM chat_participants
      WHERE chat_session_id = ? AND user_id = ?
    `);
    const result = stmt.get(sessionId, userId);
    
    if (!result || !result.cipher_key_encrypted) {
      return null;
    }
    
    return decryptCipherKeyFromStorage(result.cipher_key_encrypted);
  }
  
  /**
   * Reset cipher key for a session (requires both participants to acknowledge)
   * @param {number} sessionId - Chat session ID
   * @param {number} userId - User ID requesting reset
   * @returns {Object} - Status object with newCipherKey and acknowledgmentRequired
   */
  static resetCipherKey(sessionId, userId) {
    // Verify user is a participant
    const participantStmt = db.prepare(`
      SELECT id FROM chat_participants
      WHERE chat_session_id = ? AND user_id = ?
    `);
    const participant = participantStmt.get(sessionId, userId);
    
    if (!participant) {
      throw new Error('User is not a participant in this chat session');
    }
    
    // Generate new cipher key
    const newCipherKey = generateChatCipherKey();
    const encryptedNewKey = encryptCipherKeyForStorage(newCipherKey);
    
    // Update session cipher key
    const updateSessionStmt = db.prepare(`
      UPDATE chat_sessions
      SET cipher_key_encrypted = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);
    updateSessionStmt.run(encryptedNewKey, sessionId);
    
    // Update all participants' cipher keys and reset acknowledgment
    const updateParticipantsStmt = db.prepare(`
      UPDATE chat_participants
      SET cipher_key_encrypted = ?, cipher_key_acknowledged = 0
      WHERE chat_session_id = ?
    `);
    updateParticipantsStmt.run(encryptedNewKey, sessionId);
    
    // Mark requesting user as acknowledged
    const acknowledgeStmt = db.prepare(`
      UPDATE chat_participants
      SET cipher_key_acknowledged = 1
      WHERE chat_session_id = ? AND user_id = ?
    `);
    acknowledgeStmt.run(sessionId, userId);
    
    // Check if all participants have acknowledged
    const checkStmt = db.prepare(`
      SELECT COUNT(*) as total, SUM(cipher_key_acknowledged) as acknowledged
      FROM chat_participants
      WHERE chat_session_id = ?
    `);
    const check = checkStmt.get(sessionId);
    
    return {
      newCipherKey: decryptCipherKeyFromStorage(encryptedNewKey),
      allAcknowledged: check.acknowledged === check.total
    };
  }
  
  /**
   * Acknowledge cipher key reset
   * @param {number} sessionId - Chat session ID
   * @param {number} userId - User ID acknowledging
   * @returns {boolean} - True if all participants have now acknowledged
   */
  static acknowledgeCipherKeyReset(sessionId, userId) {
    // Verify user is a participant
    const participantStmt = db.prepare(`
      SELECT id FROM chat_participants
      WHERE chat_session_id = ? AND user_id = ?
    `);
    const participant = participantStmt.get(sessionId, userId);
    
    if (!participant) {
      throw new Error('User is not a participant in this chat session');
    }
    
    // Mark user as acknowledged
    const acknowledgeStmt = db.prepare(`
      UPDATE chat_participants
      SET cipher_key_acknowledged = 1
      WHERE chat_session_id = ? AND user_id = ?
    `);
    acknowledgeStmt.run(sessionId, userId);
    
    // Check if all participants have acknowledged
    const checkStmt = db.prepare(`
      SELECT COUNT(*) as total, SUM(cipher_key_acknowledged) as acknowledged
      FROM chat_participants
      WHERE chat_session_id = ?
    `);
    const check = checkStmt.get(sessionId);
    
    return check.acknowledged === check.total;
  }
  
  /**
   * Terminate a chat session (completely removes it for all participants)
   * @param {number} sessionId - Chat session ID
   * @param {number} userId - User ID terminating the session
   * @returns {Object|null} Object with success flag and otherParticipantIds array, or null if not found
   */
  static close(sessionId, userId) {
    // Get session with participants to find other users
    const session = this.findByIdWithParticipants(sessionId);
    if (!session) {
      return null;
    }
    
    // Verify user is a participant
    const isParticipant = session.participants.some(p => p.user_id === userId);
    if (!isParticipant) {
      return null;
    }
    
    // Get other participant IDs (to notify them)
    const otherParticipantIds = session.participants
      .filter(p => p.user_id !== userId)
      .map(p => p.user_id);
    
    // Delete all messages first (completely discard chat data)
    const deleteMessagesStmt = db.prepare('DELETE FROM chat_messages WHERE chat_session_id = ?');
    const messagesDeleted = deleteMessagesStmt.run(sessionId);
    
    // Delete all participants
    const deleteParticipantsStmt = db.prepare('DELETE FROM chat_participants WHERE chat_session_id = ?');
    deleteParticipantsStmt.run(sessionId);
    
    // Delete the session itself (completely remove from system)
    const deleteSessionStmt = db.prepare('DELETE FROM chat_sessions WHERE id = ?');
    const result = deleteSessionStmt.run(sessionId);
    
    console.log(`[ChatSession] Terminated and deleted session ${sessionId} by user ${userId}. Messages deleted: ${messagesDeleted.changes}. Other participants: ${otherParticipantIds.join(', ')}`);
    
    return {
      success: result.changes > 0,
      otherParticipantIds
    };
  }
  
  /**
   * Delete expired chat sessions (older than 24 hours)
   * @returns {number} - Number of sessions deleted
   */
  static deleteExpired() {
    const stmt = db.prepare(`
      DELETE FROM chat_sessions
      WHERE created_at < datetime('now', '-24 hours')
    `);
    const result = stmt.run();
    return result.changes;
  }
}

export default ChatSession;

