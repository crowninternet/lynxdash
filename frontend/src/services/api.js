import axios from 'axios';

// Use VITE_API_URL environment variable for direct backend connection
// In production, nginx handles routing
// In development, connects directly to backend (no proxy overhead)
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://192.168.1.22:3001';

// Debug: Log API base URL to verify environment variable is loaded
console.log('[API] import.meta.env.VITE_API_URL:', import.meta.env.VITE_API_URL);
console.log('[API] API_BASE_URL:', API_BASE_URL);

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
    const response = await axios.post(`${API_BASE_URL || ''}/api/auth/refresh`, {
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
        if (window.location.pathname !== '/login') {
          window.location.href = '/login';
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
  baseURL: API_BASE_URL, // Direct backend connection via VITE_API_URL
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000, // Increased timeout to 10s for network issues
  // Ensure CORS is handled properly
  withCredentials: false,
});

export const authAPI = {
  register: (username, email, password) =>
    authApi.post('/api/auth/register', { username, email, password }),
  login: (username, password) => {
    const startTime = performance.now();
    console.log('[API] Login request starting at', startTime);
    console.log('[API] Full login URL:', authApi.defaults.baseURL + '/api/auth/login');
    return authApi.post('/api/auth/login', { username, password })
      .then(response => {
        console.log('[API] Login response received in', performance.now() - startTime, 'ms');
        return response;
      })
      .catch(error => {
        console.error('[API] Login error after', performance.now() - startTime, 'ms:', error);
        console.error('[API] Error response:', error.response?.data);
        console.error('[API] Error status:', error.response?.status);
        throw error;
      });
  },
  refresh: (refreshToken) =>
    authApi.post('/api/auth/refresh', { refreshToken }),
};

export const bookmarksAPI = {
  getAll: (categoryId = null) =>
    api.get('/api/bookmarks', { params: { category_id: categoryId } }),
  getOne: (id) => api.get(`/api/bookmarks/${id}`),
  search: (query) => api.get('/api/bookmarks/search', { params: { q: query } }),
  create: (data) => api.post('/api/bookmarks', data),
  update: (id, data) => api.put(`/api/bookmarks/${id}`, data),
  delete: (id) => api.delete(`/api/bookmarks/${id}`),
  reorder: (bookmarks) => api.post('/api/bookmarks/reorder', { bookmarks }),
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
      }
    });
  },
  removeBackgroundImage: () => api.put('/api/user/profile', { remove_background_image: true }),
  updatePassword: (currentPassword, newPassword) =>
    api.put('/api/user/password', { currentPassword, newPassword }),
  configureSendGrid: (apiKey, senderEmail) => {
    const payload = { senderEmail };
    if (apiKey) {
      payload.apiKey = apiKey;
    }
    return api.post('/api/user/configure-sendgrid', payload);
  },
  getSendGridConfig: () => api.get('/api/user/sendgrid-config'),
  testSendGrid: () => api.post('/api/user/test-sendgrid'),
};

export const passwordResetAPI = {
  requestReset: (email) => api.post('/api/auth/forgot-password', { email }),
  verifyToken: (token) => api.get(`/api/auth/verify-reset-token/${token}`),
  resetPassword: (token, password) => api.post('/api/auth/reset-password', { token, password }),
};

export const weatherAPI = {
  getWeather: () => api.get('/api/weather/weather', { timeout: 15000 }),
  getSettings: () => api.get('/api/weather/settings', { timeout: 5000 }),
  updateSettings: (settings) => api.put('/api/weather/settings', settings, { timeout: 5000 }),
};

export default api;

