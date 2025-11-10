import React, { useState, useEffect } from 'react';
import { userAPI, weatherAPI } from '../services/api';
import LoadingOverlay from './LoadingOverlay';

function UserSettings({ user, onClose, onUpdate }) {
  const [activeTab, setActiveTab] = useState('profile');
  const [formData, setFormData] = useState({
    username: user?.username || '',
    email: user?.email || '',
    dark_mode: !!(user?.dark_mode === 1 || user?.dark_mode === true),
    background_image: user?.background_image || null,
    background_opacity: user?.background_opacity || 10,
    zip_code: user?.zip_code || '85142'
  });
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [sendGridApiKey, setSendGridApiKey] = useState('');
  const [sendGridSenderEmail, setSendGridSenderEmail] = useState('');
  const [sendGridApiKeyMasked, setSendGridApiKeyMasked] = useState('');
  const [testingEmail, setTestingEmail] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [passwordErrors, setPasswordErrors] = useState([]);
  const [zipCodeLocation, setZipCodeLocation] = useState('');
  const [loadingLocation, setLoadingLocation] = useState(false);

  const loadProfile = async () => {
    try {
      const response = await userAPI.getProfile();
      console.log('Profile response:', response.data);
      console.log('dark_mode value:', response.data.dark_mode, 'type:', typeof response.data.dark_mode);
      const darkModeValue = response.data.dark_mode === 1 || response.data.dark_mode === true;
      console.log('Converted dark_mode:', darkModeValue);
      setFormData({
        username: response.data.username,
        email: response.data.email,
        dark_mode: darkModeValue,
        background_image: response.data.background_image || null,
        background_opacity: response.data.background_opacity || 10,
        zip_code: response.data.zip_code || '85142'
      });
    } catch (error) {
      console.error('Error loading profile:', error);
    }
  };

  const loadSendGridConfig = async () => {
    try {
      const response = await userAPI.getSendGridConfig();
      console.log('SendGrid config response:', response);
      console.log('Response data:', response.data);
      
      // Backend returns config directly, axios wraps it in response.data
      const config = response.data;
      if (config) {
        console.log('Config received:', config);
        if (config.senderEmail) {
          console.log('Setting sender email:', config.senderEmail);
          setSendGridSenderEmail(config.senderEmail);
        } else {
          console.log('No sender email in config');
        }
        if (config.apiKeyMasked) {
          console.log('Setting masked API key:', config.apiKeyMasked);
          setSendGridApiKeyMasked(config.apiKeyMasked);
        } else {
          console.log('No masked API key in config');
        }
      } else {
        console.log('No config data in response');
      }
    } catch (error) {
      console.error('Error loading SendGrid config:', error);
      console.error('Error details:', error.response?.data);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  // Fetch location name when zip code changes
  useEffect(() => {
    const fetchLocationName = async () => {
      if (!formData.zip_code || formData.zip_code.length !== 5) {
        setZipCodeLocation('');
        return;
      }

      setLoadingLocation(true);
      try {
        const response = await weatherAPI.getSettings(formData.zip_code);
        if (response.data && response.data.location) {
          setZipCodeLocation(response.data.location);
        } else {
          setZipCodeLocation('');
        }
      } catch (error) {
        console.error('Error fetching location:', error);
        setZipCodeLocation('');
      } finally {
        setLoadingLocation(false);
      }
    };

    // Debounce the API call
    const timeoutId = setTimeout(fetchLocationName, 500);
    return () => clearTimeout(timeoutId);
  }, [formData.zip_code]);

  useEffect(() => {
    console.log('formData.dark_mode changed:', formData.dark_mode, 'type:', typeof formData.dark_mode);
  }, [formData.dark_mode]);

  useEffect(() => {
    // Load SendGrid config when tab becomes active
    if (activeTab === 'sendgrid') {
      loadSendGridConfig();
    }
  }, [activeTab]);

  const validatePassword = (password) => {
    const errors = [];
    if (password.length < 8) {
      errors.push('At least 8 characters');
    }
    if (!/[A-Z]/.test(password)) {
      errors.push('One uppercase letter');
    }
    if (!/[a-z]/.test(password)) {
      errors.push('One lowercase letter');
    }
    if (!/[0-9]/.test(password)) {
      errors.push('One number');
    }
    if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
      errors.push('One special character');
    }
    return errors;
  };

  const handleProfileChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
    setError('');
    setSuccess('');
  };

  const handlePasswordChange = (e) => {
    const { name, value } = e.target;
    setPasswordData({
      ...passwordData,
      [name]: value
    });
    setError('');
    setSuccess('');
    
    // Validate password in real-time if it's the new password field
    if (name === 'newPassword') {
      const errors = validatePassword(value);
      setPasswordErrors(errors);
    } else {
      setPasswordErrors([]);
    }
  };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      // Validate file type
      if (!file.type.startsWith('image/')) {
        setError('Please select an image file');
        e.target.value = ''; // Reset file input
        setSelectedFile(null);
        setPreviewUrl(null);
        return;
      }
      // Validate file size (max 20MB)
      if (file.size > 20 * 1024 * 1024) {
        setError('Image size must be less than 20MB');
        e.target.value = ''; // Reset file input
        setSelectedFile(null);
        setPreviewUrl(null);
        return;
      }
      
      setError('');
      setSuccess('');
      setSelectedFile(file);
      
      // Create preview URL for display
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreviewUrl(reader.result);
      };
      reader.onerror = () => {
        console.error('FileReader error:', reader.error);
        setError('Error reading image file. Please try another image.');
        e.target.value = '';
        setSelectedFile(null);
        setPreviewUrl(null);
      };
      reader.readAsDataURL(file);
    } else {
      // No file selected, clear any previous errors
      setError('');
      setSelectedFile(null);
      setPreviewUrl(null);
    }
  };

  const handleRemoveImage = async () => {
    try {
      setSaving(true);
      setError('');
      setSuccess('');
      
      // Remove image from server
      await userAPI.removeBackgroundImage();
      
      // Update local state
      setFormData({
        ...formData,
        background_image: null
      });
      setSelectedFile(null);
      setPreviewUrl(null);
      
      // Reset file input
      const fileInput = document.getElementById('background_image');
      if (fileInput) {
        fileInput.value = '';
      }
      
      setSuccess('Background image removed successfully');
      
      // Reload profile to get updated data
      await loadProfile();
      if (onUpdate) {
        const response = await userAPI.getProfile();
        onUpdate(response.data);
      }
    } catch (err) {
      console.error('Error removing image:', err);
      const errorMessage = err.response?.data?.message || 'An error occurred while removing image';
      setError(errorMessage);
    } finally {
      setSaving(false);
    }
  };

  const handleOpacityChange = (e) => {
    setFormData({
      ...formData,
      background_opacity: parseInt(e.target.value)
    });
  };

  const handleDarkModeToggle = async (checked) => {
    setFormData({
      ...formData,
      dark_mode: checked
    });
    setError('');
    setSuccess('');
    setSaving(true);

    try {
      const response = await userAPI.updateProfile({ dark_mode: checked });
      setSuccess('Dark mode preference updated');
      if (onUpdate) {
        onUpdate(response.data);
      }
    } catch (err) {
      const errorMessage = err.response?.data?.message || 'An error occurred';
      setError(errorMessage);
      // Revert toggle on error
      setFormData({
        ...formData,
        dark_mode: !checked
      });
    } finally {
      setSaving(false);
    }
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);

    try {
      // If a new file is selected, upload it first
      if (selectedFile) {
        try {
          const uploadResponse = await userAPI.uploadBackgroundImage(selectedFile);
          setSuccess('Background image uploaded successfully');
          
          // Update formData with the new image path
          setFormData({
            ...formData,
            background_image: uploadResponse.data.background_image
          });
          
          // Clear selected file and preview
          setSelectedFile(null);
          setPreviewUrl(null);
          
          // Reset file input
          const fileInput = document.getElementById('background_image');
          if (fileInput) {
            fileInput.value = '';
          }
          
          // Update parent component
          if (onUpdate) {
            onUpdate(uploadResponse.data);
          }
        } catch (uploadErr) {
          console.error('Image upload error:', uploadErr);
          const errorMessage = uploadErr.response?.data?.message || uploadErr.message || 'An error occurred while uploading image';
          setError(errorMessage);
          setSaving(false);
          return;
        }
      }
      
      // Update other profile fields (username, email, opacity, zip_code)
      const updateData = {
        username: formData.username,
        email: formData.email,
        background_opacity: formData.background_opacity,
        zip_code: formData.zip_code
      };
      
      const response = await userAPI.updateProfile(updateData);
      setSuccess(selectedFile ? 'Profile and background image updated successfully' : 'Profile updated successfully');
      
      if (onUpdate) {
        onUpdate(response.data);
      }
    } catch (err) {
      console.error('Profile update error:', err);
      const errorMessage = err.response?.data?.message || err.message || 'An error occurred';
      const errorCode = err.response?.data?.code;
      const errorDetails = err.response?.data?.errors;
      
      // Handle specific error codes
      if (errorCode === 'PAYLOAD_TOO_LARGE' || err.response?.status === 413) {
        setError('Image file is too large. Please use an image smaller than 20MB.');
      } else if (errorDetails && Array.isArray(errorDetails)) {
        const detailsText = errorDetails.map(e => e.msg || e.message || e).join(', ');
        setError(detailsText || errorMessage);
      } else {
        setError(errorMessage);
      }
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setError('New passwords do not match');
      return;
    }

    const passwordValidation = validatePassword(passwordData.newPassword);
    if (passwordValidation.length > 0) {
      setError('Password does not meet requirements');
      return;
    }

    setSaving(true);

    try {
      await userAPI.updatePassword(passwordData.currentPassword, passwordData.newPassword);
      setSuccess('Password updated successfully');
      setPasswordData({
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
      });
      setPasswordErrors([]);
    } catch (err) {
      const errorMessage = err.response?.data?.message || 'An error occurred';
      const errorDetails = err.response?.data?.errors;
      if (errorDetails && Array.isArray(errorDetails)) {
        const detailsText = errorDetails.map(e => typeof e === 'string' ? e : e.msg || e.message || JSON.stringify(e)).join(', ');
        setError(detailsText || errorMessage);
      } else {
        setError(errorMessage);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSendGridSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      // Only send API key if a new one is provided
      const apiKey = sendGridApiKey.trim() || undefined;
      const response = await userAPI.configureSendGrid(apiKey, sendGridSenderEmail);
      setSuccess('SendGrid configured successfully! Make sure your sender email is verified in SendGrid dashboard. Password reset emails are now enabled.');
      
      // Keep sender email displayed, clear API key input, show masked API key
      setSendGridApiKey('');
      
      // Update state with returned config
      if (response.data && response.data.config) {
        const config = response.data.config;
        console.log('Config from save response:', config);
        if (config.senderEmail) {
          setSendGridSenderEmail(config.senderEmail);
        }
        if (config.apiKeyMasked) {
          setSendGridApiKeyMasked(config.apiKeyMasked);
        }
      } else {
        // If config not in response, reload it
        console.log('Reloading config after save...');
        await loadSendGridConfig();
      }
    } catch (err) {
      const errorMessage = err.response?.data?.message || 'An error occurred';
      const errorDetails = err.response?.data?.errors;
      if (errorDetails && Array.isArray(errorDetails)) {
        const detailsText = errorDetails.map(e => typeof e === 'string' ? e : e.msg || e.message || JSON.stringify(e)).join(', ');
        setError(detailsText || errorMessage);
      } else {
        setError(errorMessage);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleTestEmail = async () => {
    setError('');
    setSuccess('');
    setTestingEmail(true);

    try {
      await userAPI.testSendGrid();
      setSuccess('Test email sent successfully! Please check your inbox at ' + user.email);
    } catch (err) {
      const errorMessage = err.response?.data?.message || 'An error occurred while sending test email';
      setError(errorMessage);
    } finally {
      setTestingEmail(false);
    }
  };

  return (
    <>
      {saving && <LoadingOverlay message="Saving changes..." />}
      <div className="fixed inset-0 bg-black bg-opacity-50 dark:bg-opacity-70 flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="p-6 border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold text-gray-800 dark:text-gray-100">User Settings</h2>
            <button
              onClick={onClose}
              className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <div className="flex border-b border-gray-200 dark:border-gray-700">
          <button
            onClick={() => {
              setActiveTab('profile');
              setError('');
              setSuccess('');
            }}
            className={`flex-1 px-6 py-3 text-sm font-medium transition-colors ${
              activeTab === 'profile'
                ? 'border-b-2 border-blue-600 text-blue-600 dark:text-blue-400'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
            }`}
          >
            Profile
          </button>
          <button
            onClick={() => {
              setActiveTab('password');
              setError('');
              setSuccess('');
            }}
            className={`flex-1 px-6 py-3 text-sm font-medium transition-colors ${
              activeTab === 'password'
                ? 'border-b-2 border-blue-600 text-blue-600 dark:text-blue-400'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
            }`}
          >
            Password
          </button>
          <button
            onClick={() => {
              setActiveTab('sendgrid');
              setError('');
              setSuccess('');
              loadSendGridConfig();
            }}
            className={`flex-1 px-6 py-3 text-sm font-medium transition-colors ${
              activeTab === 'sendgrid'
                ? 'border-b-2 border-blue-600 text-blue-600 dark:text-blue-400'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
            }`}
          >
            SendGrid
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {error && (
            <div className="mb-4 p-3 bg-red-100 dark:bg-red-900/30 border border-red-400 dark:border-red-600 text-red-700 dark:text-red-300 rounded" role="alert">
              {error}
            </div>
          )}

          {success && (
            <div className="mb-4 p-3 bg-green-100 dark:bg-green-900/30 border border-green-400 dark:border-green-600 text-green-700 dark:text-green-300 rounded" role="alert">
              {success}
            </div>
          )}

          {activeTab === 'profile' && (
            <form onSubmit={handleProfileSubmit} className="space-y-4">
              <div>
                <label htmlFor="username" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Username
                </label>
                <input
                  type="text"
                  id="username"
                  name="username"
                  value={formData.username}
                  onChange={handleProfileChange}
                  required
                  pattern="[a-zA-Z0-9_]+"
                  title="Only letters, numbers, and underscores allowed"
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                />
              </div>

              <div>
                <label htmlFor="email" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  id="email"
                  name="email"
                  value={formData.email}
                  onChange={handleProfileChange}
                  required
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                />
              </div>

              <div>
                <label htmlFor="zip_code" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Zip Code (for Weather)
                </label>
                <input
                  type="text"
                  id="zip_code"
                  name="zip_code"
                  value={formData.zip_code}
                  onChange={handleProfileChange}
                  pattern="[0-9]{5}"
                  title="Enter a 5-digit US zip code"
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                />
                {loadingLocation && (
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                    Looking up location...
                  </p>
                )}
                {!loadingLocation && zipCodeLocation && (
                  <p className="mt-1 text-xs text-blue-600 dark:text-blue-400 font-medium">
                    {zipCodeLocation}
                  </p>
                )}
                {!loadingLocation && !zipCodeLocation && formData.zip_code && formData.zip_code.length === 5 && (
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                    Enter your zip code to customize weather location
                  </p>
                )}
                {!loadingLocation && !zipCodeLocation && (!formData.zip_code || formData.zip_code.length !== 5) && (
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                    Enter your zip code to customize weather location
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between p-4 border border-gray-200 dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-gray-700/50">
                <div>
                  <label htmlFor="dark_mode" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Dark Mode
                  </label>
                  <p className="text-xs text-gray-500 dark:text-gray-400">Toggle dark mode theme</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    id="dark_mode"
                    checked={!!formData.dark_mode}
                    onChange={(e) => handleDarkModeToggle(e.target.checked)}
                    className="sr-only peer"
                    disabled={loading}
                  />
                  <div className={`w-11 h-6 rounded-full peer peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 dark:peer-focus:ring-blue-800 transition-colors ${
                    formData.dark_mode 
                      ? 'bg-blue-600 dark:bg-blue-500' 
                      : 'bg-gray-200 dark:bg-gray-600'
                  }`}>
                    <div className={`absolute top-[2px] left-[2px] bg-white border border-gray-300 dark:border-gray-600 rounded-full h-5 w-5 transition-transform ${
                      formData.dark_mode ? 'translate-x-full' : 'translate-x-0'
                    }`}></div>
                  </div>
                </label>
              </div>

              <div className="p-4 border border-gray-200 dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-gray-700/50">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Bookmarks Pane Background Image
                </label>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">
                  Upload an image to use as the background for the bookmarks pane. The dark mode background color will show through based on opacity.
                </p>
                
                {(formData.background_image || previewUrl) && (
                  <div className="mb-3 relative">
                    <div 
                      className="w-full h-32 rounded-lg border border-gray-300 dark:border-gray-600 bg-cover bg-center bg-no-repeat"
                      style={{
                        backgroundImage: (() => {
                          const img = previewUrl || formData.background_image;
                          if (!img) return 'none';
                          // Use previewUrl (base64) only for preview before upload
                          if (previewUrl && previewUrl.startsWith('data:image/')) {
                            return `url(${previewUrl})`;
                          }
                          // For stored images, always use URL reference
                          if (img && !img.startsWith('data:image/')) {
                            // If it's already a full URL, use it directly
                            if (img.startsWith('http://') || img.startsWith('https://')) {
                              return `url(${img})`;
                            }
                            // It's a relative path - construct full URL using API base URL
                            // First, check if we're accessing via Cloudflare tunnel or production domain
                            // This takes precedence over VITE_API_URL to ensure tunnel works correctly
                            const getApiBaseUrl = () => {
                              if (typeof window !== 'undefined') {
                                const hostname = window.location.hostname;
                                // Use relative URLs for production domains (not localhost or local IP)
                                if (hostname !== 'localhost' && 
                                    hostname !== '127.0.0.1' && 
                                    !hostname.startsWith('192.168.') &&
                                    !hostname.startsWith('10.') &&
                                    !hostname.startsWith('172.')) {
                                  return ''; // Empty string = relative URLs (same domain)
                                }
                              }
                              // For local development, use VITE_API_URL if set, otherwise fallback to local IP
                              return import.meta.env.VITE_API_URL || 'http://192.168.1.22:3001';
                            };
                            const API_BASE_URL = getApiBaseUrl();
                            const path = img.startsWith('/') ? img : `/${img}`;
                            // If API_BASE_URL is empty (relative URLs), just use the path
                            // Otherwise, construct full URL
                            const fullUrl = API_BASE_URL ? `${API_BASE_URL}${path}` : path;
                            return `url(${fullUrl})`;
                          }
                          return 'none';
                        })(),
                        backgroundColor: 'rgba(0, 0, 0, 0.1)',
                        backgroundPosition: 'center center',
                        backgroundRepeat: 'no-repeat',
                        backgroundSize: 'cover'
                      }}
                    >
                      <div 
                        className="w-full h-full rounded-lg"
                        style={{
                          backgroundColor: formData.dark_mode 
                            ? `rgba(17, 24, 39, ${1 - formData.background_opacity / 100})` 
                            : `rgba(249, 250, 251, ${1 - formData.background_opacity / 100})`
                        }}
                      ></div>
                    </div>
                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      className="mt-2 text-sm text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-300"
                    >
                      Remove Image
                    </button>
                  </div>
                )}
                
                <input
                  type="file"
                  id="background_image"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="block w-full text-sm text-gray-500 dark:text-gray-400
                    file:mr-4 file:py-2 file:px-4
                    file:rounded-lg file:border-0
                    file:text-sm file:font-semibold
                    file:bg-blue-50 dark:file:bg-blue-900/20
                    file:text-blue-700 dark:file:text-blue-300
                    hover:file:bg-blue-100 dark:hover:file:bg-blue-900/30
                    cursor-pointer"
                />
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  Maximum file size: 20MB. Supported formats: JPG, PNG, GIF, WebP
                </p>

                {formData.background_image && (
                  <div className="mt-4">
                    <label htmlFor="background_opacity" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Background Opacity: {formData.background_opacity}%
                    </label>
                    <input
                      type="range"
                      id="background_opacity"
                      name="background_opacity"
                      min="10"
                      max="100"
                      step="5"
                      value={formData.background_opacity}
                      onChange={handleOpacityChange}
                      className="w-full h-2 bg-gray-200 dark:bg-gray-600 rounded-lg appearance-none cursor-pointer accent-blue-600 dark:accent-blue-500"
                    />
                    <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400 mt-1">
                      <span>10% (More transparent)</span>
                      <span>100% (Fully opaque)</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex space-x-2 pt-4">
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 px-4 py-2 bg-blue-600 dark:bg-blue-700 text-white rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {loading ? 'Saving...' : 'Save Changes'}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {activeTab === 'password' && (
            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div>
                <label htmlFor="currentPassword" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Current Password
                </label>
                <input
                  type="password"
                  id="currentPassword"
                  name="currentPassword"
                  value={passwordData.currentPassword}
                  onChange={handlePasswordChange}
                  required
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                />
              </div>

              <div>
                <label htmlFor="newPassword" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  New Password
                </label>
                <input
                  type="password"
                  id="newPassword"
                  name="newPassword"
                  value={passwordData.newPassword}
                  onChange={handlePasswordChange}
                  required
                  minLength={8}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                />
                {passwordErrors.length > 0 && (
                  <div className="mt-2 text-xs text-gray-600 dark:text-gray-400">
                    <p className="font-medium mb-1">Password must contain:</p>
                    <ul className="list-disc list-inside space-y-1">
                      {passwordErrors.map((err, idx) => (
                        <li key={idx} className="text-red-600 dark:text-red-400">{err}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  id="confirmPassword"
                  name="confirmPassword"
                  value={passwordData.confirmPassword}
                  onChange={handlePasswordChange}
                  required
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                />
              </div>

              <div className="flex space-x-2 pt-4">
                <button
                  type="submit"
                  disabled={loading || passwordErrors.length > 0}
                  className="flex-1 px-4 py-2 bg-blue-600 dark:bg-blue-700 text-white rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {loading ? 'Updating...' : 'Update Password'}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {activeTab === 'sendgrid' && (
            <form onSubmit={handleSendGridSubmit} className="space-y-4">
              <div>
                <label htmlFor="sendGridApiKey" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  SendGrid API Key <span className="text-red-500">*</span>
                  {sendGridApiKeyMasked && (
                    <span className="ml-2 text-xs font-normal text-green-600 dark:text-green-400">
                      (Configured: {sendGridApiKeyMasked})
                    </span>
                  )}
                </label>
                {sendGridApiKeyMasked && (
                  <div className="mb-2 p-2 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded text-xs text-green-700 dark:text-green-300">
                    API Key configured: {sendGridApiKeyMasked}
                  </div>
                )}
                {!sendGridApiKeyMasked && (
                  <div className="mb-2 p-2 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded text-xs text-yellow-700 dark:text-yellow-300">
                    No API key configured. Please enter your SendGrid API key below.
                  </div>
                )}
                <input
                  type="password"
                  id="sendGridApiKey"
                  name="sendGridApiKey"
                  value={sendGridApiKey}
                  onChange={(e) => {
                    setSendGridApiKey(e.target.value);
                    setError('');
                    setSuccess('');
                  }}
                  placeholder={sendGridApiKeyMasked ? "Enter new API key to update (or leave blank to keep current)" : "Enter your SendGrid API key (starts with SG.)"}
                  required={!sendGridApiKeyMasked}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 font-mono text-sm"
                />
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  {sendGridApiKeyMasked 
                    ? 'API key is configured. Enter a new key only if you want to update it. The last 6 characters are shown above for verification.'
                    : 'Your API key starts with "SG." and will be encrypted before storage.'}
                </p>
              </div>

              <div>
                <label htmlFor="sendGridSenderEmail" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Verified Sender Email Address <span className="text-red-500">*</span>
                </label>
                {sendGridSenderEmail && (
                  <div className="mb-2 p-2 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded text-xs text-green-700 dark:text-green-300">
                    Current sender email: {sendGridSenderEmail}
                  </div>
                )}
                {!sendGridSenderEmail && (
                  <div className="mb-2 p-2 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded text-xs text-yellow-700 dark:text-yellow-300">
                    No sender email configured. Please enter your verified sender email address below.
                  </div>
                )}
                <input
                  type="email"
                  id="sendGridSenderEmail"
                  name="sendGridSenderEmail"
                  value={sendGridSenderEmail}
                  onChange={(e) => {
                    setSendGridSenderEmail(e.target.value);
                    setError('');
                    setSuccess('');
                  }}
                  placeholder={sendGridSenderEmail ? "" : "Enter your verified sender email address"}
                  required
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                />
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  This email must be verified in SendGrid dashboard. It will be used as the "From" address for password reset emails.
                </p>
              </div>

              <div className="flex space-x-2 pt-4">
                <button
                  type="submit"
                  disabled={loading || (!sendGridApiKey.trim() && !sendGridApiKeyMasked) || !sendGridSenderEmail.trim()}
                  className="flex-1 px-4 py-2 bg-blue-600 dark:bg-blue-700 text-white rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {loading ? 'Saving...' : sendGridApiKeyMasked ? 'Update Configuration' : 'Save Configuration'}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
                >
                  Cancel
                </button>
              </div>

              <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                <div className="mb-2">
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                    Test your SendGrid configuration by sending a test email to your account email address ({user.email}):
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleTestEmail}
                  disabled={testingEmail}
                  className="w-full px-4 py-2 bg-green-600 dark:bg-green-700 text-white rounded-lg hover:bg-green-700 dark:hover:bg-green-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center"
                >
                  {testingEmail ? (
                    <>
                      <div className="inline-block animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2"></div>
                      Sending Test Email...
                    </>
                  ) : (
                    <>
                      <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      </svg>
                      Send Test Email
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
    </>
  );
}

export default UserSettings;

