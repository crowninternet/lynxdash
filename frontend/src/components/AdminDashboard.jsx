import React, { useState, useEffect, useRef } from 'react';
import UserManagement from './UserManagement';
import SendGridSettings from './SendGridSettings';
import UnsuspendRequests from './UnsuspendRequests';
import AdminSecurity from './AdminSecurity';
import Footer from './Footer';
import { adminAPI } from '../services/api';
import { userAPI } from '../services/api';

function AdminDashboard({ user, onLogout, onUserUpdate }) {
  const [activeTab, setActiveTab] = useState('users');
  const [currentUser, setCurrentUser] = useState(user);
  const [darkMode, setDarkMode] = useState(!!(user?.dark_mode === 1 || user?.dark_mode === true));
  const [saving, setSaving] = useState(false);
  const [userStats, setUserStats] = useState({
    total: 0,
    admins: 0,
    regular: 0
  });
  const refreshUserListRef = useRef(null);

  const loadStats = async () => {
    try {
      const response = await adminAPI.getAllUsers();
      const users = response.data;
      setUserStats({
        total: users.length,
        admins: users.filter(u => u.is_admin === 1 || u.is_admin === true).length,
        regular: users.filter(u => !u.is_admin || u.is_admin === 0).length
      });
    } catch (error) {
      console.error('Error loading stats:', error);
    }
  };

  const handleRequestProcessed = () => {
    loadStats();
    // Trigger user list refresh using ref to ensure we have the latest callback
    if (refreshUserListRef.current) {
      refreshUserListRef.current();
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  useEffect(() => {
    setCurrentUser(user);
    setDarkMode(!!(user?.dark_mode === 1 || user?.dark_mode === true));
  }, [user]);

  useEffect(() => {
    // Apply dark mode to document
    if (darkMode) {
      document.documentElement.classList.add('dark');
      document.body.className = 'dark:bg-gray-900 bg-gray-50';
    } else {
      document.documentElement.classList.remove('dark');
      document.body.className = 'bg-gray-50';
    }
  }, [darkMode]);

  const handleDarkModeToggle = async (checked) => {
    setDarkMode(checked);
    setSaving(true);

    try {
      const response = await userAPI.updateProfile({ dark_mode: checked });
      // Preserve is_admin from current user to prevent redirect
      const updatedUser = { 
        ...response.data, 
        is_admin: currentUser?.is_admin || user?.is_admin || 0,
        dark_mode: checked ? 1 : 0 
      };
      setCurrentUser(updatedUser);
      
      // Update localStorage
      const userDataForStorage = { ...updatedUser };
      delete userDataForStorage.background_image;
      localStorage.setItem('user', JSON.stringify(userDataForStorage));
      
      // Notify parent component with preserved is_admin
      if (onUserUpdate) {
        onUserUpdate(updatedUser);
      }
    } catch (error) {
      console.error('Error updating dark mode:', error);
      // Revert on error
      setDarkMode(!checked);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex h-screen bg-gray-50 dark:bg-gray-900">
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="bg-white dark:bg-gray-800 shadow-sm border-b border-gray-200 dark:border-gray-700">
          <div className="px-4 md:px-6 py-4 flex items-center justify-between">
            <div className="flex items-center space-x-2 md:space-x-4">
              <h1 className="text-xl md:text-2xl font-bold text-gray-800 dark:text-gray-100">
                Admin Dashboard
              </h1>
            </div>
            <div className="flex items-center space-x-2 md:space-x-4">
              <span className="hidden sm:inline text-sm md:text-base text-gray-600 dark:text-gray-300">
                Welcome, {currentUser?.username}
              </span>
              
              {/* Dark Mode Toggle */}
              <div className="flex items-center space-x-2">
                <svg className="w-5 h-5 text-gray-600 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                </svg>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={darkMode}
                    onChange={(e) => handleDarkModeToggle(e.target.checked)}
                    className="sr-only peer"
                    disabled={saving}
                  />
                  <div className={`w-11 h-6 rounded-full peer peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 dark:peer-focus:ring-blue-800 transition-colors ${
                    darkMode 
                      ? 'bg-blue-600 dark:bg-blue-500' 
                      : 'bg-gray-200 dark:bg-gray-600'
                  }`}>
                    <div className={`absolute top-[2px] left-[2px] bg-white border border-gray-300 dark:border-gray-600 rounded-full h-5 w-5 transition-transform ${
                      darkMode ? 'translate-x-full' : 'translate-x-0'
                    }`}></div>
                  </div>
                </label>
                <svg className="w-5 h-5 text-gray-600 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
              </div>
              
              <button
                onClick={() => {
                  setSaving(true);
                  onLogout();
                  setTimeout(() => {
                    localStorage.removeItem('user');
                    localStorage.removeItem('accessToken');
                    localStorage.removeItem('refreshToken');
                    setSaving(false);
                  }, 100);
                }}
                className="px-3 md:px-4 py-2 text-xs md:text-sm bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors disabled:opacity-50"
                disabled={saving}
              >
                {saving ? 'Logging out...' : 'Logout'}
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-6">
          {/* Statistics Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Total Users</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-gray-100 mt-1">
                    {userStats.total}
                  </p>
                </div>
                <div className="p-3 bg-blue-100 dark:bg-blue-900 rounded-full">
                  <svg className="w-6 h-6 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                  </svg>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Admin Users</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-gray-100 mt-1">
                    {userStats.admins}
                  </p>
                </div>
                <div className="p-3 bg-purple-100 dark:bg-purple-900 rounded-full">
                  <svg className="w-6 h-6 text-purple-600 dark:text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Regular Users</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-gray-100 mt-1">
                    {userStats.regular}
                  </p>
                </div>
                <div className="p-3 bg-green-100 dark:bg-green-900 rounded-full">
                  <svg className="w-6 h-6 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                </div>
              </div>
            </div>
          </div>

          {/* Tab Navigation */}
          <div className="mb-6 border-b border-gray-200 dark:border-gray-700">
            <nav className="flex space-x-4">
              <button
                onClick={() => setActiveTab('users')}
                className={`px-4 py-2 text-sm font-medium transition-colors ${
                  activeTab === 'users'
                    ? 'border-b-2 border-blue-600 text-blue-600 dark:text-blue-400'
                    : 'text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
                }`}
              >
                User Management
              </button>
              <button
                onClick={() => setActiveTab('sendgrid')}
                className={`px-4 py-2 text-sm font-medium transition-colors ${
                  activeTab === 'sendgrid'
                    ? 'border-b-2 border-blue-600 text-blue-600 dark:text-blue-400'
                    : 'text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
                }`}
              >
                Email Settings
              </button>
              <button
                onClick={() => setActiveTab('security')}
                className={`px-4 py-2 text-sm font-medium transition-colors ${
                  activeTab === 'security'
                    ? 'border-b-2 border-blue-600 text-blue-600 dark:text-blue-400'
                    : 'text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
                }`}
              >
                Security
              </button>
            </nav>
          </div>

          {/* Unsuspend Requests Notification */}
          {activeTab === 'users' && (
            <UnsuspendRequests onRequestProcessed={handleRequestProcessed} />
          )}

          {/* Tab Content */}
          {activeTab === 'users' && (
            <UserManagement 
              onUserChange={loadStats} 
              currentAdminId={currentUser?.id}
              onRefreshReady={(callback) => {
                refreshUserListRef.current = callback;
              }}
            />
          )}
          {activeTab === 'sendgrid' && <SendGridSettings currentAdminEmail={currentUser?.email} />}
          {activeTab === 'security' && <AdminSecurity />}
        </main>
        <Footer />
      </div>
    </div>
  );
}

export default AdminDashboard;

