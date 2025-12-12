import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { authAPI } from '../services/api';

function EmailVerification({ userId, email, onVerified }) {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState(600); // 10 minutes in seconds

  useEffect(() => {
    // Countdown timer
    const timer = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleCodeChange = (e) => {
    const value = e.target.value.replace(/\D/g, '').slice(0, 6);
    setCode(value);
    setError('');
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    setError('');
    
    if (code.length !== 6) {
      setError('Please enter a 6-digit verification code');
      return;
    }

    setLoading(true);
    try {
      const response = await authAPI.verifyEmail(userId, code);
      onVerified(response.data.user, response.data.accessToken, response.data.refreshToken, response.data.csrfToken);
      navigate('/bookmarks');
    } catch (err) {
      console.error('Verification error:', err);
      const errorMessage = err.response?.data?.message || 'Invalid verification code. Please try again.';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setResending(true);
    setError('');
    try {
      await authAPI.resendVerification(userId);
      setTimeRemaining(600); // Reset timer
      setError('');
      alert('Verification code resent! Please check your email (including spam folder).');
    } catch (err) {
      console.error('Resend error:', err);
      const errorMessage = err.response?.data?.message || 'Error resending verification code. Please try again.';
      setError(errorMessage);
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="bg-white p-8 rounded-lg shadow-xl w-full max-w-md">
        <h1 className="text-3xl font-bold text-center mb-2 text-gray-800">
          Lynx
        </h1>
        <h2 className="text-xl font-semibold text-center mb-6 text-gray-600">
          Verify Your Email
        </h2>

        <div className="mb-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
          <p className="text-sm text-yellow-800 font-medium mb-2">
            IMPORTANT: Account Verification Required
          </p>
          <p className="text-xs text-yellow-700">
            Your account will be automatically deleted if not verified within 10 minutes. 
            Please check your spam folder if you don't see the email.
          </p>
        </div>

        <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
          <p className="text-sm text-gray-700 mb-1">
            Verification code sent to:
          </p>
          <p className="text-sm font-medium text-gray-900">{email}</p>
        </div>

        {timeRemaining > 0 && (
          <div className="mb-4 text-center">
            <p className="text-sm text-gray-600">
              Time remaining: <span className="font-bold text-red-600">{formatTime(timeRemaining)}</span>
            </p>
          </div>
        )}

        {timeRemaining === 0 && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-sm text-red-800 font-medium">
              Verification code has expired. Please request a new code.
            </p>
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded" role="alert">
            <p className="font-medium">Error:</p>
            <p>{error}</p>
          </div>
        )}

        <form onSubmit={handleVerify} className="space-y-4">
          <div>
            <label htmlFor="code" className="block text-sm font-medium text-gray-700 mb-1">
              Enter 6-Digit Verification Code
            </label>
            <input
              type="text"
              id="code"
              name="code"
              value={code}
              onChange={handleCodeChange}
              required
              maxLength={6}
              placeholder="000000"
              className="w-full px-4 py-3 text-center text-2xl font-mono tracking-widest border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              disabled={loading || timeRemaining === 0}
            />
          </div>

          <button
            type="submit"
            disabled={loading || code.length !== 6 || timeRemaining === 0}
            className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? 'Verifying...' : 'Verify Email'}
          </button>
        </form>

        <div className="mt-4 text-center space-y-2">
          <button
            type="button"
            onClick={handleResend}
            disabled={resending || timeRemaining > 0}
            className="text-blue-600 hover:text-blue-800 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {resending ? 'Resending...' : 'Resend Verification Code'}
          </button>
          {timeRemaining > 0 && (
            <p className="text-xs text-gray-500">
              You can request a new code after the current one expires
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default EmailVerification;

