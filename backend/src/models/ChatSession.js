import db from '../config/database.js';
import { generateChatCipherKey, encryptCipherKeyForStorage, decryptCipherKeyFromStorage } from '../services/chatEncryption.js';
import User from './User.js';
import { notifyUser } from '../utils/websocket.js';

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
             u2.id as other_user_id, u2.username as other_username,
             cp1.joined_at as user_joined_at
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
   * Get pending chat invitations for a user (where they are the recipient, not the initiator)
   * This includes both pending sessions and recently joined active sessions (within 5 minutes)
   * to show the badge even after clicking email link
   * @param {number} userId - User ID
   * @returns {Array} - Array of pending/recent chat sessions where user is the recipient
   */
  static findPendingInvitationsByUserId(userId) {
    const stmt = db.prepare(`
      SELECT DISTINCT cs.id, cs.initiator_id, cs.status, cs.created_at, cs.updated_at,
             u1.username as initiator_username, cp.joined_at
      FROM chat_sessions cs
      JOIN chat_participants cp ON cs.id = cp.chat_session_id
      JOIN users u1 ON cs.initiator_id = u1.id
      WHERE cp.user_id = ?
        AND cs.initiator_id != ?
        AND (
          cs.status = 'pending'
          OR (
            cs.status = 'active'
            AND cp.joined_at IS NOT NULL
            AND datetime(cp.joined_at) > datetime('now', '-5 minutes')
          )
        )
        AND cs.status != 'closed'
      ORDER BY cs.created_at DESC
    `);
    const result = stmt.all(userId, userId);
    console.log(`[ChatSession] findPendingInvitationsByUserId(${userId}): found ${result.length} pending/recent invitation(s)`);
    return result;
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
    
    // Update participant's joined_at timestamp to track when they actually joined
    // This helps show the badge for recently joined invitations
    const updateParticipantStmt = db.prepare(`
      UPDATE chat_participants
      SET joined_at = CURRENT_TIMESTAMP
      WHERE chat_session_id = ? AND user_id = ?
    `);
    updateParticipantStmt.run(sessionId, userId);
    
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
   * Delete inactive chat sessions (no activity for 5 minutes)
   * Also checks if sessions have active WebSocket connections
   * @param {Map} sessionConnections - Map of sessionId -> Set of WebSocket connections (optional, for checking active connections)
   * @param {boolean} onStartup - If true, terminate all sessions without active connections (not just 5+ minutes old)
   * @returns {number} - Number of sessions deleted
   */
  static deleteExpired(sessionConnections = null, onStartup = false) {
    // On startup, get ALL active sessions (not just 5+ minutes old)
    // Otherwise, only get sessions inactive for 5+ minutes
    const inactiveSessionsStmt = onStartup 
      ? db.prepare(`
          SELECT id, initiator_id, status, updated_at
          FROM chat_sessions
          WHERE status != 'closed'
        `)
      : db.prepare(`
          SELECT id, initiator_id, status, updated_at
          FROM chat_sessions
          WHERE status != 'closed'
          AND updated_at < datetime('now', '-5 minutes')
        `);
    const inactiveSessions = inactiveSessionsStmt.all();
    
    if (inactiveSessions.length === 0) {
      return 0;
    }
    
    console.log(`[ChatSession] Found ${inactiveSessions.length} inactive session(s) to check for termination`);
    
    // Terminate each inactive session (this will delete all associated data)
    let deletedCount = 0;
    for (const session of inactiveSessions) {
      try {
        // Check if session has active WebSocket connections
        // If sessionConnections is provided and session has active connections, skip termination
        if (sessionConnections && sessionConnections.has(session.id)) {
          const connections = sessionConnections.get(session.id);
          if (connections && connections.size > 0) {
            console.log(`[ChatSession] Skipping session ${session.id} - has ${connections.size} active WebSocket connection(s)`);
            continue;
          }
        }
        
        // Get session with participants to notify them
        const sessionWithParticipants = this.findByIdWithParticipants(session.id);
        if (!sessionWithParticipants) {
          // Session already deleted, skip
          continue;
        }
        
        // Use close method to properly clean up all data and notify participants
        const result = this.close(session.id, session.initiator_id);
        if (result && result.success) {
          deletedCount++;
          console.log(`[ChatSession] Auto-terminated inactive session ${session.id} (last activity: ${session.updated_at})`);
          
          // Notify all participants that the session was auto-terminated due to inactivity
          if (result.otherParticipantIds && result.otherParticipantIds.length > 0) {
            const terminationMessage = {
              type: 'chat_terminated',
              sessionId: parseInt(session.id),
              terminatedBy: 'System',
              message: 'Chat session was automatically terminated due to inactivity (no activity for 5 minutes).'
            };
            
            // Notify initiator
            notifyUser(session.initiator_id, terminationMessage);
            
            // Notify other participants
            result.otherParticipantIds.forEach(otherUserId => {
              notifyUser(otherUserId, terminationMessage);
            });
          }
        }
      } catch (error) {
        console.error(`[ChatSession] Error terminating inactive session ${session.id}:`, error);
        // Fallback: direct deletion if close fails
        try {
          const deleteStmt = db.prepare('DELETE FROM chat_sessions WHERE id = ?');
          deleteStmt.run(session.id);
          deletedCount++;
        } catch (deleteError) {
          console.error(`[ChatSession] Error deleting inactive session ${session.id}:`, deleteError);
        }
      }
    }
    
    return deletedCount;
  }

  /**
   * Terminate all active chat sessions for a user (e.g., on logout)
   * @param {number} userId - User ID
   * @returns {number} - Number of sessions terminated
   */
  static terminateAllForUser(userId) {
    // Get all active sessions for this user
    const sessionsStmt = db.prepare(`
      SELECT DISTINCT cs.id, cs.initiator_id
      FROM chat_sessions cs
      JOIN chat_participants cp ON cs.id = cp.chat_session_id
      WHERE cp.user_id = ? AND cs.status != 'closed'
    `);
    const sessions = sessionsStmt.all(userId);
    
    if (sessions.length === 0) {
      return 0;
    }
    
    console.log(`[ChatSession] Terminating ${sessions.length} active session(s) for user ${userId} (logout)`);
    
    let terminatedCount = 0;
    for (const session of sessions) {
      try {
        const result = this.close(session.id, userId);
        if (result && result.success) {
          terminatedCount++;
          console.log(`[ChatSession] Terminated session ${session.id} for user ${userId} (logout)`);
          
          // Notify other participants
          if (result.otherParticipantIds && result.otherParticipantIds.length > 0) {
            const terminationMessage = {
              type: 'chat_terminated',
              sessionId: parseInt(session.id),
              terminatedBy: 'System',
              message: 'Chat session was terminated because the other participant logged out.'
            };
            
            result.otherParticipantIds.forEach(otherUserId => {
              notifyUser(otherUserId, terminationMessage);
            });
          }
        }
      } catch (error) {
        console.error(`[ChatSession] Error terminating session ${session.id} for user ${userId}:`, error);
      }
    }
    
    return terminatedCount;
  }
}

export default ChatSession;

