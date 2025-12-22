import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import chatWebSocket from '../services/chatWebSocket';
import ChatNotification from './ChatNotification';

function ChatNotificationManager({ user }) {
  const [notifications, setNotifications] = useState([]);
  const navigate = useNavigate();
  const accessToken = localStorage.getItem('accessToken');

  // Function to play notification sound
  const playNotificationSound = () => {
    try {
      // Create a simple notification sound using Web Audio API
      const audioContext = new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);
      
      // Configure sound: two-tone chime
      oscillator.frequency.setValueAtTime(800, audioContext.currentTime);
      oscillator.frequency.setValueAtTime(600, audioContext.currentTime + 0.1);
      oscillator.frequency.setValueAtTime(800, audioContext.currentTime + 0.2);
      
      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);
      
      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.3);
    } catch (error) {
      console.error('Error playing notification sound:', error);
      // Fallback: try HTML5 audio if Web Audio API fails
      try {
        const audio = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvmwhBSuBzvLZiTYIGWi77+efTRAMUKfj8LZjHAY4kdfyzHksBSR3x/Dej0AKFF606OuoVRQKRp/g8r5sIQUrgc7y2Yk2CBlou+/nn00QDFCn4/C2YxwGOJHX8sx5LAUkd8fw3o9AChRetOjrqFUU');
        audio.volume = 0.3;
        audio.play().catch(err => console.error('Audio play failed:', err));
      } catch (fallbackError) {
        console.error('Fallback audio also failed:', fallbackError);
      }
    }
  };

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
        
        // Play notification sound
        playNotificationSound();
        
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
        
        // Play notification sound
        playNotificationSound();
        
        setNotifications(prev => [...prev, {
          id: Date.now() + Math.random(),
          type: 'chat_invite',
          sessionId: message.sessionId,
          from: message.from,
          chatUrl: message.chatUrl
        }]);
      } else if (message.type === 'chat_accepted') {
        // Handle chat accepted notification - redirect initiator to chat screen
        console.log('[ChatNotificationManager] Chat accepted, redirecting to chat:', message);
        navigate(`/chat/${message.sessionId}`);
      } else if (message.type === 'notification' && message.notification && message.notification.type === 'chat_accepted') {
        // Handle wrapped notification format
        console.log('[ChatNotificationManager] Chat accepted (wrapped), redirecting to chat:', message.notification);
        navigate(`/chat/${message.notification.sessionId}`);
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

