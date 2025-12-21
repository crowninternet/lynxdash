import db from '../config/database.js';
import { encryptChatMessage, decryptChatMessage } from '../services/chatEncryption.js';
import ChatSession from './ChatSession.js';

class ChatMessage {
  /**
   * Create a new chat message
   * @param {number} sessionId - Chat session ID
   * @param {number} senderId - User ID of sender
   * @param {string} message - Plain text message
   * @param {string} cipherKey - Chat session cipher key
   * @returns {Object} - Created message
   */
  static create(sessionId, senderId, message, cipherKey) {
    // Encrypt message
    const encryptedMessage = encryptChatMessage(message, cipherKey);
    if (!encryptedMessage) {
      throw new Error('Failed to encrypt message');
    }
    
    // Get next message order - only count messages that still exist in this session
    const orderStmt = db.prepare(`
      SELECT COALESCE(MAX(message_order), 0) + 1 as next_order,
             COUNT(*) as total_messages
      FROM chat_messages
      WHERE chat_session_id = ?
    `);
    const orderResult = orderStmt.get(sessionId);
    const messageOrder = orderResult.next_order;
    const totalMessages = orderResult.total_messages || 0;
    
    console.log(`[ChatMessage] Creating message for session ${sessionId}: new order=${messageOrder}, existing messages=${totalMessages}`);
    
    // Insert message
    const stmt = db.prepare(`
      INSERT INTO chat_messages (chat_session_id, sender_id, message_encrypted, message_order)
      VALUES (?, ?, ?, ?)
    `);
    const result = stmt.run(sessionId, senderId, encryptedMessage, messageOrder);
    
    // Update session updated_at
    const updateSessionStmt = db.prepare(`
      UPDATE chat_sessions
      SET updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);
    updateSessionStmt.run(sessionId);
    
    const createdMessage = this.findById(result.lastInsertRowid);
    console.log(`[ChatMessage] Created message ${createdMessage.id} with order ${createdMessage.message_order} for session ${sessionId}`);
    
    return createdMessage;
  }
  
  /**
   * Find message by ID
   * @param {number} messageId - Message ID
   * @returns {Object|null} - Message or null
   */
  static findById(messageId) {
    const stmt = db.prepare(`
      SELECT id, chat_session_id, sender_id, message_encrypted, message_order,
             is_read, read_at, created_at
      FROM chat_messages
      WHERE id = ?
    `);
    return stmt.get(messageId);
  }
  
  /**
   * Get unread messages for a chat session
   * @param {number} sessionId - Chat session ID
   * @param {number} userId - User ID (to exclude own messages)
   * @param {string} cipherKey - Chat session cipher key
   * @returns {Array} - Array of decrypted messages
   */
  static getUnreadMessages(sessionId, userId, cipherKey) {
    const stmt = db.prepare(`
      SELECT id, chat_session_id, sender_id, message_encrypted, message_order,
             is_read, read_at, created_at
      FROM chat_messages
      WHERE chat_session_id = ? AND sender_id != ? AND is_read = 0
      ORDER BY message_order ASC
    `);
    const messages = stmt.all(sessionId, userId);
    
    // Decrypt messages
    return messages.map(msg => {
      const decrypted = decryptChatMessage(msg.message_encrypted, cipherKey);
      return {
        ...msg,
        message: decrypted,
        message_encrypted: undefined // Remove encrypted version
      };
    });
  }
  
  /**
   * Get all messages for a chat session (for initial load)
   * @param {number} sessionId - Chat session ID
   * @param {string} cipherKey - Chat session cipher key
   * @returns {Array} - Array of decrypted messages
   */
  static getAllMessages(sessionId, cipherKey) {
    // Use a transaction to ensure we get a consistent snapshot
    const messages = db.transaction(() => {
      const stmt = db.prepare(`
        SELECT id, chat_session_id, sender_id, message_encrypted, message_order,
               is_read, read_at, created_at
        FROM chat_messages
        WHERE chat_session_id = ?
        ORDER BY message_order ASC
      `);
      return stmt.all(sessionId);
    })();
    
    console.log(`[ChatMessage] getAllMessages for session ${sessionId}: Found ${messages.length} messages in database`);
    if (messages.length > 0) {
      messages.forEach(msg => {
        console.log(`[ChatMessage] Message ${msg.id}: order=${msg.message_order}, sender_id=${msg.sender_id}, created=${msg.created_at}`);
      });
    } else {
      console.log(`[ChatMessage] WARNING: No messages found for session ${sessionId}`);
    }
    
    // Decrypt messages
    const decryptedMessages = messages.map(msg => {
      const decrypted = decryptChatMessage(msg.message_encrypted, cipherKey);
      if (!decrypted) {
        console.error(`[ChatMessage] Failed to decrypt message ${msg.id} for session ${sessionId}`);
      }
      return {
        ...msg,
        message: decrypted,
        message_encrypted: undefined // Remove encrypted version
      };
    }).filter(msg => msg.message !== null && msg.message !== undefined); // Filter out failed decryptions
    
    console.log(`[ChatMessage] Returning ${decryptedMessages.length} decrypted messages for session ${sessionId}`);
    return decryptedMessages;
  }
  
  /**
   * Mark message as read by a user
   * Messages are now deleted automatically when 2+ new messages arrive (not based on read status)
   * @param {number} messageId - Message ID
   * @param {number} userId - User ID reading the message
   * @returns {Object} - { success: boolean }
   */
  static markAsReadAndDelete(messageId, userId) {
    // Verify message exists and user is participant
    const message = this.findById(messageId);
    if (!message) {
      return { success: false };
    }
    
    // Verify user is a participant in the session
    const participantStmt = db.prepare(`
      SELECT id FROM chat_participants
      WHERE chat_session_id = ? AND user_id = ?
    `);
    const participant = participantStmt.get(message.chat_session_id, userId);
    
    if (!participant) {
      return { success: false };
    }
    
    // Mark as read by this user
    const markReadStmt = db.prepare(`
      UPDATE chat_messages
      SET is_read = 1, read_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);
    markReadStmt.run(messageId);
    
    // Update participant's last_read_at
    const updateParticipantStmt = db.prepare(`
      UPDATE chat_participants
      SET last_read_at = CURRENT_TIMESTAMP
      WHERE chat_session_id = ? AND user_id = ?
    `);
    updateParticipantStmt.run(message.chat_session_id, userId);
    
    // Messages are now deleted automatically when new messages arrive (2+ positions behind)
    // No need to check for deletion here
    
    return {
      success: true
    };
  }

  /**
   * Delete messages that are 2+ positions behind the latest message
   * When a new message is created, delete messages that are at least 2 positions behind
   * @param {number} sessionId - Chat session ID
   * @param {number} currentMessageOrder - The order of the message just created
   * @returns {Array<number>} - Array of deleted message IDs
   */
  static deleteOldMessages(sessionId, currentMessageOrder) {
    // Delete only the message that is exactly 4 positions behind the current message
    // If current message is order N, delete only the message with order = N-4
    // This ensures each message stays until 4 additional messages have been received
    // IMPORTANT: Deletion is based purely on message_order, NOT on sender_id
    // Both participants must see identical message lists
    
    // Get all current messages first to verify state
    const allMessagesStmt = db.prepare(`
      SELECT id, sender_id, message_order FROM chat_messages
      WHERE chat_session_id = ?
      ORDER BY message_order ASC
    `);
    const allMessages = allMessagesStmt.all(sessionId);
    console.log(`[ChatMessage] deleteOldMessages: Session ${sessionId} has ${allMessages.length} messages before deletion check (current order: ${currentMessageOrder})`);
    allMessages.forEach(msg => {
      console.log(`[ChatMessage]   - Message ${msg.id}: order=${msg.message_order}, sender_id=${msg.sender_id}`);
    });
    
    // CRITICAL: Only delete if we have at least 5 messages (current + 4 previous)
    // This ensures messages stay visible until 4 additional messages arrive
    if (allMessages.length < 5) {
      console.log(`[ChatMessage] deleteOldMessages: Only ${allMessages.length} messages exist, need at least 5. No deletion.`);
      return [];
    }
    
    const messageOrderToDelete = currentMessageOrder - 4;
    
    if (messageOrderToDelete <= 0) {
      console.log(`[ChatMessage] deleteOldMessages: Order ${currentMessageOrder} - 4 = ${messageOrderToDelete} <= 0, no deletion needed`);
      return []; // Not enough messages yet (need at least 5 messages)
    }
    
    console.log(`[ChatMessage] deleteOldMessages: Checking if message with order ${messageOrderToDelete} should be deleted`);
    
    // Find the specific message to delete (exactly 4 positions behind)
    // We get the full message info including sender_id for logging
    const messagesToDeleteStmt = db.prepare(`
      SELECT id, sender_id, message_order FROM chat_messages
      WHERE chat_session_id = ?
        AND message_order = ?
    `);
    const messageToDelete = messagesToDeleteStmt.get(sessionId, messageOrderToDelete);
    
    if (!messageToDelete) {
      console.log(`[ChatMessage] deleteOldMessages: No message found with order ${messageOrderToDelete} in session ${sessionId} (may have been deleted already)`);
      return []; // Message already deleted or doesn't exist
    }
    
    console.log(`[ChatMessage] deleteOldMessages: Found message ${messageToDelete.id} with order ${messageOrderToDelete} (sender_id: ${messageToDelete.sender_id}) to delete`);
    
    // CRITICAL CHECK: Ensure we're not deleting the message that was just created
    if (messageToDelete.message_order >= currentMessageOrder) {
      console.error(`[ChatMessage] ERROR: Attempted to delete message ${messageToDelete.id} with order ${messageToDelete.message_order} which is >= current order ${currentMessageOrder}! Aborting deletion.`);
      return [];
    }
    
    // CRITICAL CHECK: Double verify we're only deleting ONE specific message by ID
    // This prevents accidental deletion of multiple messages
    console.log(`[ChatMessage] About to delete message ${messageToDelete.id} with order ${messageToDelete.message_order} (sender_id: ${messageToDelete.sender_id})`);
    
    // Delete only this specific message by ID (regardless of who sent it)
    // Using explicit ID match to ensure we only delete the intended message
    const deleteStmt = db.prepare(`
      DELETE FROM chat_messages
      WHERE id = ? AND chat_session_id = ?
    `);
    const deleteResult = deleteStmt.run(messageToDelete.id, sessionId);
    
    if (deleteResult.changes !== 1) {
      console.error(`[ChatMessage] ERROR: Expected to delete 1 message, but ${deleteResult.changes} rows were affected!`);
    }
    
    console.log(`[ChatMessage] Deleted message ${messageToDelete.id} with order ${messageOrderToDelete} (sender_id: ${messageToDelete.sender_id}) - 4 positions behind order ${currentMessageOrder} in session ${sessionId} (rows affected: ${deleteResult.changes})`);
    
    // Verify deletion
    const verifyStmt = db.prepare(`SELECT id FROM chat_messages WHERE id = ?`);
    const verifyResult = verifyStmt.get(messageToDelete.id);
    if (verifyResult) {
      console.error(`[ChatMessage] ERROR: Message ${messageToDelete.id} was not deleted!`);
    } else {
      console.log(`[ChatMessage] Verified: Message ${messageToDelete.id} was successfully deleted`);
    }
    
    // Log remaining messages after deletion
    const remainingMessages = allMessagesStmt.all(sessionId);
    console.log(`[ChatMessage] Remaining messages after deletion: ${remainingMessages.length}`);
    remainingMessages.forEach(msg => {
      console.log(`[ChatMessage]   - Message ${msg.id}: order=${msg.message_order}, sender_id=${msg.sender_id}`);
    });
    
    return [messageToDelete.id];
  }
  
  /**
   * Delete read messages older than specified hours (cleanup job)
   * NOTE: This cleanup job is DISABLED for now because messages are deleted
   * automatically when new messages arrive (keeping only 4 most recent).
   * @param {number} hours - Hours threshold
   * @returns {number} - Number of messages deleted
   */
  static deleteOldReadMessages(hours = 1) {
    // DISABLED: Messages are now auto-deleted when new messages arrive
    // This prevents conflicts with the automatic deletion logic
    console.log(`[ChatMessage] deleteOldReadMessages called but DISABLED (using automatic deletion instead)`);
    return 0;
    
    /* DISABLED CODE:
    const stmt = db.prepare(`
      DELETE FROM chat_messages
      WHERE is_read = 1 AND read_at < datetime('now', '-' || ? || ' hours')
    `);
    const result = stmt.run(hours);
    return result.changes;
    */
  }
  
  /**
   * Delete all messages for a chat session
   * @param {number} sessionId - Chat session ID
   * @returns {number} - Number of messages deleted
   */
  static deleteBySessionId(sessionId) {
    const stmt = db.prepare(`
      DELETE FROM chat_messages
      WHERE chat_session_id = ?
    `);
    const result = stmt.run(sessionId);
    return result.changes;
  }
}

export default ChatMessage;

