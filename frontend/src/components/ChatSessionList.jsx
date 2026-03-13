import React, { useState, useEffect } from 'react';
import { chatsAPI } from '../services/api';
import { useNavigate, useLocation } from 'react-router-dom';
import ChatInviteModal from './ChatInviteModal';
import lynxLogoWhite from '../lynx-white.svg';
import lynxLogo from '../lynx.svg';

function ChatSessionList() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showInviteModal, setShowInviteModal] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  
  // Get current user ID to determine if they are the recipient
  const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
  const currentUserId = currentUser?.id;

  useEffect(() => {
    loadSessions();
    
    // Refresh sessions every 2 seconds to catch closed sessions quickly
    const interval = setInterval(loadSessions, 2000);
    return () => clearInterval(interval);
  }, []);

  // Refresh when navigating to this page (e.g., after terminating a chat)
  useEffect(() => {
    if (location.pathname === '/chat') {
      loadSessions();
    }
  }, [location.pathname]);

  // Also refresh when component becomes visible (user navigates back)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        loadSessions();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  const loadSessions = async () => {
    try {
      setError('');
      const response = await chatsAPI.getSessions();
      // Filter out closed sessions (backend should already filter, but double-check)
      const activeSessions = (response.data.sessions || []).filter(
        session => session.status !== 'closed'
      );
      console.log(`[ChatSessionList] Loaded ${activeSessions.length} active sessions (filtered from ${response.data.sessions?.length || 0} total)`);
      setSessions(activeSessions);
    } catch (err) {
      console.error('Error loading chat sessions:', err);
      setError('Failed to load chat sessions');
    } finally {
      setLoading(false);
    }
  };

  const handleSessionClick = (sessionId) => {
    navigate(`/chat/${sessionId}`);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-white dark:bg-gray-900">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600 dark:text-gray-400">Loading chat sessions...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white dark:bg-gray-900">
      {/* Header */}
      <div className="border-b border-gray-200 dark:border-gray-700 p-4 flex items-center justify-between">
        <div className="flex items-center space-x-4">
          {/* Logo */}
          <button
            onClick={() => navigate('/bookmarks')}
            className="flex items-center focus:outline-none"
          >
            <img src={lynxLogo} alt="Lynx" className="h-[40px] sm:h-[50px] w-auto dark:hidden" />
            <img src={lynxLogoWhite} alt="Lynx" className="h-[40px] sm:h-[50px] w-auto hidden dark:block" />
          </button>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Chat Sessions</h1>
        </div>
        <div className="flex items-center space-x-2">
          <button
            onClick={() => navigate('/bookmarks')}
            className="px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
          >
            Dashboard
          </button>
          <button
            onClick={() => setShowInviteModal(true)}
            className="px-4 py-2 bg-blue-600 dark:bg-blue-700 text-white rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors flex items-center space-x-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            <span>New Chat</span>
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto p-4">
        {error && (
          <div className="mb-4 p-3 bg-red-100 dark:bg-red-900/30 border border-red-400 dark:border-red-600 text-red-700 dark:text-red-300 rounded">
            {error}
          </div>
        )}

        {sessions.length === 0 ? (
          <div className="text-center py-12">
            <svg className="w-16 h-16 text-gray-400 dark:text-gray-600 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
            <p className="text-lg text-gray-600 dark:text-gray-400 mb-2">No active chat sessions</p>
            <p className="text-sm text-gray-500 dark:text-gray-500 mb-4">Invite someone to start a secure chat. A chat invite must be to a user in the system.</p>
            <button
              onClick={() => setShowInviteModal(true)}
              className="px-4 py-2 bg-blue-600 dark:bg-blue-700 text-white rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors"
            >
              Start New Chat
            </button>
          </div>
        ) : (
          <div className="divide-y divide-gray-200 dark:divide-gray-700">
            {sessions.map((session) => (
              <button
                key={session.id}
                onClick={() => handleSessionClick(session.id)}
                className="w-full text-left p-4 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                      {session.other_username}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                      {session.initiator_id !== currentUserId && !session.user_joined_at ? 'Click to Join' : 'Active'}
                    </p>
                  </div>
                  <div className="ml-4 flex-shrink-0">
                    <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {showInviteModal && (
        <ChatInviteModal
          onClose={() => setShowInviteModal(false)}
          onInviteSent={(session) => {
            setShowInviteModal(false);
            if (session) {
              navigate(`/chat/${session.id}`);
            } else {
              loadSessions();
            }
          }}
        />
      )}
    </div>
  );
}

export default ChatSessionList;

