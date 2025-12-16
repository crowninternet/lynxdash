import React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Login from './components/Login';
import LandingPage from './components/LandingPage';
import Dashboard from './components/Dashboard';
import NotesDashboard from './components/NotesDashboard';
import AdminDashboard from './components/AdminDashboard';
import ForgotPassword from './components/ForgotPassword';
import ResetPassword from './components/ResetPassword';
import PublicNoteView from './components/PublicNoteView';
import PrivacyPolicy from './components/PrivacyPolicy';
import TermsOfUse from './components/TermsOfUse';

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    const accessToken = localStorage.getItem('accessToken');
    const refreshToken = localStorage.getItem('refreshToken');
    
    // Apply theme immediately from localStorage to prevent white flash
    if (storedUser) {
      try {
        const userData = JSON.parse(storedUser);
        if (userData.dark_mode) {
          document.documentElement.classList.add('dark');
          document.body.className = 'dark:bg-gray-900 bg-gray-50';
        } else {
          document.documentElement.classList.remove('dark');
          document.body.className = 'bg-gray-50';
        }
      } catch (error) {
        // If parsing fails, default to light mode
        document.documentElement.classList.remove('dark');
        document.body.className = 'bg-gray-50';
      }
    } else {
      // No user data, default to light mode
      document.documentElement.classList.remove('dark');
      document.body.className = 'bg-gray-50';
    }
    
    if (storedUser && accessToken && refreshToken) {
      try {
        const userData = JSON.parse(storedUser);
        // Set user immediately for instant UI rendering (non-blocking)
        setUser(userData);
        // Apply dark mode preference immediately (already done above, but ensure it's set)
        if (userData.dark_mode) {
          setDarkMode(true);
          document.documentElement.classList.add('dark');
          document.body.className = 'dark:bg-gray-900 bg-gray-50';
        }
        
        // Check token validity in background (non-blocking)
        // This allows the UI to render immediately while token refresh happens async
        const checkAndRefreshToken = async () => {
          try {
            // Decode token to check expiration
            const payload = JSON.parse(atob(accessToken.split('.')[1]));
            const exp = payload.exp * 1000;
            const buffer = 5 * 60 * 1000; // 5 minutes buffer
            
            if (Date.now() >= (exp - buffer)) {
              // Token is expired or about to expire, refresh it
              const response = await fetch('/api/auth/refresh', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ refreshToken })
              });
              
              if (response.ok) {
                const data = await response.json();
                localStorage.setItem('accessToken', data.accessToken);
                localStorage.setItem('refreshToken', data.refreshToken);
              } else {
                // Refresh token is invalid, clear everything
                localStorage.removeItem('user');
                localStorage.removeItem('accessToken');
                localStorage.removeItem('refreshToken');
                setUser(null);
              }
            }
          } catch (error) {
            console.error('Token refresh check failed:', error);
            // Don't clear tokens on error - let the API interceptor handle auth failures
            // This prevents clearing valid sessions due to network issues
          }
        };
        
        // Don't await - let token check run in background
        // This allows UI to render immediately
        checkAndRefreshToken();
      } catch (error) {
        // Only clear on parse errors
        localStorage.removeItem('user');
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
      }
    }
    // Set loading to false immediately - don't wait for token check
    setLoading(false);
  }, []);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  /**
   * Handle login - optimized for instant UI feedback
   * 
   * Performance optimizations:
   * - Stores tokens immediately (before state update) for faster API calls
   * - Applies dark mode immediately (before navigation)
   * - Sets user state last (triggers React Router navigation)
   * - All operations synchronous (no async delays)
   * 
   * This ensures the UI updates instantly and navigation happens immediately.
   */
  const handleLogin = (userData, accessToken, refreshToken) => {
    // Store tokens immediately for API calls
    localStorage.setItem('accessToken', accessToken);
    localStorage.setItem('refreshToken', refreshToken);
    
    // Store user data in localStorage WITHOUT background_image to avoid quota issues
    const userDataForStorage = { ...userData };
    delete userDataForStorage.background_image;
    localStorage.setItem('user', JSON.stringify(userDataForStorage));
    
    // Apply dark mode preference immediately
    if (userData.dark_mode) {
      setDarkMode(true);
      document.documentElement.classList.add('dark');
    }
    
    // Set user state last - this triggers React Router navigation
    // Do this synchronously to avoid any async delays
    setUser(userData);
  };

  const handleUserUpdate = (updatedUser) => {
    setUser(updatedUser);
    // Store user data in localStorage WITHOUT background_image to avoid quota issues
    // background_image is stored in the database and fetched when needed
    const userDataForStorage = { ...updatedUser };
    delete userDataForStorage.background_image;
    localStorage.setItem('user', JSON.stringify(userDataForStorage));
    // Update dark mode preference
    if (updatedUser.dark_mode) {
      setDarkMode(true);
      document.documentElement.classList.add('dark');
    } else {
      setDarkMode(false);
      document.documentElement.classList.remove('dark');
    }
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('user');
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    // Redirect to landing page instead of login
    window.location.href = '/';
  };

  if (loading) {
    // Apply theme to body immediately for proper background
    const isDark = document.documentElement.classList.contains('dark');
    const bgColor = isDark ? '#111827' : '#F9FAFB';
    const textColor = isDark ? '#F3F4F6' : '#111827';
    
    return (
      <div 
        style={{ 
          minHeight: '100vh', 
          width: '100%',
          backgroundColor: bgColor,
          color: textColor,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}
      >
        <div style={{ textAlign: 'center' }}>
          <div 
            style={{
              display: 'inline-block',
              animation: 'spin 1s linear infinite',
              borderRadius: '50%',
              height: '48px',
              width: '48px',
              border: `4px solid ${isDark ? '#4B5563' : '#D1D5DB'}`,
              borderTopColor: '#2563EB',
              marginBottom: '16px'
            }}
          ></div>
          <p style={{ fontSize: '18px', color: textColor }}>Loading Lynx...</p>
        </div>
        <style>{`
          @keyframes spin {
            to { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  return (
    <Routes>
      <Route
        path="/login"
        element={
          user ? (
            user.is_admin === 1 || user.is_admin === true ? (
              <Navigate to="/admin" replace />
            ) : (
              <Navigate to="/" replace />
            )
          ) : (
            <Login onLogin={handleLogin} />
          )
        }
      />
      <Route
        path="/forgot-password"
        element={
          user ? <Navigate to="/" replace /> : <ForgotPassword />
        }
      />
      <Route
        path="/reset-password"
        element={
          user ? <Navigate to="/" replace /> : <ResetPassword />
        }
      />
      <Route
        path="/shared-note/:token"
        element={<PublicNoteView />}
      />
      <Route
        path="/privacy-policy"
        element={<PrivacyPolicy />}
      />
      <Route
        path="/terms-of-use"
        element={<TermsOfUse />}
      />
      <Route
        path="/admin"
        element={
          user ? (
            user.is_admin === 1 || user.is_admin === true ? (
              <AdminDashboard user={user} onLogout={handleLogout} onUserUpdate={handleUserUpdate} />
            ) : (
              <Navigate to="/" replace />
            )
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
      <Route
        path="/notes"
        element={
          user ? (
            user.is_admin === 1 || user.is_admin === true ? (
              <Navigate to="/admin" replace />
            ) : (
              <NotesDashboard user={user} onLogout={handleLogout} onUserUpdate={handleUserUpdate} />
            )
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
      <Route
        path="/"
        element={
          user ? (
            user.is_admin === 1 || user.is_admin === true ? (
              <Navigate to="/admin" replace />
            ) : (
              <Navigate to="/bookmarks" replace />
            )
          ) : (
            <LandingPage />
          )
        }
      />
      <Route
        path="/bookmarks"
        element={
          user ? (
            user.is_admin === 1 || user.is_admin === true ? (
              <Navigate to="/admin" replace />
            ) : (
              <Dashboard user={user} onLogout={handleLogout} onUserUpdate={handleUserUpdate} />
            )
          ) : (
            <Navigate to="/" replace />
          )
        }
      />
      <Route
        path="/*"
        element={
          user ? (
            user.is_admin === 1 || user.is_admin === true ? (
              <Navigate to="/admin" replace />
            ) : (
              <Navigate to="/bookmarks" replace />
            )
          ) : (
            <Navigate to="/" replace />
          )
        }
      />
    </Routes>
  );
}

export default App;

