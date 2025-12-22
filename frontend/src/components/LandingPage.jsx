import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import lynxLogoWhite from '../lynx-white.svg';
import AuthModal from './AuthModal';

function LandingPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [authInitialData, setAuthInitialData] = useState({});

  useEffect(() => {
    const checkLoginStatus = () => {
      const accessToken = localStorage.getItem('accessToken');
      const user = localStorage.getItem('user');
      setIsLoggedIn(!!(accessToken && user));
    };
    
    checkLoginStatus();
    // Check periodically in case user logs in/out in another tab
    const interval = setInterval(checkLoginStatus, 1000);
    
    // Check for reset password token in URL
    const token = searchParams.get('token');
    if (token && !isLoggedIn) {
      setAuthMode('reset-password');
      setAuthInitialData({ token });
      setShowAuthModal(true);
    }
    
    return () => clearInterval(interval);
  }, [searchParams, isLoggedIn]);

  const handleLogout = () => {
    localStorage.removeItem('user');
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('csrfToken');
    setIsLoggedIn(false);
    window.location.reload();
  };

  const handleLogin = (userData, accessToken, refreshToken, csrfToken) => {
    // Store tokens and user data
    localStorage.setItem('accessToken', accessToken);
    localStorage.setItem('refreshToken', refreshToken);
    if (csrfToken) {
      localStorage.setItem('csrfToken', csrfToken);
    }
    const userDataForStorage = { ...userData };
    delete userDataForStorage.background_image;
    localStorage.setItem('user', JSON.stringify(userDataForStorage));
    setIsLoggedIn(true);
    // Note: Redirect is handled by AuthModal component
  };

  const openLoginModal = () => {
    setAuthMode('login');
    setAuthInitialData({});
    setShowAuthModal(true);
  };

  const openSignupModal = () => {
    setAuthMode('signup');
    setAuthInitialData({});
    setShowAuthModal(true);
  };
  
  const openForgotPasswordModal = () => {
    setAuthMode('forgot-password');
    setAuthInitialData({});
    setShowAuthModal(true);
  };

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100">
      {/* Navigation */}
      <nav className="sticky top-0 z-50 bg-gray-900 border-b border-gray-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <Link to="/" className="flex items-center">
              <img src={lynxLogoWhite} alt="Lynx" className="h-10 w-auto" />
            </Link>
            <div className="flex items-center space-x-4">
              {isLoggedIn ? (
                <>
                  <span className="text-sm text-gray-400 hidden sm:inline">
                    Welcome back, {(() => {
                      try {
                        const userData = JSON.parse(localStorage.getItem('user') || '{}');
                        return userData.username || 'User';
                      } catch {
                        return 'User';
                      }
                    })()}
                  </span>
                  <Link
                    to="/bookmarks"
                    className="px-4 py-2 text-sm font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    Go to Dashboard
                  </Link>
                  <button
                    onClick={handleLogout}
                    className="px-4 py-2 text-sm font-medium text-gray-300 hover:text-white transition-colors"
                  >
                    Log Out
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={openLoginModal}
                    className="px-4 py-2 text-sm font-medium text-gray-300 hover:text-white transition-colors"
                  >
                    Sign In
                  </button>
                  <button
                    onClick={openSignupModal}
                    className="px-4 py-2 text-sm font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    Get Started
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-20 pb-32">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <div className="flex justify-center mb-8">
              <img src={lynxLogoWhite} alt="Lynx" className="w-[250px] h-auto" />
            </div>
            <h1 className="text-5xl md:text-6xl font-bold text-white mb-6">
              Your Secure Digital Dashboard
            </h1>
            <p className="text-xl md:text-2xl text-gray-400 mb-8 max-w-3xl mx-auto">
              Organize your bookmarks, create encrypted notes, chat in real time with end-to-end encryption, and stay productive with a privacy-first dashboard and communications tool built for security.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              {isLoggedIn ? (
                <Link
                  to="/bookmarks"
                  className="px-8 py-4 text-lg font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-all transform hover:scale-105 shadow-lg hover:shadow-xl"
                >
                  Go to Dashboard
                </Link>
              ) : (
                <>
                  <button
                    onClick={openSignupModal}
                    className="px-8 py-4 text-lg font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-all transform hover:scale-105 shadow-lg hover:shadow-xl"
                  >
                    Create Free Account
                  </button>
                  <a
                    href="#features"
                    className="px-8 py-4 text-lg font-semibold bg-gray-800 text-white rounded-lg hover:bg-gray-700 transition-all border border-gray-700"
                  >
                    Learn More
                  </a>
                </>
              )}
            </div>
            <p className="mt-6 text-sm text-gray-500">
              No credit card required • Free forever • 100% secure
            </p>
          </div>
        </div>
        
        {/* Background decoration */}
        <div className="absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute top-0 left-1/4 w-96 h-96 bg-blue-600 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-blob"></div>
          <div className="absolute top-0 right-1/4 w-96 h-96 bg-purple-600 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-blob animation-delay-2000"></div>
          <div className="absolute bottom-0 left-1/2 w-96 h-96 bg-pink-600 rounded-full mix-blend-multiply filter blur-3xl opacity-20 animate-blob animation-delay-4000"></div>
        </div>
      </section>

      {/* Secure Chat Feature Section */}
      <section className="py-20 bg-gradient-to-br from-blue-900/40 via-indigo-900/30 to-purple-900/40 border-y border-blue-800/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-600 rounded-full mb-6">
              <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
            </div>
            <h2 className="text-4xl md:text-5xl font-bold text-white mb-4">
              Secure Ephemeral Chat
            </h2>
            <p className="text-xl text-gray-300 max-w-3xl mx-auto mb-8">
              Communicate securely with end-to-end encrypted, ephemeral chat sessions. Messages are disposed during chat sessions for security and privacy.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-5xl mx-auto">
            {/* End-to-End Encryption */}
            <div className="backdrop-blur-sm p-6 rounded-xl border border-gray-700 hover:border-blue-500 transition-all" style={{ backgroundColor: '#0e121d' }}>
              <div className="w-10 h-10 bg-blue-600/20 rounded-lg flex items-center justify-center mb-4">
                <svg className="w-6 h-6 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-white mb-2">End-to-End Encryption</h3>
              <p className="text-gray-400 text-sm">
                All messages are encrypted with disposable cipher keys using AES-256-GCM encryption. Only chat participants can decrypt messages.
              </p>
            </div>

            {/* Ephemeral Messages */}
            <div className="backdrop-blur-sm p-6 rounded-xl border border-gray-700 hover:border-blue-500 transition-all" style={{ backgroundColor: '#0e121d' }}>
              <div className="w-10 h-10 bg-purple-600/20 rounded-lg flex items-center justify-center mb-4">
                <svg className="w-6 h-6 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-white mb-2">Ephemeral by Design</h3>
              <p className="text-gray-400 text-sm">
                Messages are disposed during chat sessions for security and privacy. No chat history is retained after disposal or session termination.
              </p>
            </div>

            {/* Disposable Cipher Keys */}
            <div className="backdrop-blur-sm p-6 rounded-xl border border-gray-700 hover:border-blue-500 transition-all" style={{ backgroundColor: '#0e121d' }}>
              <div className="w-10 h-10 bg-green-600/20 rounded-lg flex items-center justify-center mb-4">
                <svg className="w-6 h-6 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-white mb-2">Disposable Cipher Keys</h3>
              <p className="text-gray-400 text-sm">
                Each chat session uses a unique, disposable cipher key that can be reset by chat participants. Previous messages are cleared when reset.
              </p>
            </div>

            {/* Real-Time Communication */}
            <div className="backdrop-blur-sm p-6 rounded-xl border border-gray-700 hover:border-blue-500 transition-all" style={{ backgroundColor: '#0e121d' }}>
              <div className="w-10 h-10 bg-yellow-600/20 rounded-lg flex items-center justify-center mb-4">
                <svg className="w-6 h-6 text-yellow-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-white mb-2">Real-Time Messaging</h3>
              <p className="text-gray-400 text-sm">
                Instant message delivery via WebSocket connections. Messages appear instantly for all participants in the chat session.
              </p>
            </div>

            {/* Encrypted Files */}
            <div className="backdrop-blur-sm p-6 rounded-xl border border-gray-700 hover:border-blue-500 transition-all" style={{ backgroundColor: '#0e121d' }}>
              <div className="w-10 h-10 bg-pink-600/20 rounded-lg flex items-center justify-center mb-4">
                <svg className="w-6 h-6 text-pink-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-white mb-2">Encrypted Files</h3>
              <p className="text-gray-400 text-sm">
                Send encrypted files directly through your live chat sessions. Once the recipient downloads the encrypted file, it is immediately terminated from the chat screen and files are never stored on the server.
              </p>
            </div>

            {/* Session Management */}
            <div className="backdrop-blur-sm p-6 rounded-xl border border-gray-700 hover:border-blue-500 transition-all" style={{ backgroundColor: '#0e121d' }}>
              <div className="w-10 h-10 bg-indigo-600/20 rounded-lg flex items-center justify-center mb-4">
                <svg className="w-6 h-6 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-white mb-2">Complete Control</h3>
              <p className="text-gray-400 text-sm">
                Terminate chat sessions at any time. All data is permanently deleted for all participants when a session is terminated.
              </p>
            </div>
          </div>

          <div className="mt-12 text-center">
            <div className="inline-flex items-center space-x-2 text-gray-400 text-sm">
              <svg className="w-5 h-5 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
              <span>Messages are encrypted end-to-end • Messages are disposed during chat sessions • Each session uses a unique, disposable cipher key</span>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-24 bg-gray-800/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-white mb-4">Everything You Need</h2>
            <p className="text-xl text-gray-400 max-w-2xl mx-auto">
              A comprehensive dashboard that combines organization, productivity, and security in one powerful platform.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {/* Bookmark Management */}
            <div className="bg-gray-800/50 p-8 rounded-xl border border-gray-700 hover:border-blue-600 transition-all hover:shadow-xl group">
              <div className="w-12 h-12 bg-blue-600 rounded-lg flex items-center justify-center mb-4 group-hover:bg-blue-500 transition-colors">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-white mb-2">Smart Bookmarks</h3>
              <p className="text-gray-400">
                Organize regularly visited websites with custom categories, icons, favorites and colors. Access all of your important bookmarks from a single secured dashboard.
              </p>
            </div>

            {/* Encrypted Notes */}
            <div className="bg-gray-800/50 p-8 rounded-xl border border-gray-700 hover:border-blue-600 transition-all hover:shadow-xl group">
              <div className="w-12 h-12 bg-purple-600 rounded-lg flex items-center justify-center mb-4 group-hover:bg-purple-500 transition-colors">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-white mb-2">Encrypted Notes</h3>
              <p className="text-gray-400">
                Create rich text notes with end-to-end encryption. Share securely via email, organize by categories, and rest assured your data is protected.
              </p>
            </div>

            {/* Weather Widget */}
            <div className="bg-gray-800/50 p-8 rounded-xl border border-gray-700 hover:border-blue-600 transition-all hover:shadow-xl group">
              <div className="w-12 h-12 bg-green-600 rounded-lg flex items-center justify-center mb-4 group-hover:bg-green-500 transition-colors">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-white mb-2">Weather Widget</h3>
              <p className="text-gray-400">
                Stay informed with personalized weather updates based on your location. Quick access to current conditions and forecasts.
              </p>
            </div>

            {/* Customizable Dashboard */}
            <div className="bg-gray-800/50 p-8 rounded-xl border border-gray-700 hover:border-blue-600 transition-all hover:shadow-xl group">
              <div className="w-12 h-12 bg-pink-600 rounded-lg flex items-center justify-center mb-4 group-hover:bg-pink-500 transition-colors">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 5a1 1 0 011-1h4a1 1 0 011 1v7a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM14 5a1 1 0 011-1h4a1 1 0 011 1v7a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM4 16a1 1 0 011-1h4a1 1 0 011 1v3a1 1 0 01-1 1H5a1 1 0 01-1-1v-3zM14 16a1 1 0 011-1h4a1 1 0 011 1v3a1 1 0 01-1 1h-4a1 1 0 01-1-1v-3z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-white mb-2">Customizable Layout</h3>
              <p className="text-gray-400">
                Personalize your dashboard with custom background images, dark mode, and flexible layouts. Make it truly yours.
              </p>
            </div>

            {/* Search & Organization */}
            <div className="bg-gray-800/50 p-8 rounded-xl border border-gray-700 hover:border-blue-600 transition-all hover:shadow-xl group">
              <div className="w-12 h-12 bg-yellow-600 rounded-lg flex items-center justify-center mb-4 group-hover:bg-yellow-500 transition-colors">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-white mb-2">Powerful Search</h3>
              <p className="text-gray-400">
                Search your notes instantly with our fast, intelligent search. Search across all of your notes, regardless of categories in milliseconds.
              </p>
            </div>

            {/* Drag & Drop */}
            <div className="bg-gray-800/50 p-8 rounded-xl border border-gray-700 hover:border-blue-600 transition-all hover:shadow-xl group">
              <div className="w-12 h-12 bg-indigo-600 rounded-lg flex items-center justify-center mb-4 group-hover:bg-indigo-500 transition-colors">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8h16M4 16h16" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-white mb-2">Security with Creativity</h3>
              <p className="text-gray-400">
                Create an experience that is truly your own. Custom background, custom colors, custom categories and feature your favorite items instantly.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Security Features Section */}
      <section className="py-24 bg-gray-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-white mb-4">Enterprise-Grade Security</h2>
            <p className="text-xl text-gray-400 max-w-2xl mx-auto">
              Your data is protected with industry-leading security measures. We take your privacy seriously.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {/* MFA */}
            <div className="bg-gray-800 p-8 rounded-xl border border-gray-700">
              <div className="w-12 h-12 bg-green-600 rounded-lg flex items-center justify-center mb-4">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-white mb-2">Multi-Factor Authentication</h3>
              <p className="text-gray-400">
                Enable MFA with authenticator apps for an extra layer of security. Backup codes ensure you never lose access.
              </p>
            </div>

            {/* Encryption */}
            <div className="bg-gray-800 p-8 rounded-xl border border-gray-700">
              <div className="w-12 h-12 bg-blue-600 rounded-lg flex items-center justify-center mb-4">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-white mb-2">End-to-End Encryption</h3>
              <p className="text-gray-400">
                Your notes are encrypted with your personal cipher key. Only you can decrypt and read your content.
              </p>
            </div>

            {/* Password Security */}
            <div className="bg-gray-800 p-8 rounded-xl border border-gray-700">
              <div className="w-12 h-12 bg-purple-600 rounded-lg flex items-center justify-center mb-4">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-white mb-2">Advanced Password Security</h3>
              <p className="text-gray-400">
                Password strength meter, history tracking, and bcrypt hashing ensure your account stays secure. No password reuse allowed.
              </p>
            </div>

            {/* Rate Limiting */}
            <div className="bg-gray-800 p-8 rounded-xl border border-gray-700">
              <div className="w-12 h-12 bg-red-600 rounded-lg flex items-center justify-center mb-4">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-white mb-2">Brute Force Protection</h3>
              <p className="text-gray-400">
                Advanced rate limiting protects against brute force attacks and DDoS. Your account is automatically protected.
              </p>
            </div>

            {/* XSS & CSRF Protection */}
            <div className="bg-gray-800 p-8 rounded-xl border border-gray-700">
              <div className="w-12 h-12 bg-yellow-600 rounded-lg flex items-center justify-center mb-4">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-white mb-2">XSS & CSRF Protection</h3>
              <p className="text-gray-400">
                Content sanitization and CSRF tokens protect against cross-site scripting and request forgery attacks.
              </p>
            </div>

            {/* Security Headers */}
            <div className="bg-gray-800 p-8 rounded-xl border border-gray-700">
              <div className="w-12 h-12 bg-indigo-600 rounded-lg flex items-center justify-center mb-4">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-white mb-2">Security Headers</h3>
              <p className="text-gray-400">
                Comprehensive security headers including CSP, HSTS, and X-Frame-Options protect against common web vulnerabilities.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Benefits Section */}
      <section className="py-24 bg-gray-800/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-white mb-4">Why Choose Lynx?</h2>
            <p className="text-xl text-gray-400 max-w-2xl mx-auto">
              Join thousands of users who trust Lynx for their digital organization needs.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-12">
            <div className="space-y-6">
              <div className="flex items-start">
                <div className="flex-shrink-0 w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center mr-4">
                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white mb-1">100% Free Forever</h3>
                  <p className="text-gray-400">No hidden fees, no subscriptions, no credit card required. Create your account and start using all features immediately.</p>
                </div>
              </div>

              <div className="flex items-start">
                <div className="flex-shrink-0 w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center mr-4">
                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white mb-1">Privacy First</h3>
                  <p className="text-gray-400">Your data belongs to you. We don't sell your information, track you across the web, or use your data for advertising.</p>
                </div>
              </div>

              <div className="flex items-start">
                <div className="flex-shrink-0 w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center mr-4">
                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white mb-1">Fast & Responsive</h3>
                  <p className="text-gray-400">Lightning-fast performance with an intuitive interface. Works seamlessly on desktop, tablet, and mobile devices.</p>
                </div>
              </div>
            </div>

            <div className="space-y-6">
              <div className="flex items-start">
                <div className="flex-shrink-0 w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center mr-4">
                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white mb-1">Easy to Use</h3>
                  <p className="text-gray-400">Clean, modern interface that's easy to navigate. Get started in minutes, no training required.</p>
                </div>
              </div>

              <div className="flex items-start">
                <div className="flex-shrink-0 w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center mr-4">
                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white mb-1">Fully Customizable</h3>
                  <p className="text-gray-400">Personalize your dashboard with custom backgrounds, dark mode, and flexible layouts. Make it truly yours.</p>
                </div>
              </div>

              <div className="flex items-start">
                <div className="flex-shrink-0 w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center mr-4">
                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white mb-1">Secure by Default</h3>
                  <p className="text-gray-400">Every account comes with enterprise-grade security features enabled. Your data is protected from day one.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24 bg-gradient-to-r from-blue-600 to-purple-600">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-4xl md:text-5xl font-bold text-white mb-6">
            Ready to Get Started?
          </h2>
          <p className="text-xl text-blue-100 mb-8 max-w-2xl mx-auto">
            Join thousands of users who trust Lynx for secure, organized digital workspaces. Create your free account today.
          </p>
          {isLoggedIn ? (
            <Link
              to="/bookmarks"
              className="inline-block px-8 py-4 text-lg font-semibold bg-white text-blue-600 rounded-lg hover:bg-gray-100 transition-all transform hover:scale-105 shadow-lg hover:shadow-xl"
            >
              Go to Dashboard
            </Link>
          ) : (
            <button
              onClick={openSignupModal}
              className="inline-block px-8 py-4 text-lg font-semibold bg-white text-blue-600 rounded-lg hover:bg-gray-100 transition-all transform hover:scale-105 shadow-lg hover:shadow-xl"
            >
              Create Free Account
            </button>
          )}
          <p className="mt-6 text-sm text-blue-100">
            Takes less than 2 minutes • No credit card required
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 border-t border-gray-800 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-3 gap-8">
            <div>
              <div className="flex items-center mb-4">
                <Link to="/">
                  <img src={lynxLogoWhite} alt="Lynx" className="h-8 w-auto" />
                </Link>
              </div>
                    <p className="text-gray-400 text-sm">
                      Your secure digital dashboard for bookmarks, notes, and productivity.
                    </p>
            </div>
            <div>
              <h3 className="text-white font-semibold mb-4">Legal</h3>
              <ul className="space-y-2">
                <li>
                  <Link to="/privacy-policy" className="text-gray-400 hover:text-white text-sm transition-colors">
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link to="/terms-of-use" className="text-gray-400 hover:text-white text-sm transition-colors">
                    Terms of Use
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h3 className="text-white font-semibold mb-4">Get Started</h3>
              <ul className="space-y-2">
                {isLoggedIn ? (
                  <li>
                    <button
                      onClick={handleLogout}
                      className="text-gray-400 hover:text-white text-sm transition-colors"
                    >
                      Log Out
                    </button>
                  </li>
                ) : (
                  <>
                    <li>
                      <button
                        onClick={openSignupModal}
                        className="text-gray-400 hover:text-white text-sm transition-colors"
                      >
                        Sign Up
                      </button>
                    </li>
                    <li>
                      <button
                        onClick={openLoginModal}
                        className="text-gray-400 hover:text-white text-sm transition-colors"
                      >
                        Sign In
                      </button>
                    </li>
                  </>
                )}
              </ul>
            </div>
          </div>
          <div className="mt-8 pt-8 border-t border-gray-800 text-center text-gray-400 text-sm">
            <p>
              &copy; {new Date().getFullYear()} Lynx. All rights reserved | A Product of{' '}
              <a
                href="https://crowninternet.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-400 hover:text-blue-300 transition-colors"
              >
                Crown Internet LLC
              </a>
            </p>
          </div>
        </div>
      </footer>

      {/* Animation styles */}
      <style>{`
        @keyframes blob {
          0% {
            transform: translate(0px, 0px) scale(1);
          }
          33% {
            transform: translate(30px, -50px) scale(1.1);
          }
          66% {
            transform: translate(-20px, 20px) scale(0.9);
          }
          100% {
            transform: translate(0px, 0px) scale(1);
          }
        }
        .animate-blob {
          animation: blob 7s infinite;
        }
        .animation-delay-2000 {
          animation-delay: 2s;
        }
        .animation-delay-4000 {
          animation-delay: 4s;
        }
      `}</style>

      {/* Auth Modal */}
      <AuthModal
        isOpen={showAuthModal}
        onClose={() => {
          setShowAuthModal(false);
          setAuthMode('login');
          setAuthInitialData({});
          // Clear token from URL if reset password was shown
          if (searchParams.get('token')) {
            navigate('/', { replace: true });
          }
        }}
        mode={authMode}
        initialData={authInitialData}
        onLogin={handleLogin}
      />
    </div>
  );
}

export default LandingPage;

