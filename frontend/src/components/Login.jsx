import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authAPI } from '../services/api';

function Login({ onLogin }) {
  const navigate = useNavigate();
  const [isRegister, setIsRegister] = useState(false);
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: ''
  });
  const [error, setError] = useState('');
  const [passwordErrors, setPasswordErrors] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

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

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value
    });
    setError('');
    
    // Validate password strength in real-time for registration
    if (isRegister && name === 'password') {
      setPasswordErrors(validatePassword(value));
    } else if (name !== 'password') {
      setPasswordErrors([]);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Prevent double submissions
    if (isSubmitting) return;
    
    setError('');
    setLoading(true);
    setIsSubmitting(true);

    try {
      let response;
      if (isRegister) {
        if (formData.password !== formData.confirmPassword) {
          setError('Passwords do not match');
          setLoading(false);
          setIsSubmitting(false);
          return;
        }
        const passwordValidation = validatePassword(formData.password);
        if (passwordValidation.length > 0) {
          setError('Password does not meet requirements');
          setLoading(false);
          setIsSubmitting(false);
          return;
        }
        response = await authAPI.register(
          formData.username,
          formData.email,
          formData.password
        );
      } else {
        response = await authAPI.login(
          formData.username,
          formData.password
        );
      }
      
      // Immediately call onLogin for instant UI update (optimistic update)
      onLogin(response.data.user, response.data.accessToken, response.data.refreshToken);
      // Navigation happens immediately via App.jsx routing - no delay needed
    } catch (err) {
      console.error('Registration/Login error:', err);
      console.error('Error details:', {
        message: err.message,
        code: err.code,
        response: err.response,
        request: err.request,
        config: err.config
      });
      
      // Handle network errors
      if (!err.response) {
        console.error('Network error - no response received');
        console.error('Request URL:', err.config?.url);
        console.error('Base URL:', err.config?.baseURL);
        console.error('Full URL:', err.config?.baseURL + err.config?.url);
        setError(`Network error: Unable to connect to server. Please check your connection. (${err.message || 'Unknown error'})`);
        setLoading(false);
        setIsSubmitting(false);
        return;
      }

      // Handle validation errors
      const errorMessage = err.response?.data?.message || 'An error occurred';
      const errorDetails = err.response?.data?.errors;
      
      if (errorDetails && Array.isArray(errorDetails)) {
        // Handle express-validator format errors
        const detailsText = errorDetails.map(e => {
          if (typeof e === 'string') return e;
          if (e.msg) return e.msg;
          if (e.message) return e.message;
          return JSON.stringify(e);
        }).join(', ');
        setError(detailsText || errorMessage);
      } else if (errorDetails) {
        setError(`${errorMessage}: ${JSON.stringify(errorDetails)}`);
      } else {
        setError(errorMessage || `Error: ${err.message || 'Unknown error occurred'}`);
      }
    } finally {
      setLoading(false);
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
      <div className="bg-white dark:bg-gray-800 p-8 rounded-lg shadow-xl w-full max-w-md border border-gray-200 dark:border-gray-700">
        <h1 className="text-3xl font-bold text-center mb-6 text-gray-800 dark:text-gray-100">
          Dashy
        </h1>
        <h2 className="text-xl font-semibold text-center mb-6 text-gray-600 dark:text-gray-400">
          {isRegister ? 'Create Account' : 'Sign In'}
        </h2>

        {error && (
          <div className="mb-4 p-3 bg-red-100 dark:bg-red-900/30 border border-red-400 dark:border-red-600 text-red-700 dark:text-red-300 rounded" role="alert">
            <p className="font-medium">Error:</p>
            <p>{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="username" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Username
            </label>
            <input
              type="text"
              id="username"
              name="username"
              value={formData.username}
              onChange={handleChange}
              required
              pattern="[a-zA-Z0-9_]+"
              title="Only letters, numbers, and underscores allowed"
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
            />
          </div>

          {isRegister && (
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Email
              </label>
              <input
                type="email"
                id="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                required
                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
              />
            </div>
          )}

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Password
            </label>
            <input
              type="password"
              id="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              required
              minLength={isRegister ? 8 : undefined}
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
            />
            {isRegister && passwordErrors.length > 0 && (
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

          {isRegister && (
            <div>
              <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Confirm Password
              </label>
              <input
                type="password"
                id="confirmPassword"
                name="confirmPassword"
                value={formData.confirmPassword}
                onChange={handleChange}
                required
                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading || isSubmitting || (isRegister && passwordErrors.length > 0)}
            className="w-full bg-blue-600 dark:bg-blue-700 text-white py-2 px-4 rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? 'Processing...' : isRegister ? 'Register' : 'Sign In'}
          </button>
        </form>

        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={() => {
              setIsRegister(!isRegister);
              setError('');
              setPasswordErrors([]);
              setFormData({
                username: '',
                email: '',
                password: '',
                confirmPassword: ''
              });
            }}
            className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 text-sm"
          >
            {isRegister
              ? 'Already have an account? Sign in'
              : "Don't have an account? Register"}
          </button>
        </div>

        {!isRegister && (
          <div className="mt-2 text-center">
            <button
              type="button"
              onClick={() => navigate('/forgot-password')}
              className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 text-sm"
            >
              Forgot your password?
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default Login;

