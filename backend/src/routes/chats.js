import express from 'express';
import { body, validationResult } from 'express-validator';
import multer from 'multer';
import ChatSession from '../models/ChatSession.js';
import ChatMessage from '../models/ChatMessage.js';
import ChatAttachment from '../models/ChatAttachment.js';
import User from '../models/User.js';
import { authenticateToken } from '../middleware/auth.js';
import emailService from '../services/email.js';
import { notifyUser } from '../utils/websocket.js';
import { scanFile } from '../utils/fileSecurity.js';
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

// Configure multer for memory storage (we'll encrypt and store in DB, not filesystem)
const storage = multer.memoryStorage();

// File validation - same allowed types as note attachments
const allowedMimeTypes = [
  // Documents
  'application/pdf', // PDF
  'application/msword', // Word .doc
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // Word .docx
  'application/vnd.ms-excel', // Excel .xls
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // Excel .xlsx
  'application/vnd.ms-powerpoint', // PowerPoint .ppt
  'application/vnd.openxmlformats-officedocument.presentationml.presentation', // PowerPoint .pptx
  'text/csv', // CSV
  'application/csv', // CSV (alternative MIME type)
  'text/comma-separated-values', // CSV (alternative MIME type)
  'text/x-csv', // CSV (alternative MIME type)
  // Images
  'image/jpeg', 'image/png', 'image/gif', 'image/webp', // Images
  // Video
  'video/mp4', // MP4
  'video/x-msvideo', // AVI
  'video/quicktime', // MOV
  'video/x-matroska', // MKV
  'video/webm', // WebM
  // Audio
  'audio/mpeg', // MP3
  'audio/wav', // WAV
  'audio/x-wav', // WAV (alternative)
  'audio/ogg', // OGG
  'audio/webm', // WebM audio
  'audio/aac', // AAC
  'audio/flac', // FLAC
  // Archives
  'application/zip', // ZIP
  'application/x-rar-compressed', // RAR
  'application/x-7z-compressed', // 7Z
  'application/x-tar', // TAR
  'application/gzip', // GZIP
];

const fileFilter = (req, file, cb) => {
  // Normalize MIME type for comparison (lowercase)
  const normalizedMimeType = file.mimetype ? file.mimetype.toLowerCase() : '';
  
  // Check if MIME type is in allowed list (case-insensitive)
  const isAllowed = allowedMimeTypes.some(type => type.toLowerCase() === normalizedMimeType);
  
  // Also check file extension as fallback for CSV files (browsers sometimes send different MIME types)
  const fileExtension = file.originalname ? file.originalname.toLowerCase().split('.').pop() : '';
  const isCsvByExtension = fileExtension === 'csv';
  
  if (isAllowed || isCsvByExtension) {
    cb(null, true);
  } else {
    const fileType = file.mimetype || 'unknown';
    cb(new Error(`File type rejected: "${fileType}" is not allowed. Supported types: PDF, Images (JPEG, PNG, GIF, WebP), Word, Excel, PowerPoint, CSV, Video (MP4, AVI, MOV, MKV, WebM), Audio (MP3, WAV, OGG, AAC, FLAC), Archives (ZIP, RAR, 7Z, TAR, GZIP)`), false);
  }
};

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit for chat attachments
  },
  fileFilter: fileFilter
});

// Error handling middleware for multer errors
const handleMulterError = (err, req, res, next) => {
  if (err) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        message: 'File size rejected: File exceeds 10MB limit. Maximum allowed size is 10MB.',
        reason: 'file_size_exceeded',
        maxSize: '10MB'
      });
    }
    if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      return res.status(400).json({
        message: 'File upload rejected: Unexpected file field. Please use the "file" field name.',
        reason: 'invalid_field_name'
      });
    }
    // Handle fileFilter errors (file type rejection)
    if (err.message && err.message.includes('File type rejected')) {
      return res.status(400).json({
        message: err.message,
        reason: 'file_type_rejected'
      });
    }
    // Handle other multer errors
    return res.status(400).json({
      message: err.message || 'File upload failed',
      reason: 'upload_error'
    });
  }
  next();
};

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
 * GET /api/chats/pending-invitations
 * Get pending chat invitations for the current user (where they are the recipient)
 */
router.get('/pending-invitations', async (req, res) => {
  try {
    const userId = req.user.id;
    console.log('[Chats] Fetching pending invitations for user:', userId);
    const pendingInvitations = ChatSession.findPendingInvitationsByUserId(userId);
    console.log('[Chats] Found', pendingInvitations.length, 'pending invitation(s) for user', userId);
    res.json({ invitations: pendingInvitations });
  } catch (error) {
    console.error('Error fetching pending chat invitations:', error);
    res.status(500).json({ message: 'Failed to fetch pending chat invitations', error: error.message });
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

    // Update session timestamp to reflect activity (user viewing/accessing chat)
    const updateSessionStmt = db.prepare(`
      UPDATE chat_sessions
      SET updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);
    updateSessionStmt.run(parseInt(sessionId));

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

    // Get session before joining to check if it was pending
    const sessionBefore = ChatSession.findById(sessionId);
    if (!sessionBefore) {
      return res.status(404).json({ message: 'Chat session not found' });
    }

    const session = ChatSession.join(sessionId, userId);
    if (!session) {
      return res.status(404).json({ message: 'Chat session not found or you are not a participant' });
    }

    // Get cipher key for user
    const cipherKey = ChatSession.getCipherKeyForUser(sessionId, userId);
    if (!cipherKey) {
      return res.status(500).json({ message: 'Failed to retrieve cipher key' });
    }

    // If session was pending and is now active, notify the initiator
    if (sessionBefore.status === 'pending' && session.status === 'active') {
      const sessionWithParticipants = ChatSession.findByIdWithParticipants(sessionId);
      if (sessionWithParticipants) {
        const initiator = sessionWithParticipants.participants.find(p => p.user_id === sessionBefore.initiator_id);
        const recipient = sessionWithParticipants.participants.find(p => p.user_id === userId);
        
        if (initiator && recipient) {
          // Notify initiator that recipient has joined
          notifyUser(sessionBefore.initiator_id, {
            type: 'chat_accepted',
            sessionId: parseInt(sessionId),
            acceptedBy: recipient.username || recipient.email,
            message: `${recipient.username || recipient.email} has accepted your chat invitation`
          });
          console.log(`[Chats] Notified initiator ${sessionBefore.initiator_id} that recipient ${userId} joined session ${sessionId}`);
        }
      }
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

/**
 * POST /api/chats/:sessionId/messages/:messageId/attachments
 * Upload a file attachment for a chat message
 */
router.post('/:sessionId/messages/:messageId/attachments', upload.single('file'), handleMulterError, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file provided' });
    }

    const { sessionId, messageId } = req.params;
    const userId = req.user.id;

    // Verify user is a participant
    const session = ChatSession.findById(sessionId);
    if (!session) {
      return res.status(404).json({ message: 'Chat session not found or has been terminated' });
    }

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

    // Verify message belongs to session and user is sender
    const messageStmt = db.prepare(`
      SELECT id, sender_id, chat_session_id FROM chat_messages
      WHERE id = ? AND chat_session_id = ?
    `);
    const message = messageStmt.get(parseInt(messageId), parseInt(sessionId));
    if (!message) {
      return res.status(404).json({ message: 'Message not found or does not belong to this session' });
    }
    if (message.sender_id !== userId) {
      return res.status(403).json({ message: 'You can only attach files to your own messages' });
    }

    // Check if message already has an attachment (one attachment per message)
    if (ChatAttachment.hasAttachment(parseInt(messageId), parseInt(sessionId))) {
      return res.status(400).json({ message: 'This message already has an attachment. Only one attachment per message is allowed.' });
    }

    // Convert file buffer to Buffer if needed
    const fileBuffer = Buffer.isBuffer(req.file.buffer) ? req.file.buffer : Buffer.from(req.file.buffer);

    // Security scan
    const scanResult = await scanFile(
      fileBuffer,
      req.file.originalname,
      req.file.mimetype,
      {
        enableVirusScan: process.env.ENABLE_VIRUS_SCAN === 'true',
        strictMode: true,
      }
    );

    if (!scanResult.safe) {
      console.error('[ChatAttachment] Security scan failed:', {
        filename: req.file.originalname,
        issues: scanResult.issues,
        warnings: scanResult.warnings,
      });
      
      let errorMessage = 'File upload rejected: ';
      if (scanResult.issues.length > 0) {
        errorMessage += scanResult.issues.join('; ');
      } else {
        errorMessage += 'Security validation failed';
      }
      
      return res.status(400).json({
        message: errorMessage,
        issues: scanResult.issues,
        filename: req.file.originalname,
        reason: 'security_scan_failed'
      });
    }

    if (scanResult.warnings.length > 0) {
      console.warn('[ChatAttachment] Security warnings:', {
        filename: req.file.originalname,
        warnings: scanResult.warnings,
      });
    }

    // Get cipher key for encryption
    const cipherKey = ChatSession.getCipherKeyForUser(sessionId, userId);
    if (!cipherKey) {
      return res.status(500).json({ message: 'Failed to retrieve cipher key' });
    }

    // Create attachment
    const attachment = ChatAttachment.create(
      parseInt(messageId),
      parseInt(sessionId),
      userId,
      req.file.originalname,
      req.file.mimetype,
      req.file.size,
      fileBuffer,
      cipherKey
    );

    // Update session timestamp to reflect activity
    const updateSessionStmt = db.prepare(`
      UPDATE chat_sessions
      SET updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);
    updateSessionStmt.run(parseInt(sessionId));

    // Get recipient ID (the other participant)
    const sessionWithParticipants = ChatSession.findByIdWithParticipants(sessionId);
    const recipient = sessionWithParticipants.participants.find(p => p.user_id !== userId);
    
    // Notify recipient via WebSocket
    if (recipient) {
      notifyUser(recipient.user_id, {
        type: 'attachment_uploaded',
        sessionId: parseInt(sessionId),
        messageId: parseInt(messageId),
        attachmentId: attachment.id,
        filename: attachment.filename,
        fileSize: attachment.file_size,
        mimeType: attachment.mime_type
      });
    }

    res.status(201).json(attachment);
  } catch (error) {
    console.error('Error uploading chat attachment:', error);
    if (error.message.includes('cipher key')) {
      return res.status(400).json({ message: error.message });
    }
    if (error.message.includes('File type not allowed')) {
      return res.status(400).json({ message: error.message });
    }
    res.status(500).json({ message: 'Error uploading attachment', error: error.message });
  }
});

/**
 * GET /api/chats/:sessionId/messages/:messageId/attachments
 * Get attachment metadata for a message
 */
router.get('/:sessionId/messages/:messageId/attachments', async (req, res) => {
  try {
    const { sessionId, messageId } = req.params;
    const userId = req.user.id;

    // Verify user is a participant
    const session = ChatSession.findById(sessionId);
    if (!session) {
      return res.status(404).json({ message: 'Chat session not found or has been terminated' });
    }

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

    // Get attachment metadata (method will get cipher key internally)
    const attachment = ChatAttachment.findByMessageId(parseInt(messageId), parseInt(sessionId), userId);
    
    if (!attachment) {
      return res.status(404).json({ message: 'No attachment found for this message' });
    }

    res.json(attachment);
  } catch (error) {
    console.error('Error fetching attachment metadata:', error);
    res.status(500).json({ message: 'Failed to fetch attachment metadata', error: error.message });
  }
});

/**
 * GET /api/chats/:sessionId/messages/:messageId/attachments/:attachmentId/download
 * Download a file attachment
 */
router.get('/:sessionId/messages/:messageId/attachments/:attachmentId/download', async (req, res) => {
  try {
    const { sessionId, messageId, attachmentId } = req.params;
    const userId = req.user.id;

    // Verify user is a participant
    const session = ChatSession.findById(sessionId);
    if (!session) {
      return res.status(404).json({ message: 'Chat session not found or has been terminated' });
    }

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

    // Verify message belongs to session
    const messageStmt = db.prepare(`
      SELECT id, chat_session_id FROM chat_messages
      WHERE id = ? AND chat_session_id = ?
    `);
    const message = messageStmt.get(parseInt(messageId), parseInt(sessionId));
    if (!message) {
      return res.status(404).json({ message: 'Message not found or does not belong to this session' });
    }

    // Get cipher key
    const cipherKey = ChatSession.getCipherKeyForUser(sessionId, userId);
    if (!cipherKey) {
      return res.status(500).json({ message: 'Failed to retrieve cipher key' });
    }

    // Get attachment with decrypted data
    const attachment = ChatAttachment.findByIdDecrypted(parseInt(attachmentId), parseInt(sessionId), userId);
    if (!attachment || attachment.chat_message_id !== parseInt(messageId)) {
      return res.status(404).json({ message: 'Attachment not found' });
    }

    // Mark as downloaded (only if not already downloaded)
    if (!attachment.downloaded_by_recipient) {
      ChatAttachment.markAsDownloaded(parseInt(attachmentId), parseInt(sessionId));

      // Notify sender via WebSocket
      const sender = User.findById(attachment.sender_id);
      if (sender && sender.id !== userId) {
        notifyUser(attachment.sender_id, {
          type: 'attachment_downloaded',
          sessionId: parseInt(sessionId),
          messageId: parseInt(messageId),
          attachmentId: parseInt(attachmentId),
          downloadedBy: userId
        });
      }

      // Delete attachment from database after download
      ChatAttachment.delete(parseInt(attachmentId), parseInt(sessionId));
    }

    // Set headers for file download
    res.setHeader('Content-Type', attachment.mime_type);
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(attachment.filename)}"`);
    res.setHeader('Content-Length', attachment.file_size);

    // Send decrypted binary data
    res.send(attachment.data);
  } catch (error) {
    console.error('Error downloading chat attachment:', error);
    if (error.message.includes('cipher key')) {
      return res.status(400).json({ message: error.message });
    }
    res.status(500).json({ message: 'Error downloading attachment', error: error.message });
  }
});

export default router;

