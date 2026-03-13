import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { chatsAPI } from '../services/api';
import chatWebSocket from '../services/chatWebSocket';

function ChatWindow() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const [session, setSession] = useState(null);
  const [cipherKey, setCipherKey] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [cipherResetPending, setCipherResetPending] = useState(false);
  const [cipherResetAcknowledged, setCipherResetAcknowledged] = useState(false);
  const [cipherResetRequestedBy, setCipherResetRequestedBy] = useState(null);
  const [readLines, setReadLines] = useState(new Map()); // messageId -> Set of read line indices
  const [wsConnected, setWsConnected] = useState(false);
  const [isTerminating, setIsTerminating] = useState(false);
  const [terminationHandled, setTerminationHandled] = useState(false);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [attachmentFile, setAttachmentFile] = useState(null);
  const [messageAttachments, setMessageAttachments] = useState(new Map()); // messageId -> attachment metadata
  const [otherUserTyping, setOtherUserTyping] = useState(null); // { username, userId } or null
  const isTerminatingRef = useRef(false); // Use ref to track termination status immediately
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const typingSentRef = useRef(false);
  const typingDelayTimeoutRef = useRef(null);
  const accessToken = localStorage.getItem('accessToken');

  // Define handlers with useCallback to ensure stable references
  const handleNewMessage = useCallback((wsMessage) => {
    console.log('[ChatWindow] Received new message:', wsMessage);
    // Add new message to state (message comes decrypted from WebSocket)
    if (wsMessage.message && wsMessage.message.id) {
      setMessages(prev => {
        // Check if message already exists (avoid duplicates)
        const exists = prev.some(m => m.id === wsMessage.message.id);
        if (exists) {
          console.log('[ChatWindow] Message already exists, skipping (maintaining sync)');
          return prev;
        }
        console.log('[ChatWindow] Adding new message to state:', wsMessage.message);
        
        // If deletion info is included with the message, apply it immediately for perfect sync
        let updated = [...prev, wsMessage.message];
        if (wsMessage.deletedMessageIds && Array.isArray(wsMessage.deletedMessageIds) && wsMessage.deletedMessageIds.length > 0) {
          console.log(`[ChatWindow] Removing ${wsMessage.deletedMessageIds.length} deleted message(s) included with new message`);
          updated = updated.filter(m => !wsMessage.deletedMessageIds.includes(m.id));
        }
        
        // Sort messages by message_order to ensure correct order and perfect sync
        return updated.sort((a, b) => {
          if (a.message_order && b.message_order) {
            return a.message_order - b.message_order;
          }
          return new Date(a.created_at) - new Date(b.created_at);
        });
      });
      
      // If deletion info was included, also update readLines
      if (wsMessage.deletedMessageIds && Array.isArray(wsMessage.deletedMessageIds) && wsMessage.deletedMessageIds.length > 0) {
        setReadLines(prev => {
          const newMap = new Map(prev);
          wsMessage.deletedMessageIds.forEach(id => newMap.delete(id));
          return newMap;
        });
      }
      
      // Scroll to bottom when new message arrives
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
      
      // Clear typing indicator when other user sends a message
      const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
      const currentUserId = parseInt(currentUser?.id || '0');
      if (wsMessage.message.sender_id !== currentUserId) {
        setOtherUserTyping(null);
      }
    }
  }, [sessionId]);

  const handleMessageSent = useCallback(async (wsMessage) => {
    console.log('[ChatWindow] Message sent confirmation:', wsMessage);
    // Message was sent successfully - replace temp message with real one
    if (wsMessage.message && wsMessage.message.id) {
      setMessages(prev => prev.map(m => 
        m.id.toString().startsWith('temp-') 
          ? wsMessage.message
          : m
      ));
      
      // Upload attachment if one was selected
      const currentAttachmentFile = attachmentFile;
      if (currentAttachmentFile && wsMessage.message.id) {
        setUploadingAttachment(true);
        try {
          await chatsAPI.uploadAttachment(sessionId, wsMessage.message.id, currentAttachmentFile);
          console.log('[ChatWindow] Attachment uploaded successfully');
          setAttachmentFile(null);
          if (fileInputRef.current) {
            fileInputRef.current.value = '';
          }
        } catch (err) {
          console.error('Error uploading attachment:', err);
          setError(err.response?.data?.message || 'Failed to upload attachment');
        } finally {
          setUploadingAttachment(false);
        }
      }
    } else if (wsMessage.messageId) {
      // Fallback: just update the ID
      setMessages(prev => prev.map(m => 
        m.id.toString().startsWith('temp-') 
          ? { ...m, id: wsMessage.messageId }
          : m
      ));
      
      // Upload attachment if one was selected
      const currentAttachmentFile = attachmentFile;
      if (currentAttachmentFile && wsMessage.messageId) {
        setUploadingAttachment(true);
        try {
          await chatsAPI.uploadAttachment(sessionId, wsMessage.messageId, currentAttachmentFile);
          console.log('[ChatWindow] Attachment uploaded successfully');
          setAttachmentFile(null);
          if (fileInputRef.current) {
            fileInputRef.current.value = '';
          }
        } catch (err) {
          console.error('Error uploading attachment:', err);
          setError(err.response?.data?.message || 'Failed to upload attachment');
        } finally {
          setUploadingAttachment(false);
        }
      }
    }
  }, [attachmentFile, sessionId]);

  const handleCipherReset = useCallback(async (message) => {
    console.log('[ChatWindow] Cipher reset event received:', message);
    setCipherResetPending(true);
    setCipherResetAcknowledged(false);
    setCipherResetRequestedBy(message.requestedBy);
    
    // Clear all existing messages - cipher reset means all previous messages are terminated and chat starts over
    setMessages([]);
    setReadLines(new Map());
    console.log('[ChatWindow] Cleared all messages due to cipher reset - all previous messages terminated, chat will start over');
    
    // Update cipher key
    if (message.newCipherKey) {
      setCipherKey(message.newCipherKey);
    }
    
    // If all acknowledged, clear pending state
    if (message.allAcknowledged) {
      setCipherResetPending(false);
      setCipherResetAcknowledged(true);
    }
  }, []);

  const handleCipherAcknowledged = useCallback((message) => {
    console.log('[ChatWindow] Cipher acknowledged event received:', message);
    const currentUserId = parseInt(JSON.parse(localStorage.getItem('user') || '{}').id || '0');
    
    // Always update acknowledgment state when we receive an acknowledgment event
    // This works for both: when current user acknowledges and when other participant acknowledges
    if (message.acknowledgedBy === currentUserId) {
      // Current user acknowledged
      setCipherResetAcknowledged(true);
      console.log('[ChatWindow] Current user acknowledged cipher reset');
    } else {
      // Other participant acknowledged
      console.log('[ChatWindow] Other participant acknowledged cipher reset');
      // Show that the other participant has acknowledged
      // The UI should reflect this state
    }
    
    // If all participants have acknowledged, clear pending state
    if (message.allAcknowledged) {
      console.log('[ChatWindow] All participants have acknowledged cipher reset');
      setCipherResetPending(false);
      setCipherResetAcknowledged(true);
    }
  }, []);

  const handleChatTerminated = useCallback((message) => {
    // Prevent duplicate alerts
    if (terminationHandled) {
      console.log('[ChatWindow] Termination already handled, ignoring duplicate event');
      return;
    }
    
    console.log('[ChatWindow] Chat terminated by other participant:', message);
    setTerminationHandled(true);
    alert('This chat session has been terminated by the other participant. All data has been permanently deleted.');
    navigate('/chat');
  }, [navigate, terminationHandled]);

  const handleMessagesDeleted = useCallback((wsMessage) => {
    console.log('[ChatWindow] Messages deleted event received:', wsMessage);
    if (wsMessage.messageIds && Array.isArray(wsMessage.messageIds) && wsMessage.messageIds.length > 0) {
      console.log(`[ChatWindow] Removing ${wsMessage.messageIds.length} deleted message(s) from UI (syncing with other participant)`);
      console.log(`[ChatWindow] Deleted message IDs:`, wsMessage.messageIds);
      
      setMessages(prev => {
        const beforeCount = prev.length;
        const beforeIds = prev.map(m => m.id);
        console.log(`[ChatWindow] Before deletion: ${beforeCount} messages, IDs:`, beforeIds);
        
        const filtered = prev.filter(m => !wsMessage.messageIds.includes(m.id));
        const removedCount = beforeCount - filtered.length;
        const afterIds = filtered.map(m => m.id);
        
        console.log(`[ChatWindow] Removed ${removedCount} deleted message(s). Before: ${beforeCount}, After: ${filtered.length}`);
        console.log(`[ChatWindow] After deletion: ${filtered.length} messages, IDs:`, afterIds);
        console.log(`[ChatWindow] Messages removed:`, beforeIds.filter(id => !afterIds.includes(id)));
        
        // Ensure messages stay sorted by order for consistency
        // This is critical for both participants to see identical screens
        return filtered.sort((a, b) => {
          if (a.message_order && b.message_order) {
            return a.message_order - b.message_order;
          }
          return new Date(a.created_at) - new Date(b.created_at);
        });
      });
      
      setReadLines(prev => {
        const newMap = new Map(prev);
        wsMessage.messageIds.forEach(id => newMap.delete(id));
        return newMap;
      });
    } else {
      console.log('[ChatWindow] messages_deleted event received but no messageIds or empty array');
    }
  }, []);

  const handleWebSocketError = useCallback((message) => {
    console.error('[ChatWindow] WebSocket error:', message);
    setError(message.message || 'WebSocket error occurred');
  }, []);

  const handleAttachmentUploaded = useCallback((wsMessage) => {
    console.log('[ChatWindow] Attachment uploaded event received:', wsMessage);
    if (wsMessage.messageId && wsMessage.attachmentId) {
      setMessageAttachments(prev => {
        const newMap = new Map(prev);
        newMap.set(wsMessage.messageId, {
          id: wsMessage.attachmentId,
          filename: wsMessage.filename,
          fileSize: wsMessage.fileSize,
          mimeType: wsMessage.mimeType,
          downloaded: false
        });
        return newMap;
      });
    }
  }, []);

  const handleAttachmentDownloaded = useCallback((wsMessage) => {
    console.log('[ChatWindow] Attachment downloaded event received:', wsMessage);
    if (wsMessage.messageId && wsMessage.attachmentId) {
      // Remove attachment from UI after download
      setMessageAttachments(prev => {
        const newMap = new Map(prev);
        newMap.delete(wsMessage.messageId);
        return newMap;
      });
    }
  }, []);

  const handleUserTyping = useCallback((wsMessage) => {
    console.log('[ChatWindow] ===== USER TYPING EVENT RECEIVED =====', wsMessage);
    console.log('[ChatWindow] isTyping:', wsMessage.isTyping);
    console.log('[ChatWindow] userId:', wsMessage.userId);
    console.log('[ChatWindow] username:', wsMessage.username);
    
    if (wsMessage.isTyping) {
      // Get username - use the username from the message first, then try session
      let username = wsMessage.username || 'User';
      
      // Try to get username from current session state if not provided
      setSession(currentSession => {
        if (!username || username === 'User') {
          if (currentSession?.participants) {
            const typingUser = currentSession.participants.find(p => p.user_id === wsMessage.userId);
            if (typingUser) {
              username = typingUser.username || typingUser.email || 'User';
              console.log('[ChatWindow] Found username from session:', username);
            }
          }
        }
        return currentSession;
      });
      
      // Set typing indicator immediately
      console.log(`[ChatWindow] ✓ Setting typing indicator for user ${wsMessage.userId} (${username})`);
      setOtherUserTyping({
        username,
        userId: wsMessage.userId
      });
      
      // Auto-hide after 5 seconds if no message arrives
      setTimeout(() => {
        setOtherUserTyping(prev => {
          // Only clear if it's still the same user
          if (prev && prev.userId === wsMessage.userId) {
            console.log(`[ChatWindow] Auto-hiding typing indicator for user ${wsMessage.userId}`);
            return null;
          }
          return prev;
        });
      }, 5000);
    } else {
      // Stop typing
      console.log(`[ChatWindow] Clearing typing indicator for user ${wsMessage.userId}`);
      setOtherUserTyping(prev => {
        if (prev && prev.userId === wsMessage.userId) {
          return null;
        }
        return prev;
      });
    }
  }, []);

  useEffect(() => {
    loadSession();
    
    if (!accessToken) {
      setError('Not authenticated');
      return;
    }

    // Set up handlers FIRST, before connecting
    // This ensures handlers are ready when messages arrive (including 'connected' message)
    chatWebSocket.off('new_message', handleNewMessage);
    chatWebSocket.off('message_sent', handleMessageSent);
    chatWebSocket.off('cipher_reset', handleCipherReset);
    chatWebSocket.off('cipher_acknowledged', handleCipherAcknowledged);
    chatWebSocket.off('chat_terminated', handleChatTerminated);
    chatWebSocket.off('messages_deleted', handleMessagesDeleted);
    chatWebSocket.off('attachment_uploaded', handleAttachmentUploaded);
    chatWebSocket.off('attachment_downloaded', handleAttachmentDownloaded);
    chatWebSocket.off('user_typing', handleUserTyping);
    chatWebSocket.off('notification');
    chatWebSocket.off('error', handleWebSocketError);
    
    chatWebSocket.on('new_message', handleNewMessage);
    chatWebSocket.on('message_sent', handleMessageSent);
    chatWebSocket.on('cipher_reset', handleCipherReset);
    chatWebSocket.on('cipher_acknowledged', handleCipherAcknowledged);
    chatWebSocket.on('chat_terminated', handleChatTerminated);
    chatWebSocket.on('messages_deleted', handleMessagesDeleted);
    chatWebSocket.on('attachment_uploaded', handleAttachmentUploaded);
    chatWebSocket.on('attachment_downloaded', handleAttachmentDownloaded);
    chatWebSocket.on('user_typing', handleUserTyping);
    chatWebSocket.on('notification', (msg) => {
      // Note: chat_terminated is handled by the direct handler above
      // We don't need to handle it again here to avoid duplicate alerts
      if (msg.notification && msg.notification.type !== 'chat_terminated') {
        // Handle other notification types if needed
        console.log('[ChatWindow] Received notification:', msg.notification);
      }
    });
    chatWebSocket.on('error', handleWebSocketError);

    // Connect WebSocket (or use existing connection)
    const setupConnection = () => {
      // If already connected, just join the session
      if (chatWebSocket.isConnected()) {
        console.log('[ChatWindow] WebSocket already connected, joining session');
        setWsConnected(true);
        setTimeout(() => {
          console.log('[ChatWindow] Joining session (already connected):', sessionId);
          chatWebSocket.joinSession(parseInt(sessionId));
        }, 100);
        return;
      }

      // Otherwise, connect first
      chatWebSocket.connect(
        accessToken,
        () => {
          console.log('[ChatWindow] WebSocket connection confirmed by server');
          setWsConnected(true);
          
          // Join session after connection is confirmed
          setTimeout(() => {
            console.log('[ChatWindow] Joining session after connection:', sessionId);
            chatWebSocket.joinSession(parseInt(sessionId));
          }, 200);
        },
        (error) => {
          console.error('[ChatWindow] WebSocket connection error:', error);
          setWsConnected(false);
          setError('Failed to connect to chat server. Using polling fallback.');
        }
      );
    };

    // Small delay to ensure session data is loaded
    const timer = setTimeout(setupConnection, 500);

    return () => {
      clearTimeout(timer);
      // Cleanup: remove handlers
      chatWebSocket.off('new_message', handleNewMessage);
      chatWebSocket.off('message_sent', handleMessageSent);
      chatWebSocket.off('cipher_reset', handleCipherReset);
      chatWebSocket.off('cipher_acknowledged', handleCipherAcknowledged);
      chatWebSocket.off('chat_terminated', handleChatTerminated);
      chatWebSocket.off('messages_deleted', handleMessagesDeleted);
      chatWebSocket.off('attachment_uploaded', handleAttachmentUploaded);
      chatWebSocket.off('attachment_downloaded', handleAttachmentDownloaded);
      chatWebSocket.off('user_typing', handleUserTyping);
      chatWebSocket.off('notification');
      chatWebSocket.off('error', handleWebSocketError);
      
      // Cleanup typing indicators
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      if (typingDelayTimeoutRef.current) {
        clearTimeout(typingDelayTimeoutRef.current);
      }
      if (typingSentRef.current && chatWebSocket.isConnected() && sessionId) {
        chatWebSocket.sendTypingStop(sessionId);
        typingSentRef.current = false;
      }
      // Don't disconnect - other components might be using it
    };
  }, [sessionId, accessToken, handleNewMessage, handleMessageSent, handleCipherReset, handleCipherAcknowledged, handleChatTerminated, handleMessagesDeleted, handleAttachmentUploaded, handleAttachmentDownloaded, handleUserTyping, handleWebSocketError]);

  // Debug: Log when otherUserTyping state changes
  useEffect(() => {
    console.log('[ChatWindow] otherUserTyping state changed:', otherUserTyping);
  }, [otherUserTyping]);

  // Note: Message removal is now handled by the backend when new messages arrive
  // Messages are only deleted when BOTH participants have read them
  // The frontend receives 'messages_deleted' events to update the UI

  // Handle browser tab/window close or navigation away
  useEffect(() => {
    if (!sessionId || isTerminating) return;

    const handleBeforeUnload = (e) => {
      // Skip if already terminating
      if (isTerminatingRef.current) {
        return;
      }
      // Standard way to show browser warning
      e.preventDefault();
      e.returnValue = 'Leaving this page will terminate the chat session and all data will be permanently lost. Are you sure you want to leave?';
      return e.returnValue;
    };

    // Add beforeunload listener for browser navigation (tab close, refresh, external links, etc.)
    window.addEventListener('beforeunload', handleBeforeUnload);

    // Handle browser back/forward buttons
    const handlePopState = async (e) => {
      // Skip if already terminating (e.g., user clicked Terminate Chat button)
      if (isTerminatingRef.current) {
        return; // Let navigation proceed without confirmation
      }
      
      const confirmed = window.confirm('Leaving this page will terminate the chat session and all data will be permanently lost. Are you sure you want to leave?');
      if (confirmed) {
        isTerminatingRef.current = true;
        setIsTerminating(true);
        try {
          await chatsAPI.closeSession(sessionId);
        } catch (err) {
          console.error('Error terminating session on navigation:', err);
        }
        // Navigation will proceed naturally
      } else {
        // Prevent navigation by pushing state back
        e.preventDefault();
        window.history.pushState(null, '', window.location.pathname);
      }
    };

    // Push a state to enable back button detection
    window.history.pushState(null, '', window.location.pathname);
    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('popstate', handlePopState);
    };
  }, [sessionId, isTerminating]);

  // Create a wrapper function for navigation that checks termination
  const navigateWithTermination = useCallback(async (to) => {
    if (isTerminating || isTerminatingRef.current) {
      navigate(to);
      return;
    }

    const confirmed = window.confirm('Leaving this page will terminate the chat session and all data will be permanently lost. Are you sure you want to leave?');
    if (confirmed) {
      isTerminatingRef.current = true;
      setIsTerminating(true);
      try {
        await chatsAPI.closeSession(sessionId);
      } catch (err) {
        console.error('Error terminating session on navigation:', err);
      }
      navigate(to);
    }
  }, [sessionId, navigate, isTerminating]);

  useEffect(() => {
    // Scroll to bottom when messages change
    scrollToBottom();
  }, [messages]);

  // Poll for new messages as a fallback if WebSocket fails
  // This ensures messages appear even if WebSocket has issues
  useEffect(() => {
    if (!sessionId || !cipherKey) return;

    let pollCount = 0;
    const pollInterval = setInterval(async () => {
      pollCount++;
      try {
        const response = await chatsAPI.getMessages(sessionId);
        const newMessages = response.data.messages || [];
        
        // Sync with server: completely replace local state with server state
        // This ensures both participants see the EXACT same conversation
        setMessages(prev => {
          // Sort server messages by order to ensure consistent display
          const serverMessagesSorted = newMessages.sort((a, b) => {
            if (a.message_order && b.message_order) {
              return a.message_order - b.message_order;
            }
            return new Date(a.created_at) - new Date(b.created_at);
          });
          
          // Check if there are any differences
          const prevIds = prev.map(m => m.id).sort().join(',');
          const serverIds = serverMessagesSorted.map(m => m.id).sort().join(',');
          
          // Log message details for debugging
          if (prevIds !== serverIds || prev.length !== serverMessagesSorted.length) {
            console.log(`[ChatWindow] Polling sync: ${prev.length} -> ${serverMessagesSorted.length} messages (ensuring perfect sync)`);
            console.log(`[ChatWindow] Server messages:`, serverMessagesSorted.map(m => `id=${m.id}, order=${m.message_order}, sender=${m.sender_id}`));
            console.log(`[ChatWindow] Previous messages:`, prev.map(m => `id=${m.id}, order=${m.message_order}, sender=${m.sender_id}`));
            
            // IMPORTANT: Always use server state as source of truth
            // This ensures BOTH participants see IDENTICAL screens
            // Server state is authoritative - if a message is missing from server, it was deleted
            // and both participants must see it removed
            return serverMessagesSorted;
          }
          
          // No changes, keep current state
          return prev;
        });
        
        // Log polling status every 10 polls (20 seconds)
        if (pollCount % 10 === 0) {
          console.log('[ChatWindow] Polling active, WebSocket connected:', chatWebSocket.isConnected());
        }
      } catch (err) {
        // Silently fail - WebSocket is primary method
        if (pollCount % 10 === 0) {
          console.debug('[ChatWindow] Polling error (non-critical):', err);
        }
      }
    }, 1000); // Poll every 1 second for faster updates

    return () => clearInterval(pollInterval);
  }, [sessionId, cipherKey]);

  const loadSession = async () => {
    try {
      setLoading(true);
      setError('');
      
      const response = await chatsAPI.getSession(sessionId);
      setSession(response.data.session);
      setCipherKey(response.data.cipherKey);
      
      // Reset cipher reset state on session load - only WebSocket events should trigger pending state
      setCipherResetPending(false);
      setCipherResetAcknowledged(false);
      setCipherResetRequestedBy(null);
      
      // Join session
      await chatsAPI.joinSession(sessionId);
      
      // Load initial messages
      await loadMessages();
    } catch (err) {
      console.error('Error loading chat session:', err);
      setError(err.response?.data?.message || 'Failed to load chat session');
    } finally {
      setLoading(false);
    }
  };

  const loadMessages = async () => {
    try {
      const response = await chatsAPI.getMessages(sessionId);
      const messages = response.data.messages || [];
      // Sort by message_order to ensure consistent display for both participants
      const sortedMessages = messages.sort((a, b) => {
        if (a.message_order && b.message_order) {
          return a.message_order - b.message_order;
        }
        return new Date(a.created_at) - new Date(b.created_at);
      });
      console.log(`[ChatWindow] Loaded ${sortedMessages.length} messages (ensuring sync with other participant)`);
      console.log(`[ChatWindow] Messages:`, sortedMessages.map(m => `id=${m.id}, order=${m.message_order}, sender=${m.sender_id}`));
      // IMPORTANT: Set ALL messages from server, regardless of sender - both participants must see identical screens
      setMessages(sortedMessages);
      
      // Fetch attachments for all messages
      const attachmentPromises = sortedMessages.map(async (message) => {
        try {
          const attachmentResponse = await chatsAPI.getMessageAttachment(sessionId, message.id);
          if (attachmentResponse.data && attachmentResponse.data.id) {
            return {
              messageId: message.id,
              attachment: {
                id: attachmentResponse.data.id,
                filename: attachmentResponse.data.filename,
                fileSize: attachmentResponse.data.file_size,
                mimeType: attachmentResponse.data.mime_type,
                downloaded: attachmentResponse.data.downloaded_by_recipient === 1
              }
            };
          }
        } catch (err) {
          // Message doesn't have an attachment, ignore error
          if (err.response?.status !== 404) {
            console.debug(`[ChatWindow] Error fetching attachment for message ${message.id}:`, err);
          }
        }
        return null;
      });
      
      const attachmentResults = await Promise.all(attachmentPromises);
      const attachmentsMap = new Map();
      attachmentResults.forEach(result => {
        if (result && result.attachment) {
          attachmentsMap.set(result.messageId, result.attachment);
        }
      });
      
      if (attachmentsMap.size > 0) {
        console.log(`[ChatWindow] Loaded ${attachmentsMap.size} attachment(s) for messages`);
        setMessageAttachments(prev => {
          const newMap = new Map(prev);
          attachmentsMap.forEach((attachment, messageId) => {
            newMap.set(messageId, attachment);
            console.log(`[ChatWindow] Added attachment for message ${messageId}:`, attachment);
          });
          return newMap;
        });
      }
    } catch (err) {
      console.error('Error loading messages:', err);
    }
  };


  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file size (10MB limit)
    const maxSize = 10 * 1024 * 1024; // 10MB
    if (file.size > maxSize) {
      setError(`File size exceeds 10MB limit. Selected file: ${(file.size / 1024 / 1024).toFixed(2)}MB`);
      e.target.value = ''; // Clear input
      return;
    }

    // Validate file type (basic check - backend does full validation)
    const allowedTypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'text/csv',
      'application/csv',
      'text/comma-separated-values',
      'text/x-csv',
      'image/jpeg',
      'image/png',
      'image/gif',
      'image/webp',
      'video/mp4',
      'video/x-msvideo',
      'video/quicktime',
      'video/x-matroska',
      'video/webm',
      'audio/mpeg',
      'audio/wav',
      'audio/x-wav',
      'audio/ogg',
      'audio/webm',
      'audio/aac',
      'audio/flac',
      'application/zip',
      'application/x-rar-compressed',
      'application/x-7z-compressed',
      'application/x-tar',
      'application/gzip'
    ];

    if (!allowedTypes.includes(file.type) && !file.name.toLowerCase().endsWith('.csv')) {
      setError(`File type not allowed: ${file.type || 'unknown'}`);
      e.target.value = ''; // Clear input
      return;
    }

    setAttachmentFile(file);
    setError('');
  };

  const handleAttachmentUpload = async (messageId) => {
    if (!attachmentFile || !messageId || uploadingAttachment) {
      return;
    }

    setUploadingAttachment(true);
    setError('');

    try {
      const response = await chatsAPI.uploadAttachment(sessionId, messageId, attachmentFile);
      console.log('[ChatWindow] Attachment uploaded successfully');
      
      // Add attachment to local state so sender can see it too
      if (response.data && response.data.id) {
        setMessageAttachments(prev => {
          const newMap = new Map(prev);
          newMap.set(messageId, {
            id: response.data.id,
            filename: response.data.filename,
            fileSize: response.data.file_size,
            mimeType: response.data.mime_type,
            downloaded: false
          });
          return newMap;
        });
      }
      
      setAttachmentFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (err) {
      console.error('Error uploading attachment:', err);
      setError(err.response?.data?.message || 'Failed to upload attachment');
    } finally {
      setUploadingAttachment(false);
    }
  };

  const handleAttachmentDownload = async (messageId, attachmentId) => {
    try {
      const response = await chatsAPI.downloadAttachment(sessionId, messageId, attachmentId);
      
      // Get attachment metadata to determine filename
      const attachment = messageAttachments.get(messageId);
      const filename = attachment?.filename || 'attachment';

      // Create blob URL and trigger download
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      // Remove attachment from UI immediately (backend already deleted it and notified sender via WebSocket)
      // The WebSocket event will also trigger removal, but we do it here for immediate feedback
      setMessageAttachments(prev => {
        const newMap = new Map(prev);
        newMap.delete(messageId);
        return newMap;
      });
      console.log(`[ChatWindow] Attachment ${attachmentId} downloaded and removed from message ${messageId}`);
    } catch (err) {
      console.error('Error downloading attachment:', err);
      setError(err.response?.data?.message || 'Failed to download attachment');
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    
    if (!newMessage.trim() || !cipherKey || sending) {
      return;
    }

    // Stop typing indicator when message is sent
    if (typingSentRef.current && chatWebSocket.isConnected() && sessionId) {
      chatWebSocket.sendTypingStop(sessionId);
      typingSentRef.current = false;
    }
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    if (typingDelayTimeoutRef.current) {
      clearTimeout(typingDelayTimeoutRef.current);
    }

    const messageText = newMessage.trim();
    setNewMessage('');
    setSending(true);
    setError('');

    try {
      let sentMessageId = null;
      
      // Try WebSocket first if connected
      if (chatWebSocket.isConnected()) {
        console.log('[ChatWindow] Sending message via WebSocket:', messageText);
        chatWebSocket.sendMessage(messageText, cipherKey);
        // Message will appear via 'new_message' WebSocket event
        // We'll need to wait for the message ID to upload attachment
      } else {
        // Fallback to REST API if WebSocket not available
        console.log('[ChatWindow] WebSocket not connected, using REST API fallback');
        const response = await chatsAPI.sendMessage(sessionId, messageText, cipherKey);
        
        // Add message to state immediately
        if (response.data.chatMessage) {
          sentMessageId = response.data.chatMessage.id;
          const currentUserId = parseInt(JSON.parse(localStorage.getItem('user') || '{}').id || '0');
          setMessages(prev => {
            const updated = [...prev, {
              id: response.data.chatMessage.id,
              sender_id: currentUserId,
              message: messageText,
              message_order: response.data.chatMessage.message_order,
              created_at: response.data.chatMessage.created_at
            }];
            return updated.sort((a, b) => {
              if (a.message_order && b.message_order) {
                return a.message_order - b.message_order;
              }
              return new Date(a.created_at) - new Date(b.created_at);
            });
          });
        }
      }

      // Upload attachment if one was selected
      if (attachmentFile) {
        // If we have the message ID, upload immediately
        if (sentMessageId) {
          await handleAttachmentUpload(sentMessageId);
        } else {
          // If using WebSocket, wait for message_sent event to get the message ID
          // We'll handle this in handleMessageSent
        }
      }
    } catch (err) {
      console.error('Error sending message:', err);
      setError('Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const handleResetCipher = async () => {
    if (!window.confirm('WARNING: Resetting the cipher key will TERMINATE ALL PREVIOUS MESSAGES in this chat. The chat will start over with a new encryption key. Both participants must acknowledge the reset to proceed. Are you sure you want to continue?')) {
      return;
    }

    try {
      await chatsAPI.resetCipher(sessionId);
      setCipherResetPending(true);
      setCipherResetAcknowledged(false);
    } catch (err) {
      console.error('Error resetting cipher:', err);
      setError('Failed to reset cipher key');
    }
  };

  const handleAcknowledgeCipher = async () => {
    try {
      // Use WebSocket if connected, otherwise fallback to REST API
      if (chatWebSocket.isConnected()) {
        console.log('[ChatWindow] Acknowledging cipher via WebSocket');
        chatWebSocket.acknowledgeCipher();
        // The WebSocket handler will update the state via handleCipherAcknowledged callback
      } else {
        console.log('[ChatWindow] WebSocket not connected, using REST API fallback');
        const response = await chatsAPI.acknowledgeCipher(sessionId);
        // Update cipher key if provided
        if (response.data.newCipherKey) {
          setCipherKey(response.data.newCipherKey);
        }
        setCipherResetAcknowledged(true);
        // If all acknowledged, clear pending state
        if (response.data.allAcknowledged) {
          setCipherResetPending(false);
        }
      }
    } catch (err) {
      console.error('Error acknowledging cipher:', err);
      setError('Failed to acknowledge cipher reset');
    }
  };

  const handleLineRead = async (messageId, lineIndex) => {
    // Get current read state
    const currentReadSet = new Set(readLines.get(messageId) || []);
    currentReadSet.add(lineIndex);
    
    // Update read lines state immediately for UI feedback
    setReadLines(prev => {
      const newMap = new Map(prev);
      newMap.set(messageId, currentReadSet);
      return newMap;
    });

    // Check if this is the last line to read
    const message = messages.find(m => m.id === messageId);
    if (message && message.message) {
      const lines = message.message.split('\n');
      // Filter out empty lines for counting purposes (but still track them)
      const nonEmptyLines = lines.filter(line => line.trim().length > 0);
      const totalLines = lines.length; // Use total lines including empty ones
      
      // If all lines are now read, mark as read on server
      // Server will delete when BOTH participants have read it
      if (currentReadSet.size >= totalLines) {
        console.log(`[ChatWindow] All lines read for message ${messageId}, marking as read on server`);
        try {
          // Mark as read on server (will delete when both participants have read)
          await chatsAPI.markMessageRead(sessionId, messageId);
          chatWebSocket.markMessageRead(messageId, parseInt(sessionId));
          
          // Don't remove from UI yet - wait for server to notify when both have read
          // The message will be removed when the next message arrives or via messages_deleted event
        } catch (err) {
          console.error('Error marking message as read:', err);
        }
      } else {
        console.log(`[ChatWindow] Line ${lineIndex} read for message ${messageId}. Read: ${currentReadSet.size}/${totalLines}`);
      }
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const renderMessage = (message) => {
    if (!message.message) return null;
    
    const lines = message.message.split('\n');
    const readSet = readLines.get(message.id) || new Set();
    const currentUserId = parseInt(JSON.parse(localStorage.getItem('user') || '{}').id || '0');
    const isOwnMessage = message.sender_id === currentUserId;
    const attachment = messageAttachments.get(message.id);
    
    // Get username for the sender
    let senderUsername = 'Unknown';
    if (session && session.participants) {
      const senderParticipant = session.participants.find(p => p.user_id === message.sender_id);
      if (senderParticipant) {
        senderUsername = senderParticipant.username || senderParticipant.email || 'Unknown';
      }
    }
    
    // Format timestamp: "username: 10:30:21 PM"
    const timestamp = new Date(message.created_at).toLocaleTimeString('en-US', { 
      hour: 'numeric', 
      minute: '2-digit', 
      second: '2-digit',
      hour12: true 
    });
    const timestampText = `${senderUsername}: ${timestamp}`;
    
    // For own messages, show all lines immediately (no redaction)
    // For received messages, apply one-line-at-a-time reading

    return (
      <div
        key={message.id}
        className={`mb-4 ${isOwnMessage ? 'text-right' : 'text-left'}`}
      >
        <div className={`inline-block max-w-xs lg:max-w-md px-4 py-2 rounded-lg ${
          isOwnMessage
            ? 'bg-blue-600 text-white'
            : 'bg-gray-200 dark:bg-gray-700 text-gray-900 dark:text-gray-100'
        }`}>
          {lines.map((line, lineIndex) => {
            // For own messages, show all lines immediately
            if (isOwnMessage) {
              return (
                <div key={lineIndex} className="mb-1">
                  <span>{line || '\u00A0'}</span>
                </div>
              );
            }
            
            // For received messages, apply one-line-at-a-time reading
            const isRead = readSet.has(lineIndex);
            // Find the first unread line index
            const firstUnreadIndex = lines.findIndex((_, idx) => !readSet.has(idx));
            // Show this line if it's read, or if it's the first unread line (only one visible at a time)
            const shouldShow = isRead || lineIndex === firstUnreadIndex;
            
            return (
              <div
                key={lineIndex}
                className={`mb-1 ${shouldShow ? '' : 'opacity-0 select-none pointer-events-none'}`}
                style={{
                  minHeight: shouldShow ? 'auto' : '1.5em',
                  userSelect: shouldShow ? 'auto' : 'none'
                }}
              >
                {shouldShow ? (
                  <span
                    onClick={() => !isRead && handleLineRead(message.id, lineIndex)}
                    className={isRead ? '' : 'cursor-pointer hover:underline'}
                  >
                    {line || '\u00A0'}
                  </span>
                ) : (
                  <span className="text-gray-400 dark:text-gray-500 select-none">••••••••</span>
                )}
              </div>
            );
          })}
          
          {/* Attachment indicator - shown to both sender and recipient */}
          {attachment && !attachment.downloaded && (
            <div className={`mt-2 pt-2 border-t ${isOwnMessage ? 'border-blue-400' : 'border-gray-300 dark:border-gray-600'}`}>
              <div className={`flex items-center justify-between mb-1 ${isOwnMessage ? 'text-white' : ''}`}>
                <div className="flex items-center space-x-2">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                  </svg>
                  <span className="text-xs truncate max-w-[200px]">{attachment.filename}</span>
                  <span className={`text-xs ${isOwnMessage ? 'opacity-90' : 'opacity-75'}`}>
                    ({(attachment.fileSize / 1024).toFixed(1)} KB)
                  </span>
                </div>
                {!isOwnMessage && (
                  <button
                    onClick={() => handleAttachmentDownload(message.id, attachment.id)}
                    className="px-2 py-1 text-xs bg-blue-600 dark:bg-blue-700 text-white rounded hover:bg-blue-700 dark:hover:bg-blue-600"
                  >
                    Download
                  </button>
                )}
              </div>
              <p className={`text-xs italic mt-1 ${isOwnMessage ? 'text-white opacity-90' : 'opacity-75'}`}>
                Note: File will be deleted from chat once downloaded.
              </p>
            </div>
          )}
        </div>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
          {timestampText}
        </p>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600 dark:text-gray-400">Loading chat...</p>
        </div>
      </div>
    );
  }

  if (error && !session) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <p className="text-red-600 dark:text-red-400 mb-4">{error}</p>
          <button
            onClick={() => navigateWithTermination('/bookmarks')}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  const currentUserId = parseInt(JSON.parse(localStorage.getItem('user') || '{}').id || '0');
  const otherParticipant = session?.participants?.find(p => p.user_id !== currentUserId);

  return (
    <div className="flex flex-col h-screen bg-white dark:bg-gray-900">
      {/* Header */}
      <div className="border-b border-gray-200 dark:border-gray-700 p-4 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">
            Chat with {otherParticipant?.username || 'User'}
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            End-to-end encrypted • Messages disposed after reading
            {wsConnected ? (
              <span className="ml-2 text-green-600 dark:text-green-400">● Real-time</span>
            ) : (
              <span className="ml-2 text-yellow-600 dark:text-yellow-400">● Polling (1s)</span>
            )}
          </p>
        </div>
        <div className="flex items-center space-x-2">
          {cipherResetPending && !cipherResetAcknowledged && (
            <button
              onClick={handleAcknowledgeCipher}
              className="px-3 py-1.5 bg-yellow-600 text-white text-sm rounded hover:bg-yellow-700"
            >
              Acknowledge Cipher Reset
            </button>
          )}
          <button
            onClick={handleResetCipher}
            className="px-3 py-1.5 bg-red-600 text-white text-sm rounded hover:bg-red-700"
            disabled={cipherResetPending}
          >
            Reset Cipher
          </button>
          <button
            onClick={async () => {
              if (isTerminating || isTerminatingRef.current) return; // Prevent double-clicks
              
              if (window.confirm('Are you sure you want to terminate this chat? All chat data will be permanently lost.')) {
                // Set ref immediately (synchronous) to prevent other handlers from firing
                isTerminatingRef.current = true;
                setIsTerminating(true);
                
                try {
                  const response = await chatsAPI.closeSession(sessionId);
                  console.log('[ChatWindow] Chat session terminated:', response);
                  // Wait a bit longer to ensure backend has processed the close
                  await new Promise(resolve => setTimeout(resolve, 500));
                  // Navigate directly - ref will prevent other handlers from showing confirmations
                  navigate('/chat', { replace: true });
                } catch (err) {
                  console.error('Error terminating session:', err);
                  isTerminatingRef.current = false; // Reset on error
                  setIsTerminating(false);
                  setError('Failed to terminate chat session');
                }
              }
            }}
            disabled={isTerminating}
            className="px-3 py-1.5 bg-red-600 dark:bg-red-700 text-white text-sm rounded hover:bg-red-700 dark:hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Terminate Chat
          </button>
        </div>
      </div>

      {/* Cipher Reset Alert */}
      {cipherResetPending && (
        <div className="bg-yellow-50 dark:bg-yellow-900/20 border-b border-yellow-200 dark:border-yellow-800 p-3">
          <p className="text-sm text-yellow-800 dark:text-yellow-200 font-semibold mb-1">
            WARNING: Cipher key has been reset
          </p>
          <p className="text-sm text-yellow-800 dark:text-yellow-200">
            {cipherResetAcknowledged
              ? 'You have acknowledged the cipher reset. Waiting for other participant to acknowledge. Once both acknowledge, ALL PREVIOUS MESSAGES WILL BE TERMINATED and the chat will start over with a new encryption key.'
              : 'The cipher key has been reset. ALL PREVIOUS MESSAGES WILL BE TERMINATED and the chat will start over. Please acknowledge to continue. Both participants must acknowledge for the reset to complete.'}
          </p>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 ? (
          <div className="text-center text-gray-500 dark:text-gray-400 mt-8">
            <p>No messages yet. Start the conversation!</p>
            <p className="text-sm mt-2">Messages are encrypted and disposed after reading.</p>
          </div>
        ) : (
          messages.map(renderMessage)
        )}
        {/* Typing Indicator */}
        {otherUserTyping && (
          <div className="px-4 py-2 text-sm text-gray-500 dark:text-gray-400 italic animate-pulse bg-gray-50 dark:bg-gray-800/50 border-t border-gray-200 dark:border-gray-700">
            <span className="inline-block">✎ {otherUserTyping.username} is typing...</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Error Display */}
      {error && (
        <div className="px-4 py-2 bg-red-100 dark:bg-red-900/30 border-t border-red-200 dark:border-red-800">
          <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
        </div>
      )}

      {/* Message Input */}
      <form onSubmit={handleSendMessage} className="border-t border-gray-200 dark:border-gray-700 p-4">
        {attachmentFile && (
          <div className="mb-2 flex items-center justify-between bg-blue-50 dark:bg-blue-900/20 px-3 py-2 rounded-lg">
            <div className="flex items-center space-x-2">
              <svg className="w-4 h-4 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
              </svg>
              <span className="text-sm text-gray-700 dark:text-gray-300 truncate max-w-[300px]">
                {attachmentFile.name} ({(attachmentFile.size / 1024).toFixed(1)} KB)
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setAttachmentFile(null);
                if (fileInputRef.current) {
                  fileInputRef.current.value = '';
                }
              }}
              className="text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        )}
        <div className="flex space-x-2">
          <input
            ref={fileInputRef}
            type="file"
            onChange={handleFileSelect}
            className="hidden"
            accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.jpg,.jpeg,.png,.gif,.webp,.mp4,.avi,.mov,.mkv,.webm,.mp3,.wav,.ogg,.aac,.flac,.zip,.rar,.7z,.tar,.gz"
            disabled={sending || !cipherKey || cipherResetPending || uploadingAttachment}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={sending || !cipherKey || cipherResetPending || uploadingAttachment}
            className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            title="Attach file (10MB max)"
          >
            <svg className="w-5 h-5 text-gray-600 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
            </svg>
          </button>
          <input
            type="text"
            value={newMessage}
            onChange={(e) => {
              const value = e.target.value;
              setNewMessage(value);
              
              // Send typing indicator when user starts typing (after 500ms delay)
              if (value.trim() && chatWebSocket.isConnected() && sessionId && cipherKey) {
                console.log('[ChatWindow] User typing detected, typingSentRef:', typingSentRef.current);
                
                // Clear existing delay timeout
                if (typingDelayTimeoutRef.current) {
                  clearTimeout(typingDelayTimeoutRef.current);
                  typingDelayTimeoutRef.current = null;
                }
                
                if (!typingSentRef.current) {
                  console.log('[ChatWindow] Setting up typing start timeout (500ms delay)');
                  // Capture sessionId in closure to ensure it's available in timeout
                  const capturedSessionId = sessionId;
                  // Wait 500ms before sending "typing" to avoid spamming
                  typingDelayTimeoutRef.current = setTimeout(() => {
                    console.log('[ChatWindow] Typing start timeout fired, checking conditions...');
                    console.log('[ChatWindow] WebSocket connected:', chatWebSocket.isConnected());
                    console.log('[ChatWindow] SessionId (captured):', capturedSessionId);
                    console.log('[ChatWindow] SessionId (current):', sessionId);
                    if (chatWebSocket.isConnected() && capturedSessionId) {
                      console.log('[ChatWindow] Conditions met, sending typing start');
                      chatWebSocket.sendTypingStart(capturedSessionId);
                      typingSentRef.current = true;
                      console.log('[ChatWindow] ✓ Typing start sent, typingSentRef set to true');
                    } else {
                      console.log('[ChatWindow] ✗ Conditions not met: connected=', chatWebSocket.isConnected(), 'sessionId=', capturedSessionId);
                    }
                  }, 500);
                } else {
                  console.log('[ChatWindow] Typing already sent, skipping start');
                }
                
                // Clear existing timeout
                if (typingTimeoutRef.current) {
                  clearTimeout(typingTimeoutRef.current);
                  typingTimeoutRef.current = null;
                }
                
                // Send "stop typing" after 3 seconds of inactivity
                typingTimeoutRef.current = setTimeout(() => {
                  console.log('[ChatWindow] Typing inactivity timeout fired (3s)');
                  if (chatWebSocket.isConnected() && sessionId && typingSentRef.current) {
                    chatWebSocket.sendTypingStop(sessionId);
                    typingSentRef.current = false;
                    console.log('[ChatWindow] Typing stop sent due to inactivity');
                  }
                }, 3000);
              } else if (!value.trim()) {
                // If input is cleared, stop typing immediately
                console.log('[ChatWindow] Input cleared, stopping typing');
                if (typingSentRef.current && chatWebSocket.isConnected() && sessionId) {
                  chatWebSocket.sendTypingStop(sessionId);
                  typingSentRef.current = false;
                }
                if (typingTimeoutRef.current) {
                  clearTimeout(typingTimeoutRef.current);
                  typingTimeoutRef.current = null;
                }
                if (typingDelayTimeoutRef.current) {
                  clearTimeout(typingDelayTimeoutRef.current);
                  typingDelayTimeoutRef.current = null;
                }
              }
            }}
            placeholder="Type a message..."
            className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
            disabled={sending || !cipherKey || cipherResetPending || uploadingAttachment}
          />
          <button
            type="submit"
            disabled={sending || (!newMessage.trim() && !attachmentFile) || !cipherKey || cipherResetPending || uploadingAttachment}
            className="px-6 py-2 bg-blue-600 dark:bg-blue-700 text-white rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {uploadingAttachment ? 'Uploading...' : sending ? 'Sending...' : 'Send'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default ChatWindow;

