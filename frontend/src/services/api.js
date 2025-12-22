import axios from 'axios';

// Detect API base URL based on current hostname
// When accessing via Cloudflare tunnel or production domain, use relative URLs
// When accessing locally, use direct connection
const getApiBaseUrl = () => {
  // First, check if we're accessing via Cloudflare tunnel or production domain
  // This takes precedence over VITE_API_URL to ensure tunnel works correctly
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
  
  // For local development, use VITE_API_URL if set
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL;
  }
  
  // Fallback: use localhost for local development (works with both localhost and 127.0.0.1)
  if (typeof window !== 'undefined') {
    const hostname = window.location.hostname;
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return 'http://localhost:3001';
    }
  }
  
  // Default: use relative URLs for production domains
  return '';
};

const API_BASE_URL = getApiBaseUrl();

// Debug logging (remove in production if needed)
if (typeof window !== 'undefined') {
  console.log('[API] Current hostname:', window.location.hostname);
  console.log('[API] API_BASE_URL:', API_BASE_URL || '(relative URLs)');
  console.log('[API] Full API URL example:', API_BASE_URL ? `${API_BASE_URL}/api/auth/login` : '/api/auth/login');
}

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000, // 30 second timeout for regular API calls
});

// Helper function to check if token is expired (with 5 minute buffer)
const isTokenExpired = (token) => {
  if (!token) return true;
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    const exp = payload.exp * 1000; // Convert to milliseconds
    const buffer = 5 * 60 * 1000; // 5 minutes buffer
    return Date.now() >= (exp - buffer);
  } catch {
    return true;
  }
};

// Helper function to refresh token
const refreshToken = async () => {
  const refreshTokenValue = localStorage.getItem('refreshToken');
  if (!refreshTokenValue) {
    throw new Error('No refresh token available');
  }

  try {
    const apiUrl = API_BASE_URL || '';
    const refreshUrl = apiUrl ? `${apiUrl}/api/auth/refresh` : '/api/auth/refresh';
    const response = await axios.post(refreshUrl, {
      refreshToken: refreshTokenValue
    }, {
      headers: {
        'Content-Type': 'application/json'
      }
    });

    const { accessToken, refreshToken: newRefreshToken } = response.data;
    localStorage.setItem('accessToken', accessToken);
    localStorage.setItem('refreshToken', newRefreshToken);
    return accessToken;
  } catch (error) {
    // If refresh token is invalid/expired, clear everything
    if (error.response?.status === 401) {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
      throw new Error('Refresh token expired. Please log in again.');
    }
    throw error;
  }
};

// Add access token to requests if available, and refresh if expired
let isRefreshing = false;
let refreshPromise = null;

api.interceptors.request.use(async (config) => {
  // Skip token check for auth endpoints
  if (config.url?.includes('/api/auth/')) {
    return config;
  }

  let accessToken = localStorage.getItem('accessToken');
  
  // Check if token is expired and refresh if needed
  if (accessToken && isTokenExpired(accessToken)) {
    // If already refreshing, wait for that promise
    if (isRefreshing && refreshPromise) {
      try {
        accessToken = await refreshPromise;
      } catch (error) {
        // Refresh failed, will be handled by response interceptor
        console.error('Token refresh in progress failed:', error);
      }
    } else {
      // Start refresh
      isRefreshing = true;
      refreshPromise = refreshToken();
      try {
        accessToken = await refreshPromise;
      } catch (error) {
        // Refresh failed, clear flag
        isRefreshing = false;
        refreshPromise = null;
        console.error('Failed to refresh token:', error);
        // Don't block the request, let the response interceptor handle it
      } finally {
        isRefreshing = false;
        refreshPromise = null;
      }
    }
  }

  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

// Handle auth errors and token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Skip refresh for auth endpoints to avoid infinite loop
    if (originalRequest.url?.includes('/api/auth/refresh') || 
        originalRequest.url?.includes('/api/auth/login') || 
        originalRequest.url?.includes('/api/auth/register') ||
        originalRequest.url?.includes('/api/weather')) {
      return Promise.reject(error);
    }

    // If token expired, try to refresh (only once per request)
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        // Use existing refresh promise if one is in progress
        let newAccessToken;
        if (isRefreshing && refreshPromise) {
          newAccessToken = await refreshPromise;
        } else {
          isRefreshing = true;
          refreshPromise = refreshToken();
          newAccessToken = await refreshPromise;
          isRefreshing = false;
          refreshPromise = null;
        }

        // Retry original request with new token
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        // Refresh failed - tokens are invalid/expired
        isRefreshing = false;
        refreshPromise = null;
        console.error('Token refresh failed:', refreshError);
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('user');
        
        // Redirect to login
        if (window.location.pathname !== '/') {
          window.location.href = '/';
        }
        return Promise.reject(new Error('Session expired. Please log in again.'));
      }
    }

    // If 403 or other auth error, check if we should redirect
    if (error.response?.status === 403 || error.response?.status === 401) {
      const hasTokens = localStorage.getItem('accessToken') && localStorage.getItem('refreshToken');
      if (!hasTokens && window.location.pathname !== '/login') {
        window.location.href = '/login';
      } else if (error.response?.status === 403) {
        // 403 means invalid token, try to refresh once
        if (!originalRequest._retry && hasTokens) {
          originalRequest._retry = true;
          try {
            const newAccessToken = await refreshToken();
            originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
            return api(originalRequest);
          } catch (refreshError) {
            // Refresh failed, clear and redirect
            localStorage.removeItem('accessToken');
            localStorage.removeItem('refreshToken');
            localStorage.removeItem('user');
            if (window.location.pathname !== '/login') {
              window.location.href = '/login';
            }
            return Promise.reject(new Error('Session expired. Please log in again.'));
          }
        } else {
          // Already retried or no tokens, redirect to login
          localStorage.removeItem('accessToken');
          localStorage.removeItem('refreshToken');
          localStorage.removeItem('user');
          if (window.location.pathname !== '/login') {
            window.location.href = '/login';
          }
        }
      }
    }

    return Promise.reject(error);
  }
);

/**
 * Separate axios instance for auth endpoints (login, register, refresh)
 * 
 * Performance Optimization:
 * - Bypasses token refresh interceptors (no overhead for auth calls)
 * - Uses shorter timeout (3s vs 30s) for faster failure detection
 * - Separate instance prevents interceptor logic from affecting auth flow
 * - Connects directly to backend (no Vite proxy overhead)
 */
const authApi = axios.create({
  baseURL: API_BASE_URL || '', // Empty string = relative URLs
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000, // Increased timeout to 30s for network issues
  // Ensure CORS is handled properly
  withCredentials: false,
});

// Add request interceptor for better error logging
authApi.interceptors.request.use(
  (config) => {
    const fullUrl = config.baseURL 
      ? `${config.baseURL}${config.url}` 
      : `${window.location.origin}${config.url}`;
    console.log('[AuthAPI] Request:', config.method?.toUpperCase(), fullUrl);
    return config;
  },
  (error) => {
    console.error('[AuthAPI] Request error:', error);
    return Promise.reject(error);
  }
);

// Add response interceptor for better error logging
authApi.interceptors.response.use(
  (response) => {
    console.log('[AuthAPI] Response:', response.status, response.config.url);
    return response;
  },
  (error) => {
    if (error.code === 'ECONNABORTED') {
      console.error('[AuthAPI] Request timeout:', error.config?.url);
    } else if (error.message === 'Network Error') {
      console.error('[AuthAPI] Network error:', {
        url: error.config?.url,
        baseURL: error.config?.baseURL,
        fullUrl: error.config?.baseURL 
          ? `${error.config.baseURL}${error.config.url}` 
          : `${window.location.origin}${error.config.url}`,
        message: error.message
      });
    } else {
      console.error('[AuthAPI] Response error:', {
        status: error.response?.status,
        url: error.config?.url,
        message: error.message
      });
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  register: (username, email, password) =>
    authApi.post('/api/auth/register', { username, email, password }),
  login: (username, password) =>
    authApi.post('/api/auth/login', { username, password }),
  verifyMFALogin: (mfaToken, code) =>
    authApi.post('/api/auth/verify-mfa', { mfaToken, code }),
  refresh: (refreshToken) =>
    authApi.post('/api/auth/refresh', { refreshToken }),
  logout: () => api.post('/api/auth/logout'),
  suspendedUserAction: (userId, action, password) =>
    authApi.post('/api/auth/suspended-user-action', { user_id: userId, action, password }),
  verifyEmail: (userId, code) =>
    authApi.post('/api/auth/verify-email', { user_id: userId, code }),
  resendVerification: (userId) =>
    authApi.post('/api/auth/resend-verification', { user_id: userId }),
};

export const bookmarksAPI = {
  getAll: (categoryId = null, favoritesOnly = false) =>
    api.get('/api/bookmarks', { params: { category_id: categoryId, favorites: favoritesOnly } }),
  getOne: (id) => api.get(`/api/bookmarks/${id}`),
  search: (query) => api.get('/api/bookmarks/search', { params: { q: query } }),
  create: (data) => api.post('/api/bookmarks', data),
  update: (id, data) => api.put(`/api/bookmarks/${id}`, data),
  delete: (id) => api.delete(`/api/bookmarks/${id}`),
  reorder: (bookmarks) => api.post('/api/bookmarks/reorder', { bookmarks }),
  toggleFavorite: (id, isFavorite) => api.put(`/api/bookmarks/${id}`, { is_favorite: isFavorite ? 1 : 0 }),
};

export const categoriesAPI = {
  getAll: () => api.get('/api/categories'),
  getOne: (id) => api.get(`/api/categories/${id}`),
  create: (data) => api.post('/api/categories', data),
  update: (id, data) => api.put(`/api/categories/${id}`, data),
  delete: (id) => api.delete(`/api/categories/${id}`),
  reorder: (categories) => api.post('/api/categories/reorder', { categories }),
};

export const userAPI = {
  getProfile: () => api.get('/api/user/profile'),
  updateProfile: (data) => api.put('/api/user/profile', data),
  uploadBackgroundImage: (file) => {
    const formData = new FormData();
    formData.append('background_image', file);
    return api.post('/api/user/upload-background-image', formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      },
      timeout: 60000, // 60 second timeout for large file uploads
      onUploadProgress: (progressEvent) => {
        if (progressEvent.total) {
          const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          console.log(`Upload progress: ${percentCompleted}%`);
        }
      }
    });
  },
  removeBackgroundImage: () => api.put('/api/user/profile', { remove_background_image: true }),
  updatePassword: (currentPassword, newPassword) =>
    api.put('/api/user/password', { currentPassword, newPassword }),
  getNotesCipherKeyStatus: () => api.get('/api/user/notes-cipher-key'),
  setNotesCipherKey: (cipherKey, oldCipherKey = null) =>
    api.put('/api/user/notes-cipher-key', { cipherKey, oldCipherKey }),
  exportData: () => api.get('/api/user/export', { responseType: 'blob' }),
  deleteAccount: (confirmUsername) => api.delete('/api/user/account', { data: { confirmUsername } }),
  getMFAStatus: () => api.get('/api/user/mfa/status'),
  setupMFA: () => api.post('/api/user/mfa/setup'),
  verifyMFASetup: (code) => api.post('/api/user/mfa/verify-setup', { code }),
  enableMFA: (code) => api.post('/api/user/mfa/enable', { code }),
  disableMFA: (password) => api.post('/api/user/mfa/disable', { password }),
  getBackupCodesStatus: () => api.get('/api/user/mfa/backup-codes'),
  regenerateBackupCodes: (password) => api.post('/api/user/mfa/regenerate-backup-codes', { password }),
  getStorageUsage: () => api.get('/api/user/storage-usage'),
};

export const passwordResetAPI = {
  requestReset: (email) => api.post('/api/auth/forgot-password', { email }),
  verifyToken: (token) => api.get(`/api/auth/verify-reset-token/${token}`),
  resetPassword: (token, password) => api.post('/api/auth/reset-password', { token, password }),
};

export const weatherAPI = {
  getWeather: (zipCode) => {
    // Always send zip_code parameter, even if null/empty, so backend knows it's explicitly null
    // Backend will only use DEFAULT_ZIP when parameter is undefined (not provided)
    const params = { zip_code: zipCode || null };
    return api.get('/api/weather/weather', { params, timeout: 15000 });
  },
  getSettings: (zipCode) => {
    // Always send zip_code parameter, even if null/empty
    const params = { zip_code: zipCode || null };
    return api.get('/api/weather/settings', { params, timeout: 5000 });
  },
  updateSettings: (settings) => api.put('/api/weather/settings', settings, { timeout: 5000 }),
};

export const adminAPI = {
  getAllUsers: () => api.get('/api/admin/users'),
  getUser: (id) => api.get(`/api/admin/users/${id}`),
  createUser: (userData) => api.post('/api/admin/users', userData),
  updateUser: (id, userData) => api.put(`/api/admin/users/${id}`, userData),
  deleteUser: (id) => api.delete(`/api/admin/users/${id}`),
  suspendUser: (id) => api.post(`/api/admin/users/${id}/suspend`),
  unsuspendUser: (id) => api.post(`/api/admin/users/${id}/unsuspend`),
  getUnsuspendRequests: () => api.get('/api/admin/unsuspend-requests'),
  approveUnsuspendRequest: (id) => api.post(`/api/admin/unsuspend-requests/${id}/approve`),
  rejectUnsuspendRequest: (id) => api.post(`/api/admin/unsuspend-requests/${id}/reject`),
  // SendGrid configuration (system-wide)
  getSendGridConfig: () => api.get('/api/admin/sendgrid-config'),
  configureSendGrid: (apiKey, senderEmail) => {
    const payload = { senderEmail };
    if (apiKey) {
      payload.apiKey = apiKey;
    }
    return api.post('/api/admin/configure-sendgrid', payload);
  },
  testSendGrid: (email) => api.post('/api/admin/test-sendgrid', { email }),
  // Admin email configuration
  getAdminEmail: () => api.get('/api/admin/admin-email'),
  setAdminEmail: (email) => api.post('/api/admin/admin-email', { email }),
};

export const notesAPI = {
  getAll: (categoryId = null, favoritesOnly = false) =>
    api.get('/api/notes', { params: { category_id: categoryId, favorites: favoritesOnly } }),
  getOne: (id) => api.get(`/api/notes/${id}`),
  search: (query) => api.get('/api/notes/search', { params: { q: query } }),
  create: (data) => api.post('/api/notes', data),
  update: (id, data) => api.put(`/api/notes/${id}`, data),
  delete: (id) => api.delete(`/api/notes/${id}`),
  reorder: (notes) => api.post('/api/notes/reorder', { notes }),
  toggleFavorite: (id, isFavorite) => api.put(`/api/notes/${id}`, { is_favorite: isFavorite ? 1 : 0 }),
};

export const noteCategoriesAPI = {
  getAll: () => api.get('/api/note-categories'),
  getOne: (id) => api.get(`/api/note-categories/${id}`),
  create: (data) => api.post('/api/note-categories', data),
  update: (id, data) => api.put(`/api/note-categories/${id}`, data),
  delete: (id) => api.delete(`/api/note-categories/${id}`),
  reorder: (categories) => api.post('/api/note-categories/reorder', { categories }),
};

export const sharedNotesAPI = {
  share: (noteId, data) => api.post('/api/shared-notes/share', { note_id: noteId, ...data }),
  getSharedNote: (token) => {
    // Use authApi for public endpoint (no auth required)
    return authApi.get(`/api/shared-notes/${token}`);
  },
  getAll: () => api.get('/api/shared-notes'),
  delete: (token) => api.delete(`/api/shared-notes/${token}`),
};

export const noteAttachmentsAPI = {
  upload: (noteId, file) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post(`/api/notes/${noteId}/attachments`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      },
      timeout: 120000, // 120 second timeout for large file uploads (100MB)
      onUploadProgress: (progressEvent) => {
        if (progressEvent.total) {
          const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          console.log(`File upload progress: ${percentCompleted}%`);
        }
      }
    });
  },
  getMetadata: (noteId) => api.get(`/api/notes/${noteId}/attachments`),
  download: (noteId, attachmentId) => 
    api.get(`/api/notes/${noteId}/attachments/${attachmentId}/download`, {
      responseType: 'blob',
      timeout: 120000 // 120 second timeout for large file downloads
    }),
  delete: (noteId, attachmentId) => api.delete(`/api/notes/${noteId}/attachments/${attachmentId}`),
};

export const chatsAPI = {
  invite: (identifier) => api.post('/api/chats/invite', { identifier }),
  getSessions: () => api.get('/api/chats/sessions'),
  getSession: (sessionId) => api.get(`/api/chats/${sessionId}`),
  joinSession: (sessionId) => api.post(`/api/chats/${sessionId}/join`),
  sendMessage: (sessionId, message, cipherKey) => 
    api.post(`/api/chats/${sessionId}/messages`, { message, cipherKey }),
  getMessages: (sessionId) => api.get(`/api/chats/${sessionId}/messages`),
  resetCipher: (sessionId) => api.post(`/api/chats/${sessionId}/reset-cipher`),
  acknowledgeCipher: (sessionId) => api.post(`/api/chats/${sessionId}/acknowledge-cipher`),
  markMessageRead: (sessionId, messageId) => 
    api.post(`/api/chats/${sessionId}/messages/${messageId}/read`),
  closeSession: (sessionId) => api.post(`/api/chats/${sessionId}/close`),
  uploadAttachment: (sessionId, messageId, file) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post(`/api/chats/${sessionId}/messages/${messageId}/attachments`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      },
      timeout: 60000, // 60 second timeout for file uploads (10MB limit)
      onUploadProgress: (progressEvent) => {
        if (progressEvent.total) {
          const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          console.log(`Chat attachment upload progress: ${percentCompleted}%`);
        }
      }
    });
  },
  getMessageAttachment: (sessionId, messageId) => 
    api.get(`/api/chats/${sessionId}/messages/${messageId}/attachments`),
  downloadAttachment: (sessionId, messageId, attachmentId) => 
    api.get(`/api/chats/${sessionId}/messages/${messageId}/attachments/${attachmentId}/download`, {
      responseType: 'blob',
      timeout: 60000 // 60 second timeout for file downloads (10MB limit)
    }),
};

export default api;

