import { WebSocketServer } from 'ws';
import jwt from 'jsonwebtoken';
import db from '../config/database.js';
import ChatSession from '../models/ChatSession.js';
import ChatMessage from '../models/ChatMessage.js';
import { decryptChatMessage } from '../services/chatEncryption.js';
import { JWT_SECRET } from '../middleware/auth.js';

// Store active WebSocket connections by user ID
const userConnections = new Map();
// Store WebSocket connections by session ID
const sessionConnections = new Map();

/**
 * Initialize WebSocket server
 * @param {http.Server} server - HTTP server instance
 */
export function initializeWebSocketServer(server) {
  const wss = new WebSocketServer({ 
    server,
    path: '/api/chats/ws'
  });

  wss.on('connection', (ws, req) => {
    console.log('WebSocket connection attempt');

    // Authenticate connection
    const token = new URL(req.url, `http://${req.headers.host}`).searchParams.get('token');
    
    if (!token) {
      ws.close(1008, 'Authentication required');
      return;
    }

    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      const userId = decoded.id;

      // Store connection
      ws.userId = userId;
      if (!userConnections.has(userId)) {
        userConnections.set(userId, new Set());
      }
      userConnections.get(userId).add(ws);

      console.log(`WebSocket connected: User ${userId}`);

      // Send connection confirmation
      ws.send(JSON.stringify({
        type: 'connected',
        userId
      }));

      // Handle messages
      ws.on('message', async (data) => {
        try {
          const message = JSON.parse(data.toString());
          await handleWebSocketMessage(ws, message, userId);
        } catch (error) {
          console.error('Error handling WebSocket message:', error);
          ws.send(JSON.stringify({
            type: 'error',
            message: 'Invalid message format'
          }));
        }
      });

      // Handle disconnect
      ws.on('close', () => {
        console.log(`WebSocket disconnected: User ${userId}`);
        if (userConnections.has(userId)) {
          userConnections.get(userId).delete(ws);
          if (userConnections.get(userId).size === 0) {
            userConnections.delete(userId);
          }
        }
        // Remove from session connections
        for (const [sessionId, connections] of sessionConnections.entries()) {
          connections.delete(ws);
          if (connections.size === 0) {
            sessionConnections.delete(sessionId);
          }
        }
      });

      ws.on('error', (error) => {
        console.error('WebSocket error:', error);
      });

    } catch (error) {
      console.error('WebSocket authentication error:', error);
      ws.close(1008, 'Authentication failed');
    }
  });

  console.log('WebSocket server initialized');
}

/**
 * Handle incoming WebSocket message
 */
async function handleWebSocketMessage(ws, message, userId) {
  switch (message.type) {
    case 'join_session':
      await handleJoinSession(ws, message.sessionId, userId);
      break;
    
    case 'send_message':
      await handleSendMessage(ws, message, userId);
      break;
    
    case 'message_read':
      await handleMessageRead(ws, message, userId);
      break;
    
    case 'reset_cipher':
      await handleResetCipher(ws, message.sessionId, userId);
      break;
    
    case 'acknowledge_cipher':
      await handleAcknowledgeCipher(ws, message.sessionId, userId);
      break;
    
    case 'typing_start':
      console.log(`[WebSocket] Received typing_start event from user ${userId} for session ${message.sessionId}`);
      await handleTypingStart(ws, message.sessionId, userId);
      break;
    
    case 'typing_stop':
      await handleTypingStop(ws, message.sessionId, userId);
      break;
    
    default:
      ws.send(JSON.stringify({
        type: 'error',
        message: 'Unknown message type'
      }));
  }
}

/**
 * Handle join session
 */
async function handleJoinSession(ws, sessionId, userId) {
  // Verify user is a participant
  const session = ChatSession.findById(sessionId);
  if (!session) {
    ws.send(JSON.stringify({
      type: 'error',
      message: 'Chat session not found'
    }));
    return;
  }

  const participantsStmt = db.prepare(`
    SELECT user_id FROM chat_participants
    WHERE chat_session_id = ? AND user_id = ?
  `);
  const participant = participantsStmt.get(sessionId, userId);
  
  if (!participant) {
    ws.send(JSON.stringify({
      type: 'error',
      message: 'You are not a participant in this chat'
    }));
    return;
  }

  // Add to session connections
  if (!sessionConnections.has(sessionId)) {
    sessionConnections.set(sessionId, new Set());
  }
  sessionConnections.get(sessionId).add(ws);
  ws.currentSessionId = sessionId;

  console.log(`[WebSocket] User ${userId} joined session ${sessionId}`);
  console.log(`[WebSocket] Active connections for session ${sessionId}: ${sessionConnections.get(sessionId).size}`);

  ws.send(JSON.stringify({
    type: 'session_joined',
    sessionId
  }));
}

/**
 * Handle send message
 */
async function handleSendMessage(ws, message, userId) {
  const { sessionId, messageText, cipherKey } = message;

  if (!ws.currentSessionId || ws.currentSessionId !== sessionId) {
    ws.send(JSON.stringify({
      type: 'error',
      message: 'You must join the session first'
    }));
    return;
  }

  try {
    // Create message
    const chatMessage = ChatMessage.create(sessionId, userId, messageText, cipherKey);
    
    // CRITICAL: Verify the message was actually saved before proceeding
    if (!chatMessage || !chatMessage.id) {
      console.error(`[WebSocket] ERROR: Failed to create message! chatMessage:`, chatMessage);
      ws.send(JSON.stringify({
        type: 'error',
        message: 'Failed to create message'
      }));
      return;
    }

    // When a new message is created, delete messages that are 4+ positions behind
    console.log(`[WebSocket] Message created: id=${chatMessage.id}, order=${chatMessage.message_order}, sender=${userId}, checking for old messages to delete...`);
    
    // Get current message count BEFORE deletion to verify we have enough messages
    const countStmt = db.prepare(`SELECT COUNT(*) as count FROM chat_messages WHERE chat_session_id = ?`);
    const messageCount = countStmt.get(sessionId).count;
    console.log(`[WebSocket] Current message count in session ${sessionId} BEFORE deletion check: ${messageCount}`);
    
    // CRITICAL: Verify the new message exists in the database before attempting deletion
    const preDeleteVerifyStmt = db.prepare(`SELECT id, message_order, sender_id FROM chat_messages WHERE id = ?`);
    const preDeleteVerify = preDeleteVerifyStmt.get(chatMessage.id);
    if (!preDeleteVerify) {
      console.error(`[WebSocket] CRITICAL ERROR: Message ${chatMessage.id} does not exist in database immediately after creation!`);
      ws.send(JSON.stringify({
        type: 'error',
        message: 'Message creation failed'
      }));
      return;
    }
    console.log(`[WebSocket] Pre-deletion verify: Message ${chatMessage.id} exists with order=${preDeleteVerify.message_order}, sender=${preDeleteVerify.sender_id}`);
    
    const deletedMessageIds = ChatMessage.deleteOldMessages(sessionId, chatMessage.message_order);
    console.log(`[WebSocket] Deleted ${deletedMessageIds.length} old messages:`, deletedMessageIds);
    
    // CRITICAL: Verify the new message still exists after deletion check
    const verifyStmt = db.prepare(`SELECT id, message_order, sender_id FROM chat_messages WHERE id = ?`);
    const verifyMsg = verifyStmt.get(chatMessage.id);
    if (!verifyMsg) {
      console.error(`[WebSocket] CRITICAL ERROR: Message ${chatMessage.id} (order=${chatMessage.message_order}, sender=${userId}) was deleted immediately after creation! This should NEVER happen.`);
      console.error(`[WebSocket] Deleted message IDs:`, deletedMessageIds);
    } else {
      console.log(`[WebSocket] Post-deletion verify: Message ${chatMessage.id} still exists with order=${verifyMsg.message_order}, sender=${verifyMsg.sender_id}`);
    }
    
    // Notify all participants about deleted messages
    // Send to ALL their connections, not just those in the session (they might be on dashboard)
    if (deletedMessageIds.length > 0) {
      const session = ChatSession.findByIdWithParticipants(sessionId);
      if (session && session.participants) {
        console.log(`[WebSocket] Notifying ${session.participants.length} participants about deleted messages`);
        session.participants.forEach(participant => {
          if (userConnections.has(participant.user_id)) {
            const connections = userConnections.get(participant.user_id);
            console.log(`[WebSocket] User ${participant.user_id} has ${connections.size} active connection(s)`);
            for (const participantWs of connections) {
              try {
                // Send to all connections for this user (they might be viewing the chat or on dashboard)
                const deleteNotification = {
                  type: 'messages_deleted',
                  sessionId: parseInt(sessionId),
                  messageIds: deletedMessageIds
                };
                participantWs.send(JSON.stringify(deleteNotification));
                console.log(`[WebSocket] Sent messages_deleted to user ${participant.user_id}:`, deleteNotification);
              } catch (err) {
                console.error(`[WebSocket] Error notifying user ${participant.user_id} about deleted messages:`, err);
              }
            }
          } else {
            console.log(`[WebSocket] User ${participant.user_id} not connected, cannot notify about deleted messages`);
          }
        });
      } else {
        console.log(`[WebSocket] Session ${sessionId} not found or has no participants, cannot notify about deleted messages`);
      }
    } else {
      console.log(`[WebSocket] No messages to delete (current order: ${chatMessage.message_order})`);
    }

    // Get session participants
    const session = ChatSession.findByIdWithParticipants(sessionId);
    const otherParticipant = session.participants.find(p => p.user_id !== userId);

    // Send to other participant if connected
    if (otherParticipant && userConnections.has(otherParticipant.user_id)) {
      const otherConnections = userConnections.get(otherParticipant.user_id);
      const otherCipherKey = ChatSession.getCipherKeyForUser(sessionId, otherParticipant.user_id);
      
      // Decrypt message for the recipient
      const decryptedMessage = decryptChatMessage(chatMessage.message_encrypted, otherCipherKey);
      
      if (decryptedMessage) {
        console.log(`[WebSocket] Sending message to recipient ${otherParticipant.user_id}`);
        let sentCount = 0;
        for (const otherWs of otherConnections) {
          if (otherWs.currentSessionId === sessionId) {
            try {
              // Include deletion info if any messages were deleted to keep both screens in sync
              const recipientMessage = {
                type: 'new_message',
                sessionId,
                message: {
                  id: chatMessage.id,
                  sender_id: userId,
                  message: decryptedMessage, // Decrypted for recipient
                  message_order: chatMessage.message_order,
                  created_at: chatMessage.created_at
                }
              };
              
              // If messages were deleted, include that info so recipient's screen stays in sync
              if (deletedMessageIds.length > 0) {
                recipientMessage.deletedMessageIds = deletedMessageIds;
              }
              
              otherWs.send(JSON.stringify(recipientMessage));
              sentCount++;
              console.log(`[WebSocket] Message sent to recipient connection`);
            } catch (err) {
              console.error('[WebSocket] Error sending to recipient:', err);
            }
          }
        }
        if (sentCount === 0) {
          console.log(`[WebSocket] No active connections found for recipient ${otherParticipant.user_id} in session ${sessionId}`);
        }
      } else {
        console.error('[WebSocket] Failed to decrypt message for recipient');
      }
    }

    // Send message back to sender immediately so they see it
    // Include deletion info if any messages were deleted to keep both screens in sync
    try {
      console.log(`[WebSocket] Sending message back to sender ${userId}`);
      const senderMessage = {
        type: 'new_message',
        sessionId,
        message: {
          id: chatMessage.id,
          sender_id: userId,
          message: messageText, // Plain text for sender (they sent it)
          message_order: chatMessage.message_order,
          created_at: chatMessage.created_at
        }
      };
      
      // If messages were deleted, include that info so sender's screen stays in sync
      if (deletedMessageIds.length > 0) {
        senderMessage.deletedMessageIds = deletedMessageIds;
      }
      
      ws.send(JSON.stringify(senderMessage));
      console.log(`[WebSocket] Message sent back to sender successfully`);

      // Also send confirmation
      ws.send(JSON.stringify({
        type: 'message_sent',
        messageId: chatMessage.id,
        message: {
          id: chatMessage.id,
          sender_id: userId,
          message: messageText, // Send back plain text for sender's display
          message_order: chatMessage.message_order,
          created_at: chatMessage.created_at
        }
      }));
      
      // If messages were deleted, also send deletion notification to sender
      // This ensures sender's screen updates immediately
      if (deletedMessageIds.length > 0) {
        ws.send(JSON.stringify({
          type: 'messages_deleted',
          sessionId: parseInt(sessionId),
          messageIds: deletedMessageIds
        }));
        console.log(`[WebSocket] Sent deletion notification to sender ${userId}`);
      }
    } catch (err) {
      console.error('[WebSocket] Error sending message back to sender:', err);
    }

  } catch (error) {
    console.error('Error sending message via WebSocket:', error);
    ws.send(JSON.stringify({
      type: 'error',
      message: 'Failed to send message'
    }));
  }
}

/**
 * Handle message read
 */
async function handleMessageRead(ws, message, userId) {
  try {
    const { messageId } = message;
    const result = ChatMessage.markAsReadAndDelete(messageId, userId);
    
    if (!result || !result.success) {
      ws.send(JSON.stringify({
        type: 'error',
        message: 'Failed to mark message as read'
      }));
      return;
    }
    
    // Messages are now deleted automatically when 2+ new messages arrive
    // No need to check for deletion here
    
    ws.send(JSON.stringify({
      type: 'message_read_confirmed',
      messageId
    }));
  } catch (error) {
    console.error('Error marking message as read:', error);
    ws.send(JSON.stringify({
      type: 'error',
      message: 'Failed to mark message as read'
    }));
  }
}

/**
 * Handle cipher key reset
 */
async function handleResetCipher(ws, sessionId, userId) {
  try {
    const result = ChatSession.resetCipherKey(sessionId, userId);

    // Notify all participants in the session
    const session = ChatSession.findByIdWithParticipants(sessionId);
    
    console.log(`[WebSocket] Cipher reset initiated by user ${userId} for session ${sessionId}`);
    console.log(`[WebSocket] Session has ${session.participants.length} participants`);
    
    for (const participant of session.participants) {
      const cipherKey = ChatSession.getCipherKeyForUser(sessionId, participant.user_id);
      
      if (userConnections.has(participant.user_id)) {
        const connections = userConnections.get(participant.user_id);
        console.log(`[WebSocket] User ${participant.user_id} has ${connections.size} active connection(s)`);
        
        // Send to all connections for this user (they may be viewing the chat or dashboard)
        for (const participantWs of connections) {
          try {
            const resetMessage = {
              type: 'cipher_reset',
              sessionId,
              newCipherKey: cipherKey,
              allAcknowledged: result.allAcknowledged,
              requestedBy: userId
            };
            
            participantWs.send(JSON.stringify(resetMessage));
            console.log(`[WebSocket] Sent cipher_reset to user ${participant.user_id} connection (currentSessionId: ${participantWs.currentSessionId})`);
          } catch (err) {
            console.error(`[WebSocket] Error sending cipher_reset to user ${participant.user_id}:`, err);
          }
        }
      } else {
        console.log(`[WebSocket] User ${participant.user_id} has no active WebSocket connections`);
        // User is offline - could send email notification here if needed
      }
    }
  } catch (error) {
    console.error('Error resetting cipher key:', error);
    ws.send(JSON.stringify({
      type: 'error',
      message: 'Failed to reset cipher key'
    }));
  }
}

/**
 * Handle cipher key acknowledgment
 */
async function handleAcknowledgeCipher(ws, sessionId, userId) {
  try {
    const allAcknowledged = ChatSession.acknowledgeCipherKeyReset(sessionId, userId);

    // Notify all participants
    const session = ChatSession.findByIdWithParticipants(sessionId);
    
    for (const participant of session.participants) {
      if (userConnections.has(participant.user_id)) {
        const connections = userConnections.get(participant.user_id);
        
        // Send to all connections for this user
        for (const participantWs of connections) {
          try {
            participantWs.send(JSON.stringify({
              type: 'cipher_acknowledged',
              sessionId,
              allAcknowledged,
              acknowledgedBy: userId
            }));
            console.log(`[WebSocket] Sent cipher_acknowledged to user ${participant.user_id}`);
          } catch (err) {
            console.error(`[WebSocket] Error sending cipher_acknowledged to user ${participant.user_id}:`, err);
          }
        }
      }
    }
  } catch (error) {
    console.error('Error acknowledging cipher key:', error);
    ws.send(JSON.stringify({
      type: 'error',
      message: 'Failed to acknowledge cipher key'
    }));
  }
}

/**
 * Handle typing start
 */
async function handleTypingStart(ws, sessionId, userId) {
  console.log(`[WebSocket] ===== handleTypingStart called: sessionId=${sessionId}, userId=${userId}, ws.currentSessionId=${ws.currentSessionId}`);
  
  if (!ws.currentSessionId || ws.currentSessionId !== sessionId) {
    console.log(`[WebSocket] Typing start rejected: user not in session (currentSessionId: ${ws.currentSessionId}, requested: ${sessionId})`);
    return; // User must be in the session
  }

  const session = ChatSession.findByIdWithParticipants(sessionId);
  if (!session) {
    console.log(`[WebSocket] Typing start rejected: session ${sessionId} not found`);
    return;
  }

  console.log(`[WebSocket] Session ${sessionId} has ${session.participants.length} participants`);

  // Get typing user's username
  const typingUser = session.participants.find(p => p.user_id === userId);
  const username = typingUser?.username || typingUser?.email || 'User';
  console.log(`[WebSocket] Typing user: ${username} (userId: ${userId})`);

  // Notify other participants
  session.participants.forEach(participant => {
    if (participant.user_id !== userId) {
      console.log(`[WebSocket] Checking participant ${participant.user_id} (${participant.username || participant.email})`);
      if (userConnections.has(participant.user_id)) {
        const connections = userConnections.get(participant.user_id);
        console.log(`[WebSocket] Participant ${participant.user_id} has ${connections.size} connection(s)`);
        for (const participantWs of connections) {
          console.log(`[WebSocket] Checking connection: currentSessionId=${participantWs.currentSessionId}, target=${sessionId}`);
          if (participantWs.currentSessionId === sessionId) {
            try {
              const typingMessage = {
                type: 'user_typing',
                sessionId: parseInt(sessionId),
                userId,
                username,
                isTyping: true
              };
              participantWs.send(JSON.stringify(typingMessage));
              console.log(`[WebSocket] ✓ Sent typing indicator for user ${userId} (${username}) to user ${participant.user_id} in session ${sessionId}`);
            } catch (err) {
              console.error(`[WebSocket] Error sending typing indicator:`, err);
            }
          } else {
            console.log(`[WebSocket] Connection for participant ${participant.user_id} not in session ${sessionId} (currentSessionId: ${participantWs.currentSessionId})`);
          }
        }
      } else {
        console.log(`[WebSocket] Participant ${participant.user_id} not connected`);
      }
    }
  });
}

/**
 * Handle typing stop
 */
async function handleTypingStop(ws, sessionId, userId) {
  if (!ws.currentSessionId || ws.currentSessionId !== sessionId) {
    return;
  }

  const session = ChatSession.findByIdWithParticipants(sessionId);
  if (!session) return;

  // Notify other participants
  session.participants.forEach(participant => {
    if (participant.user_id !== userId && userConnections.has(participant.user_id)) {
      const connections = userConnections.get(participant.user_id);
      for (const participantWs of connections) {
        if (participantWs.currentSessionId === sessionId) {
          try {
            participantWs.send(JSON.stringify({
              type: 'user_typing',
              sessionId: parseInt(sessionId),
              userId,
              isTyping: false
            }));
            console.log(`[WebSocket] Sent typing stop for user ${userId} to user ${participant.user_id}`);
          } catch (err) {
            console.error(`[WebSocket] Error sending typing stop:`, err);
          }
        }
      }
    }
  });
}

/**
 * Get session connections map (for cleanup checks)
 */
export function getSessionConnections() {
  return sessionConnections;
}

/**
 * Send notification to user (for chat invites)
 */
export function notifyUser(userId, notification) {
  if (userConnections.has(userId)) {
    const connections = userConnections.get(userId);
    for (const ws of connections) {
      // Send direct events for chat-related notifications that ChatWindow listens for
      const directEventTypes = ['chat_terminated', 'messages_deleted', 'cipher_acknowledged', 'cipher_reset', 'attachment_uploaded', 'attachment_downloaded', 'chat_accepted'];
      
      if (directEventTypes.includes(notification.type)) {
        // Send direct event for ChatWindow component
        try {
          ws.send(JSON.stringify(notification));
          console.log(`[WebSocket] Sent direct ${notification.type} event to user ${userId}`);
        } catch (err) {
          console.error(`[WebSocket] Error sending direct ${notification.type} to user ${userId}:`, err);
        }
      }
      
      // Also send as notification for dashboard alerts (if not a direct-only event)
      // Some events like messages_deleted are direct-only, others should also notify dashboard
      if (notification.type !== 'messages_deleted') {
        try {
          ws.send(JSON.stringify({
            type: 'notification',
            notification: notification
          }));
        } catch (err) {
          console.error(`[WebSocket] Error sending notification to user ${userId}:`, err);
        }
      }
    }
    console.log(`[WebSocket] Sent notification to user ${userId}:`, notification);
  } else {
    console.log(`[WebSocket] User ${userId} not connected, notification not sent`);
  }
}

