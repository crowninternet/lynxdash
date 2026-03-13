/**
 * WebSocket client for real-time chat communication
 */

class ChatWebSocket {
  constructor() {
    this.ws = null;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectDelay = 1000; // Start with 1 second
    this.messageHandlers = new Map();
    this.isConnecting = false;
    this.currentSessionId = null;
    this.pendingOnConnect = null; // Store onConnect callback until server confirms
  }

  /**
   * Connect to WebSocket server
   * @param {string} token - JWT access token
   * @param {Function} onConnect - Callback when connected
   * @param {Function} onError - Callback on error
   */
  connect(token, onConnect, onError) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      console.log('[ChatWS] Already connected');
      if (onConnect) {
        // Call immediately if already connected
        setTimeout(() => onConnect(), 0);
      }
      return;
    }

    if (this.isConnecting) {
      console.log('[ChatWS] Connection already in progress, queuing onConnect callback');
      // Store the callback to call when connection is confirmed
      if (onConnect) {
        // If there's already a pending callback, chain them
        const previousCallback = this.pendingOnConnect;
        this.pendingOnConnect = () => {
          if (previousCallback) previousCallback();
          onConnect();
        };
      }
      return;
    }

    this.isConnecting = true;
    // Store onConnect callback to call when server confirms connection
    this.pendingOnConnect = onConnect;

    try {
      // Determine WebSocket URL
      const getWebSocketUrl = () => {
        if (typeof window === 'undefined') return null;
        
        const hostname = window.location.hostname;
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        
        // Use relative URL for production domains
        if (hostname !== 'localhost' && 
            hostname !== '127.0.0.1' && 
            !hostname.startsWith('192.168.') &&
            !hostname.startsWith('10.') &&
            !hostname.startsWith('172.')) {
          return `${protocol}//${window.location.host}/api/chats/ws?token=${token}`;
        }
        
        // For local development
        const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3001';
        const wsProtocol = apiUrl.startsWith('https') ? 'wss' : 'ws';
        const wsHost = apiUrl.replace(/^https?:\/\//, '').replace(/\/$/, '');
        return `${wsProtocol}://${wsHost}/api/chats/ws?token=${token}`;
      };

      const wsUrl = getWebSocketUrl();
      if (!wsUrl) {
        throw new Error('Unable to determine WebSocket URL');
      }

      console.log('[ChatWS] Connecting to:', wsUrl.replace(/token=[^&]+/, 'token=***'));
      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        console.log('[ChatWS] WebSocket opened, waiting for connection confirmation...');
        this.isConnecting = false;
        this.reconnectAttempts = 0;
        this.reconnectDelay = 1000;
        // Don't call onConnect yet - wait for 'connected' message from server
      };

      this.ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          console.log('[ChatWS] Raw message received:', message);
          // Handle 'connected' message immediately before other handlers
          if (message.type === 'connected') {
            console.log('[ChatWS] Connection confirmed by server, user:', message.userId);
            // Call onConnect if it was provided during connect()
            if (this.pendingOnConnect) {
              const callback = this.pendingOnConnect;
              this.pendingOnConnect = null;
              callback();
            }
          }
          // Then handle the message normally (which will trigger registered handlers)
          this.handleMessage(message);
        } catch (error) {
          console.error('[ChatWS] Error parsing message:', error);
        }
      };

      this.ws.onerror = (error) => {
        console.error('[ChatWS] Error:', error);
        this.isConnecting = false;
        if (onError) onError(error);
      };

      this.ws.onclose = (event) => {
        console.log('[ChatWS] Disconnected:', event.code, event.reason);
        this.isConnecting = false;
        this.currentSessionId = null;
        
        // Attempt to reconnect if not a normal closure
        if (event.code !== 1000 && this.reconnectAttempts < this.maxReconnectAttempts) {
          this.reconnectAttempts++;
          const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1); // Exponential backoff
          console.log(`[ChatWS] Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})`);
          setTimeout(() => {
            this.connect(token, onConnect, onError);
          }, delay);
        }
      };

    } catch (error) {
      console.error('[ChatWS] Connection error:', error);
      this.isConnecting = false;
      if (onError) onError(error);
    }
  }

  /**
   * Disconnect from WebSocket server
   */
  disconnect() {
    if (this.ws) {
      this.ws.close(1000, 'Client disconnect');
      this.ws = null;
    }
    this.currentSessionId = null;
    this.reconnectAttempts = this.maxReconnectAttempts; // Prevent reconnection
  }

  /**
   * Check if connected
   */
  isConnected() {
    return this.ws && this.ws.readyState === WebSocket.OPEN;
  }

  /**
   * Join a chat session
   * @param {number} sessionId - Chat session ID
   */
  joinSession(sessionId) {
    if (!this.isConnected()) {
      console.error('[ChatWS] Not connected, cannot join session');
      return;
    }

    console.log('[ChatWS] Joining session:', sessionId);
    this.currentSessionId = sessionId;
    this.send({
      type: 'join_session',
      sessionId
    });
  }

  /**
   * Send a message
   * @param {string} messageText - Message text
   * @param {string} cipherKey - Chat session cipher key
   */
  sendMessage(messageText, cipherKey) {
    if (!this.isConnected()) {
      console.error('[ChatWS] Not connected, cannot send message');
      return;
    }
    
    if (!this.currentSessionId) {
      console.error('[ChatWS] No session joined, cannot send message');
      return;
    }

    console.log('[ChatWS] Sending message to session:', this.currentSessionId);
    this.send({
      type: 'send_message',
      sessionId: this.currentSessionId,
      messageText,
      cipherKey
    });
  }

  /**
   * Mark message as read
   * @param {number} messageId - Message ID
   * @param {number} sessionId - Session ID (optional, will use currentSessionId if not provided)
   */
  markMessageRead(messageId, sessionId = null) {
    if (!this.isConnected()) {
      console.error('[ChatWS] Not connected');
      return;
    }

    this.send({
      type: 'message_read',
      messageId,
      sessionId: sessionId || this.currentSessionId
    });
  }

  /**
   * Reset cipher key
   */
  resetCipher() {
    if (!this.isConnected() || !this.currentSessionId) {
      console.error('[ChatWS] Not connected or no session');
      return;
    }

    this.send({
      type: 'reset_cipher',
      sessionId: this.currentSessionId
    });
  }

  /**
   * Acknowledge cipher key reset
   */
  acknowledgeCipher() {
    if (!this.isConnected() || !this.currentSessionId) {
      console.error('[ChatWS] Not connected or no session');
      return;
    }

    this.send({
      type: 'acknowledge_cipher',
      sessionId: this.currentSessionId
    });
  }

  /**
   * Send typing start indicator
   * @param {number} sessionId - Chat session ID (optional, uses currentSessionId if not provided)
   */
  sendTypingStart(sessionId = null) {
    if (!this.isConnected()) {
      console.error('[ChatWS] Not connected, cannot send typing indicator');
      return;
    }
    
    const targetSessionId = sessionId || this.currentSessionId;
    if (!targetSessionId) {
      console.error('[ChatWS] No session ID provided for typing indicator');
      return;
    }

    console.log('[ChatWS] Sending typing start indicator for session:', targetSessionId);
    this.send({
      type: 'typing_start',
      sessionId: targetSessionId
    });
  }

  /**
   * Send typing stop indicator
   * @param {number} sessionId - Chat session ID (optional, uses currentSessionId if not provided)
   */
  sendTypingStop(sessionId = null) {
    if (!this.isConnected()) {
      console.error('[ChatWS] Not connected, cannot send typing stop');
      return;
    }
    
    const targetSessionId = sessionId || this.currentSessionId;
    if (!targetSessionId) {
      console.error('[ChatWS] No session ID provided for typing stop');
      return;
    }

    console.log('[ChatWS] Sending typing stop indicator for session:', targetSessionId);
    this.send({
      type: 'typing_stop',
      sessionId: targetSessionId
    });
  }

  /**
   * Send raw message
   * @param {Object} message - Message object
   */
  send(message) {
    if (!this.isConnected()) {
      console.error('[ChatWS] Cannot send: not connected', message);
      return;
    }

    try {
      console.log('[ChatWS] Sending WebSocket message:', message.type);
      this.ws.send(JSON.stringify(message));
    } catch (error) {
      console.error('[ChatWS] Error sending message:', error, message);
    }
  }

  /**
   * Register message handler
   * @param {string} type - Message type
   * @param {Function} handler - Handler function
   */
  on(type, handler) {
    if (!this.messageHandlers.has(type)) {
      this.messageHandlers.set(type, []);
    }
    this.messageHandlers.get(type).push(handler);
  }

  /**
   * Remove message handler
   * @param {string} type - Message type
   * @param {Function} handler - Handler function to remove
   */
  off(type, handler) {
    if (this.messageHandlers.has(type)) {
      const handlers = this.messageHandlers.get(type);
      const index = handlers.indexOf(handler);
      if (index > -1) {
        handlers.splice(index, 1);
      }
    }
  }

  /**
   * Handle incoming message
   * @param {Object} message - Message object
   */
  handleMessage(message) {
    const { type } = message;
    console.log('[ChatWS] Received message:', type, message);
    
    // Note: 'connected' is handled in onmessage before calling handleMessage
    // so we don't need to handle it here again
    
    if (this.messageHandlers.has(type)) {
      const handlers = this.messageHandlers.get(type);
      console.log(`[ChatWS] Calling ${handlers.length} handler(s) for ${type}`);
      handlers.forEach(handler => {
        try {
          handler(message);
        } catch (error) {
          console.error(`[ChatWS] Error in handler for ${type}:`, error);
        }
      });
    } else if (type !== 'connected') {
      // Don't log 'connected' as unhandled since it's handled specially
      console.log('[ChatWS] Unhandled message type:', type, message);
    }
  }
}

// Export singleton instance
export default new ChatWebSocket();

