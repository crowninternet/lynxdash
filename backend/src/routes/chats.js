import express from 'express';
import { body, validationResult } from 'express-validator';
import ChatSession from '../models/ChatSession.js';
import ChatMessage from '../models/ChatMessage.js';
import User from '../models/User.js';
import { authenticateToken } from '../middleware/auth.js';
import emailService from '../services/email.js';
import { notifyUser } from '../utils/websocket.js';
import db from '../config/database.js';
import crypto from 'crypto';

const router = express.Router();

// All routes require authentication except join by token
router.use((req, res, next) => {
  // Allow join by token without auth
  if (req.path.includes('/join-by-token')) {
    return next();
  }
  return authenticateToken(req, res, next);
});

/**
 * POST /api/chats/invite
 * Send a chat invite to another user by username or email
 */
router.post('/invite',
  [
    body('identifier').notEmpty().withMessage('Username or email is required'),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { identifier } = req.body;
      const initiatorId = req.user.id;

      // Find recipient by username or email
      let recipient = User.findByUsername(identifier);
      if (!recipient) {
        recipient = User.findByEmail(identifier);
      }

      if (!recipient) {
        return res.status(404).json({ message: 'User not found' });
      }

      if (recipient.id === initiatorId) {
        return res.status(400).json({ message: 'Cannot invite yourself' });
      }

      // Check if recipient is suspended
      if (recipient.is_suspended === 1 || recipient.is_suspended === true) {
        return res.status(400).json({ message: 'Cannot invite suspended user' });
      }

      // Create chat session
      const session = ChatSession.create(initiatorId, recipient.id);

      // Generate join token for email
      const joinToken = crypto.randomBytes(32).toString('hex');
      // Store token in session (we'll add a join_token column or use a separate table)
      // For now, we'll include it in the response and email

      // Get initiator info
      const initiator = User.findById(initiatorId);

      const chatUrl = `${req.protocol}://${req.get('host')}/chat/${session.id}?token=${joinToken}`;
      
      // Notify recipient if they're logged in (via WebSocket)
      notifyUser(recipient.id, {
        type: 'chat_invite',
        sessionId: session.id,
        from: initiator.username,
        chatUrl
      });
      
      // Always send email as well
      try {
        await emailService.sendChatInviteEmail(
          recipient.email,
          recipient.username,
          initiator.username,
          chatUrl,
          session.id
        );
      } catch (emailError) {
        console.error('Error sending chat invite email:', emailError);
        // Continue even if email fails - user can still access via in-app notification
      }

      res.json({
        message: 'Chat invite sent successfully',
        session: {
          id: session.id,
          status: session.status,
          created_at: session.created_at
        }
      });
    } catch (error) {
      console.error('Error creating chat invite:', error);
      res.status(500).json({ message: 'Failed to create chat invite', error: error.message });
    }
  }
);

/**
 * GET /api/chats/sessions
 * Get all active chat sessions for the current user (excludes closed sessions)
 */
router.get('/sessions', async (req, res) => {
  try {
    const userId = req.user.id;
    const sessions = ChatSession.findByUserId(userId);
    // Filter out closed sessions
    const activeSessions = sessions.filter(session => session.status !== 'closed');
    res.json({ sessions: activeSessions });
  } catch (error) {
    console.error('Error fetching chat sessions:', error);
    res.status(500).json({ message: 'Failed to fetch chat sessions', error: error.message });
  }
});

/**
 * GET /api/chats/:sessionId
 * Get chat session details
 */
router.get('/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const userId = req.user.id;

    const session = ChatSession.findByIdWithParticipants(sessionId);
    if (!session) {
      return res.status(404).json({ message: 'Chat session not found or has been terminated' });
    }

    // Check if session is closed (shouldn't happen if deleted, but safety check)
    if (session.status === 'closed') {
      return res.status(410).json({ message: 'Chat session has been terminated' });
    }

    // Verify user is a participant
    const isParticipant = session.participants.some(p => p.user_id === userId);
    if (!isParticipant) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Get cipher key for user
    const cipherKey = ChatSession.getCipherKeyForUser(sessionId, userId);
    if (!cipherKey) {
      return res.status(500).json({ message: 'Failed to retrieve cipher key' });
    }

      res.json({
        session: {
          id: session.id,
          status: session.status,
          created_at: session.created_at,
          participants: session.participants.map(p => ({
            id: p.user_id,
            user_id: p.user_id,
            username: p.username,
            email: p.email,
            joined_at: p.joined_at,
            cipher_key_acknowledged: p.cipher_key_acknowledged === 1
          }))
        },
        cipherKey // Send cipher key to client (will be stored in browser memory only)
      });
  } catch (error) {
    console.error('Error fetching chat session:', error);
    res.status(500).json({ message: 'Failed to fetch chat session', error: error.message });
  }
});

/**
 * POST /api/chats/:sessionId/join
 * Join a chat session
 */
router.post('/:sessionId/join', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const userId = req.user.id;

    const session = ChatSession.join(sessionId, userId);
    if (!session) {
      return res.status(404).json({ message: 'Chat session not found or you are not a participant' });
    }

    // Get cipher key for user
    const cipherKey = ChatSession.getCipherKeyForUser(sessionId, userId);
    if (!cipherKey) {
      return res.status(500).json({ message: 'Failed to retrieve cipher key' });
    }

    res.json({
      message: 'Joined chat session successfully',
      session: {
        id: session.id,
        status: session.status
      },
      cipherKey
    });
  } catch (error) {
    console.error('Error joining chat session:', error);
    res.status(500).json({ message: 'Failed to join chat session', error: error.message });
  }
});

/**
 * POST /api/chats/:sessionId/messages
 * Send a message in a chat session
 */
router.post('/:sessionId/messages',
  [
    body('message').notEmpty().trim().withMessage('Message is required'),
    body('cipherKey').notEmpty().withMessage('Cipher key is required'),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { sessionId } = req.params;
      const { message, cipherKey } = req.body;
      const senderId = req.user.id;

      // Verify user is a participant and session exists (terminated chats are deleted, so this will return null)
      const session = ChatSession.findById(sessionId);
      if (!session) {
        return res.status(404).json({ message: 'Chat session not found or has been terminated' });
      }

      // Check if session is closed (safety check - shouldn't happen if deleted)
      if (session.status === 'closed') {
        return res.status(410).json({ message: 'Chat session has been terminated' });
      }

      const participantsStmt = db.prepare(`
        SELECT user_id FROM chat_participants
        WHERE chat_session_id = ? AND user_id = ?
      `);
      const participant = participantsStmt.get(sessionId, senderId);
      if (!participant) {
        return res.status(403).json({ message: 'You are not a participant in this chat' });
      }

      // Create message (will be encrypted)
      const chatMessage = ChatMessage.create(sessionId, senderId, message, cipherKey);

      // Delete messages that are 2+ positions behind (same logic as WebSocket)
      const deletedMessageIds = ChatMessage.deleteOldMessages(sessionId, chatMessage.message_order);
      
      // Notify all participants about deleted messages via WebSocket
      if (deletedMessageIds.length > 0) {
        const session = ChatSession.findByIdWithParticipants(sessionId);
        if (session) {
          session.participants.forEach(participant => {
            notifyUser(participant.user_id, {
              type: 'messages_deleted',
              sessionId: parseInt(sessionId),
              messageIds: deletedMessageIds
            });
          });
        }
      }

      res.json({
        message: 'Message sent successfully',
        chatMessage: {
          id: chatMessage.id,
          message_order: chatMessage.message_order,
          created_at: chatMessage.created_at
        }
      });
    } catch (error) {
      console.error('Error sending message:', error);
      res.status(500).json({ message: 'Failed to send message', error: error.message });
    }
  }
);

/**
 * GET /api/chats/:sessionId/messages
 * Get unread messages for a chat session
 */
router.get('/:sessionId/messages', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const userId = req.user.id;

    // Verify user is a participant and session exists
    const session = ChatSession.findByIdWithParticipants(sessionId);
    if (!session) {
      return res.status(404).json({ message: 'Chat session not found or has been terminated' });
    }

    // Check if session is closed (shouldn't happen if deleted, but safety check)
    if (session.status === 'closed') {
      return res.status(410).json({ message: 'Chat session has been terminated' });
    }

    const participantsStmt = db.prepare(`
      SELECT user_id FROM chat_participants
      WHERE chat_session_id = ? AND user_id = ?
    `);
    const participant = participantsStmt.get(sessionId, userId);
    if (!participant) {
      return res.status(403).json({ message: 'You are not a participant in this chat' });
    }

    // Get cipher key
    const cipherKey = ChatSession.getCipherKeyForUser(sessionId, userId);
    if (!cipherKey) {
      return res.status(500).json({ message: 'Failed to retrieve cipher key' });
    }

    // Get ALL messages (not just unread) to ensure both participants see the same conversation
    // This ensures perfect synchronization between both screens
    const messages = ChatMessage.getAllMessages(sessionId, cipherKey);

    res.json({ messages });
  } catch (error) {
    console.error('Error fetching messages:', error);
    res.status(500).json({ message: 'Failed to fetch messages', error: error.message });
  }
});

/**
 * POST /api/chats/:sessionId/reset-cipher
 * Reset the cipher key for a chat session
 */
router.post('/:sessionId/reset-cipher', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const userId = req.user.id;

    const result = ChatSession.resetCipherKey(sessionId, userId);

    // Notify all participants via WebSocket about the cipher reset
    const session = ChatSession.findByIdWithParticipants(sessionId);
    if (session) {
      for (const participant of session.participants) {
        const cipherKey = ChatSession.getCipherKeyForUser(sessionId, participant.user_id);
        notifyUser(participant.user_id, {
          type: 'cipher_reset',
          sessionId: parseInt(sessionId),
          newCipherKey: cipherKey,
          allAcknowledged: result.allAcknowledged,
          requestedBy: userId
        });
      }
      console.log(`[Chats] Cipher reset by user ${userId}, notified ${session.participants.length} participant(s)`);
    }

    res.json({
      message: 'Cipher key reset. Waiting for other participant to acknowledge.',
      newCipherKey: result.newCipherKey,
      allAcknowledged: result.allAcknowledged
    });
  } catch (error) {
    console.error('Error resetting cipher key:', error);
    res.status(500).json({ message: 'Failed to reset cipher key', error: error.message });
  }
});

/**
 * POST /api/chats/:sessionId/acknowledge-cipher
 * Acknowledge cipher key reset
 */
router.post('/:sessionId/acknowledge-cipher', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const userId = req.user.id;

    const allAcknowledged = ChatSession.acknowledgeCipherKeyReset(sessionId, userId);

    // Get new cipher key
    const cipherKey = ChatSession.getCipherKeyForUser(sessionId, userId);

    // Notify all participants via WebSocket about the acknowledgment
    const session = ChatSession.findByIdWithParticipants(sessionId);
    if (session) {
      for (const participant of session.participants) {
        notifyUser(participant.user_id, {
          type: 'cipher_acknowledged',
          sessionId: parseInt(sessionId),
          allAcknowledged,
          acknowledgedBy: userId
        });
      }
      console.log(`[Chats] Cipher reset acknowledged by user ${userId}, notified ${session.participants.length} participant(s)`);
    }

    res.json({
      message: allAcknowledged 
        ? 'Cipher key reset acknowledged by all participants' 
        : 'Cipher key reset acknowledged. Waiting for other participant.',
      allAcknowledged,
      newCipherKey: cipherKey
    });
  } catch (error) {
    console.error('Error acknowledging cipher key reset:', error);
    res.status(500).json({ message: 'Failed to acknowledge cipher key reset', error: error.message });
  }
});

/**
 * POST /api/chats/:sessionId/messages/:messageId/read
 * Mark a message as read and delete it
 */
router.post('/:sessionId/messages/:messageId/read', async (req, res) => {
  try {
    const { sessionId, messageId } = req.params;
    const userId = req.user.id;

    const result = ChatMessage.markAsReadAndDelete(messageId, userId);

    if (!result || !result.success) {
      return res.status(404).json({ message: 'Message not found or access denied' });
    }

    // Messages are now deleted automatically when 2+ new messages arrive
    // No need to check for deletion here

    res.json({ 
      message: 'Message marked as read'
    });
  } catch (error) {
    console.error('Error marking message as read:', error);
    res.status(500).json({ message: 'Failed to mark message as read', error: error.message });
  }
});

/**
 * POST /api/chats/:sessionId/close
 * Terminate a chat session (completely removes it for all participants)
 */
router.post('/:sessionId/close', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const userId = req.user.id;

    const result = ChatSession.close(sessionId, userId);

    if (!result || !result.success) {
      return res.status(404).json({ message: 'Chat session not found or access denied' });
    }

    // Notify other participants that the chat has been terminated
    if (result.otherParticipantIds && result.otherParticipantIds.length > 0) {
      const terminator = User.findById(userId);
      const terminationMessage = {
        type: 'chat_terminated',
        sessionId: parseInt(sessionId),
        terminatedBy: terminator.username,
        message: 'The chat session has been terminated by the other participant. All data has been permanently deleted.'
      };
      
      result.otherParticipantIds.forEach(otherUserId => {
        // notifyUser will send both direct event and notification
        notifyUser(otherUserId, terminationMessage);
      });
    }

    res.json({ 
      message: 'Chat session terminated and permanently deleted',
      deleted: true
    });
  } catch (error) {
    console.error('Error terminating chat session:', error);
    res.status(500).json({ message: 'Failed to terminate chat session', error: error.message });
  }
});

export default router;

