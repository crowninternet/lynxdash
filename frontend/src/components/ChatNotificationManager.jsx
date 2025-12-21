import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import chatWebSocket from '../services/chatWebSocket';
import ChatNotification from './ChatNotification';

function ChatNotificationManager({ user }) {
  const [notifications, setNotifications] = useState([]);
  const navigate = useNavigate();
  const accessToken = localStorage.getItem('accessToken');

  useEffect(() => {
    if (!user || !accessToken) return;

    // Set up notification handler FIRST, before connecting
    // This ensures handlers are ready when messages arrive
    const notificationHandler = (message) => {
      console.log('[ChatNotificationManager] Received message:', message);
      // Handle notification format: { type: 'notification', notification: { type: 'chat_invite', ... } }
      if (message.type === 'notification' && message.notification && message.notification.type === 'chat_invite') {
        const notification = message.notification;
        console.log('[ChatNotificationManager] Adding chat invite notification:', notification);
        setNotifications(prev => [...prev, {
          id: Date.now() + Math.random(),
          type: 'chat_invite',
          sessionId: notification.sessionId,
          from: notification.from,
          chatUrl: notification.chatUrl
        }]);
      } else if (message.type === 'chat_invite') {
        // Also handle direct chat_invite messages (backward compatibility)
        console.log('[ChatNotificationManager] Adding direct chat invite notification:', message);
        setNotifications(prev => [...prev, {
          id: Date.now() + Math.random(),
          type: 'chat_invite',
          sessionId: message.sessionId,
          from: message.from,
          chatUrl: message.chatUrl
        }]);
      }
    };
    
    // Remove any existing handler first to avoid duplicates
    chatWebSocket.off('notification', notificationHandler);
    // Register handler
    chatWebSocket.on('notification', notificationHandler);

    // Connect to WebSocket for notifications
    // Only connect if not already connected
    if (!chatWebSocket.isConnected()) {
      chatWebSocket.connect(
        accessToken,
        () => {
          console.log('[ChatNotificationManager] WebSocket connected');
        },
        (error) => {
          console.error('[ChatNotificationManager] WebSocket connection error:', error);
        }
      );
    }
    
    return () => {
      chatWebSocket.off('notification', notificationHandler);
    };
  }, [user, accessToken]);

  const handleDismissNotification = (notificationId) => {
    setNotifications(prev => prev.filter(n => n.id !== notificationId));
  };

  return (
    <>
      {notifications.map((notification, index) => (
        <div
          key={notification.id}
          style={{
            top: `${4 + index * 120}px`, // Stack notifications vertically
          }}
          className="fixed right-4 z-[9999]"
        >
          <ChatNotification
            notification={notification}
            onDismiss={() => handleDismissNotification(notification.id)}
          />
        </div>
      ))}
      {/* Debug: Show notification count */}
      {process.env.NODE_ENV === 'development' && notifications.length > 0 && (
        <div className="fixed bottom-4 right-4 bg-yellow-500 text-white p-2 rounded text-xs z-[9999]">
          Notifications: {notifications.length}
        </div>
      )}
    </>
  );
}

export default ChatNotificationManager;

