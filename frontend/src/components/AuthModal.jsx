import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { authAPI } from '../services/api';
import lynxLogoWhite from '../lynx-white.svg';

function AuthModal({ isOpen, onClose, mode = 'login', onLogin }) {
  const navigate = useNavigate();
  const [isRegister, setIsRegister] = useState(mode === 'signup');
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: ''
  });
  const [error, setError] = useState('');
  const [passwordErrors, setPasswordErrors] = useState([]);
  const [passwordRequirements, setPasswordRequirements] = useState({
    length: false,
    uppercase: false,
    lowercase: false,
    number: false,
    special: false
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [mfaRequired, setMfaRequired] = useState(null);
  const [mfaCode, setMfaCode] = useState(['', '', '', '', '', '']);
  const mfaCodeRefs = useRef([]);
  const [suspendedUser, setSuspendedUser] = useState(null); // { userId, username }
  const [suspendedPassword, setSuspendedPassword] = useState('');
  const [suspendedAction, setSuspendedAction] = useState(null); // 'delete' or 'request_unsuspend'
  const [suspendedLoading, setSuspendedLoading] = useState(false);
  const [suspendedError, setSuspendedError] = useState('');
  const [suspendedSuccess, setSuspendedSuccess] = useState('');

  useEffect(() => {
    setIsRegister(mode === 'signup');
  }, [mode]);

  useEffect(() => {
    if (isOpen) {
      setError('');
      setFormData({
        username: '',
        email: '',
        password: '',
        confirmPassword: ''
      });
      setPasswordErrors([]);
      setPasswordRequirements({
        length: false,
        uppercase: false,
        lowercase: false,
        number: false,
        special: false
      });
      setMfaRequired(null);
      setMfaCode(['', '', '', '', '', '']);
      setSuspendedUser(null);
      setSuspendedPassword('');
      setSuspendedAction(null);
      setSuspendedError('');
      setSuspendedSuccess('');
    }
  }, [isOpen, mode]);

  const validatePassword = (password) => {
    const requirements = {
      length: password.length >= 12,
      uppercase: /[A-Z]/.test(password),
      lowercase: /[a-z]/.test(password),
      number: /[0-9]/.test(password),
      special: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)
    };
    
    const errors = [];
    if (!requirements.length) {
      errors.push('At least 12 characters');
    }
    if (!requirements.uppercase) {
      errors.push('One uppercase letter');
    }
    if (!requirements.lowercase) {
      errors.push('One lowercase letter');
    }
    if (!requirements.number) {
      errors.push('One number');
    }
    if (!requirements.special) {
      errors.push('One special character');
    }
    
    return { errors, requirements };
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value
    });
    setError('');
    
    // Only validate password requirements when typing in the password field
    // Don't reset requirements when typing in confirm password or other fields
    if (isRegister && name === 'password') {
      const validation = validatePassword(value);
      setPasswordErrors(validation.errors);
      setPasswordRequirements(validation.requirements);
    }
    // Removed the else clause that was resetting password requirements
  };

  const handleMFAInputChange = (index, value) => {
    const digit = value.replace(/\D/g, '').slice(0, 1);
    const newCode = [...mfaCode];
    newCode[index] = digit;
    setMfaCode(newCode);
    setError('');

    if (digit && index < 5) {
      mfaCodeRefs.current[index + 1]?.focus();
    }

    if (digit && index === 5) {
      const fullCode = newCode.join('');
      if (fullCode.length === 6) {
        handleMFAVerify(fullCode);
      }
    }
  };

  const handleMFAKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !mfaCode[index] && index > 0) {
      mfaCodeRefs.current[index - 1]?.focus();
    }
  };

  const handleMFAPaste = (e) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData('text');
    const digits = pastedData.replace(/\D/g, '').slice(0, 6);
    
    if (digits.length === 6) {
      const newCode = digits.split('');
      setMfaCode(newCode);
      setError('');
      setTimeout(() => {
        handleMFAVerify(digits);
      }, 100);
    } else if (digits.length > 0) {
      const newCode = [...mfaCode];
      for (let i = 0; i < Math.min(digits.length, 6); i++) {
        newCode[i] = digits[i];
      }
      setMfaCode(newCode);
      setError('');
      const nextIndex = Math.min(digits.length, 5);
      mfaCodeRefs.current[nextIndex]?.focus();
    }
  };

  const handleMFAVerify = async (codeToVerify) => {
    const code = codeToVerify || mfaCode.join('');
    if (!code || code.length !== 6) {
      setError('Please enter a 6-digit code');
      return;
    }

    setError('');
    setLoading(true);

    try {
      const response = await authAPI.verifyMFALogin(mfaRequired.mfaToken, code);
      if (onLogin) {
        onLogin(response.data.user, response.data.accessToken, response.data.refreshToken, response.data.csrfToken);
      }
      // Redirect to bookmarks dashboard after login (don't call onClose as redirect will handle it)
      window.location.href = '/bookmarks';
    } catch (err) {
      console.error('MFA verification error:', err);
      const errorMessage = err.response?.data?.message || 'Invalid MFA code';
      setError(errorMessage);
      setMfaCode(['', '', '', '', '', '']);
      mfaCodeRefs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isRegister) {
        if (formData.password !== formData.confirmPassword) {
          setError('Passwords do not match');
          setLoading(false);
          return;
        }
        const passwordValidation = validatePassword(formData.password);
        if (passwordValidation.errors.length > 0) {
          setError('Password does not meet requirements');
          setLoading(false);
          return;
        }
        const response = await authAPI.register(
          formData.username,
          formData.email,
          formData.password
        );
        
        if (response.data.requiresVerification) {
          // Redirect to email verification page
          navigate('/login', { state: { verify: true, userId: response.data.userId, email: response.data.email } });
          onClose();
          return;
        }
        
        if (onLogin) {
          onLogin(response.data.user, response.data.accessToken, response.data.refreshToken, response.data.csrfToken);
        }
        // Redirect to bookmarks dashboard after login (don't call onClose as redirect will handle it)
        window.location.href = '/bookmarks';
      } else {
        const response = await authAPI.login(
          formData.username,
          formData.password
        );
        
        if (response.data.code === 'ACCOUNT_SUSPENDED') {
          setSuspendedUser({
            userId: response.data.user_id,
            username: formData.username
          });
          return;
        }
        
        if (response.data.requiresMFA && response.data.mfaToken) {
          setMfaRequired({ mfaToken: response.data.mfaToken });
          return;
        }
        
        if (onLogin) {
          onLogin(response.data.user, response.data.accessToken, response.data.refreshToken, response.data.csrfToken);
        }
        // Redirect to bookmarks dashboard after login (don't call onClose as redirect will handle it)
        window.location.href = '/bookmarks';
      }
    } catch (err) {
      console.error('Registration/Login error:', err);
      
      if (!err.response) {
        let errorMessage = 'Network error: Unable to connect to server.';
        if (err.code === 'ECONNABORTED') {
          errorMessage = 'Request timeout: The server took too long to respond. Please try again.';
        } else if (err.message === 'Network Error') {
          errorMessage = 'Network error: Cannot reach the server. Please check your connection and ensure the backend is running.';
        }
        setError(errorMessage);
        setLoading(false);
        return;
      }

      if (err.response?.status === 403 && err.response?.data?.code === 'ACCOUNT_SUSPENDED') {
        setSuspendedUser({
          userId: err.response.data.user_id,
          username: formData.username
        });
        return;
      }

      if (err.response?.status === 403 && err.response?.data?.code === 'EMAIL_NOT_VERIFIED') {
        navigate('/login', { state: { verify: true, userId: err.response.data.user_id, email: err.response.data.email } });
        onClose();
        return;
      }

      const errorMessage = err.response?.data?.message || 'An error occurred';
      const errorDetails = err.response?.data?.errors;
      
      if (errorDetails && Array.isArray(errorDetails)) {
        const errorMessages = errorDetails.map(e => {
          if (typeof e === 'string') return e;
          if (e.message) return e.message;
          if (e.msg) return e.msg;
          return JSON.stringify(e);
        });
        setError(errorMessages.join('. '));
      } else if (errorDetails) {
        setError(`${errorMessage}: ${JSON.stringify(errorDetails)}`);
      } else {
        setError(errorMessage || `Error: ${err.message || 'Unknown error occurred'}`);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSuspendedSubmit = async (e) => {
    e.preventDefault();
    if (!suspendedAction) {
      setSuspendedError('Please select an action');
      return;
    }

    setSuspendedError('');
    setSuspendedSuccess('');
    setSuspendedLoading(true);

    try {
      await authAPI.suspendedUserAction(suspendedUser.userId, suspendedAction, suspendedPassword);
      
      if (suspendedAction === 'delete') {
        setSuspendedSuccess('Your account has been deleted. Closing modal...');
        setTimeout(() => {
          onClose();
          navigate('/');
        }, 2000);
      } else {
        setSuspendedSuccess('Your unsuspend request has been submitted. An admin will review it and you will be notified via email when your account is unsuspended.');
        setSuspendedPassword('');
        setSuspendedAction(null);
      }
    } catch (err) {
      const errorMessage = err.response?.data?.message || 'An error occurred';
      setSuspendedError(errorMessage);
    } finally {
      setSuspendedLoading(false);
    }
  };

  if (!isOpen) return null;

  // Suspended User View
  if (suspendedUser) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 dark:bg-opacity-70 flex items-center justify-center z-50" onClick={onClose}>
        <div className="bg-gray-800 rounded-lg shadow-xl w-full max-w-md p-8 mx-5 sm:mx-0 relative" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 text-gray-400 hover:text-white transition-colors"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
          
          <div className="flex justify-center mb-6">
            <img src={lynxLogoWhite} alt="Lynx" className="h-16 w-auto" />
          </div>
          
          <div className="text-center mb-6">
            <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-yellow-900/30 mb-4">
              <svg className="h-6 w-6 text-yellow-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-white">Account Suspended</h2>
            <p className="mt-2 text-sm text-gray-400">
              Your account ({suspendedUser.username}) has been suspended. Please choose an option below.
            </p>
          </div>

          {suspendedError && (
            <div className="mb-4 p-3 bg-red-900/30 border border-red-600 text-red-300 rounded" role="alert">
              {suspendedError}
            </div>
          )}

          {suspendedSuccess && (
            <div className="mb-4 p-3 bg-green-900/30 border border-green-600 text-green-300 rounded" role="alert">
              {suspendedSuccess}
            </div>
          )}

          {!suspendedSuccess && (
            <form onSubmit={handleSuspendedSubmit} className="space-y-4">
              <div>
                <label htmlFor="suspendedPassword" className="block text-sm font-medium text-gray-300 mb-1">
                  Verify Password
                </label>
                <input
                  type="password"
                  id="suspendedPassword"
                  value={suspendedPassword}
                  onChange={(e) => setSuspendedPassword(e.target.value)}
                  required
                  className="w-full px-4 py-2 border border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-700 text-white"
                  placeholder="Enter your password"
                />
              </div>

              <div className="space-y-3">
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Choose an action:
                </label>
                
                <div className="space-y-2">
                  <label className="flex items-start p-4 border border-gray-600 rounded-lg cursor-pointer hover:bg-gray-700/50 transition-colors">
                    <input
                      type="radio"
                      name="suspendedAction"
                      value="request_unsuspend"
                      checked={suspendedAction === 'request_unsuspend'}
                      onChange={(e) => setSuspendedAction(e.target.value)}
                      className="mt-1 mr-3 h-4 w-4 text-blue-600 focus:ring-blue-500"
                    />
                    <div className="flex-1">
                      <div className="font-medium text-white">Request Account Unsuspension</div>
                      <div className="text-sm text-gray-400">
                        Request an admin to review and unsuspend your account. You will be notified via email when your account is unsuspended.
                      </div>
                    </div>
                  </label>

                  <label className="flex items-start p-4 border border-red-600 rounded-lg cursor-pointer hover:bg-red-900/20 transition-colors">
                    <input
                      type="radio"
                      name="suspendedAction"
                      value="delete"
                      checked={suspendedAction === 'delete'}
                      onChange={(e) => setSuspendedAction(e.target.value)}
                      className="mt-1 mr-3 h-4 w-4 text-red-600 focus:ring-red-500"
                    />
                    <div className="flex-1">
                      <div className="font-medium text-red-300">Delete My Account</div>
                      <div className="text-sm text-red-400">
                        Permanently delete your account and all associated data. This action cannot be undone.
                      </div>
                    </div>
                  </label>
                </div>
              </div>

              <div className="flex justify-center gap-4 pt-4">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-medium text-gray-300 hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={suspendedLoading || !suspendedAction || !suspendedPassword}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {suspendedLoading ? 'Processing...' : 'Submit'}
                </button>
              </div>
            </form>
          )}

          {suspendedSuccess && (
            <div className="flex justify-center pt-4">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-gray-300 hover:text-white transition-colors"
              >
                Close
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // MFA Verification View
  if (mfaRequired) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 dark:bg-opacity-70 flex items-center justify-center z-50" onClick={onClose}>
        <div className="bg-gray-800 rounded-lg shadow-xl w-full max-w-md p-8 mx-5 sm:mx-0" onClick={(e) => e.stopPropagation()}>
          <div className="flex justify-center mb-6">
            <img src={lynxLogoWhite} alt="Lynx" className="h-16 w-auto" />
          </div>
          <h2 className="text-xl font-semibold text-center mb-2 text-white">
            Multi-Factor Authentication
          </h2>
          <p className="text-sm text-gray-400 text-center mb-8">
            Enter the 6-digit verification code generated by <strong>your authenticator app</strong>.
          </p>

          {error && (
            <div className="mb-6 p-3 bg-red-900/30 border border-red-600 text-red-300 rounded" role="alert">
              {error}
            </div>
          )}

          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-300 mb-2 text-center">
              Verification Code
            </label>
            <div className="flex justify-center gap-2">
              {[0, 1, 2, 3, 4, 5].map((index) => (
                <input
                  key={index}
                  ref={(el) => (mfaCodeRefs.current[index] = el)}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={mfaCode[index]}
                  onChange={(e) => handleMFAInputChange(index, e.target.value)}
                  onKeyDown={(e) => handleMFAKeyDown(index, e)}
                  onPaste={handleMFAPaste}
                  className="w-12 h-14 text-center text-2xl font-semibold border-2 border-gray-600 rounded-lg bg-gray-700 text-white focus:border-blue-500 focus:outline-none"
                  autoFocus={index === 0}
                />
              ))}
            </div>
          </div>

          <div className="flex justify-center gap-4">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-300 hover:text-white transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 dark:bg-opacity-70 flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-gray-800 rounded-lg shadow-xl w-full max-w-md p-8 mx-5 sm:mx-0" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-center mb-6">
          <img src={lynxLogoWhite} alt="Lynx" className="h-16 w-auto" />
        </div>
        <h2 className="text-xl font-semibold text-center mb-6 text-white">
          {isRegister ? 'Create Account' : 'Sign In'}
        </h2>

        {error && (
          <div className="mb-4 p-3 bg-red-900/30 border border-red-600 text-red-300 rounded" role="alert">
            <p className="font-medium">Error:</p>
            <p>{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {isRegister && (
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-300 mb-1">
                Email
              </label>
              <input
                type="email"
                id="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                required
                className="w-full px-4 py-2 border border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-700 text-white"
              />
            </div>
          )}

          <div>
            <label htmlFor="username" className="block text-sm font-medium text-gray-300 mb-1">
              Username
            </label>
            <input
              type="text"
              id="username"
              name="username"
              value={formData.username}
              onChange={handleChange}
              required
              className="w-full px-4 py-2 border border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-700 text-white"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-300 mb-1">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                id="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                required
                className="w-full px-4 py-2 border border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-700 text-white pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-300"
              >
                {showPassword ? (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                  </svg>
                ) : (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                )}
              </button>
            </div>
            {isRegister && formData.password && (
              <div className="mt-2 text-xs">
                <p className="font-medium mb-2 text-gray-300">Password Requirements:</p>
                <ul className="space-y-1">
                  <li className={`flex items-center ${passwordRequirements.length ? 'text-green-400' : 'text-gray-400'}`}>
                    <svg className={`w-4 h-4 mr-2 ${passwordRequirements.length ? 'text-green-400' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      {passwordRequirements.length ? (
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      ) : (
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      )}
                    </svg>
                    At least 12 characters
                  </li>
                  <li className={`flex items-center ${passwordRequirements.uppercase ? 'text-green-400' : 'text-gray-400'}`}>
                    <svg className={`w-4 h-4 mr-2 ${passwordRequirements.uppercase ? 'text-green-400' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      {passwordRequirements.uppercase ? (
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      ) : (
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      )}
                    </svg>
                    One uppercase letter (A-Z)
                  </li>
                  <li className={`flex items-center ${passwordRequirements.lowercase ? 'text-green-400' : 'text-gray-400'}`}>
                    <svg className={`w-4 h-4 mr-2 ${passwordRequirements.lowercase ? 'text-green-400' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      {passwordRequirements.lowercase ? (
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      ) : (
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      )}
                    </svg>
                    One lowercase letter (a-z)
                  </li>
                  <li className={`flex items-center ${passwordRequirements.number ? 'text-green-400' : 'text-gray-400'}`}>
                    <svg className={`w-4 h-4 mr-2 ${passwordRequirements.number ? 'text-green-400' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      {passwordRequirements.number ? (
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      ) : (
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      )}
                    </svg>
                    One number (0-9)
                  </li>
                  <li className={`flex items-center ${passwordRequirements.special ? 'text-green-400' : 'text-gray-400'}`}>
                    <svg className={`w-4 h-4 mr-2 ${passwordRequirements.special ? 'text-green-400' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      {passwordRequirements.special ? (
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      ) : (
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      )}
                    </svg>
                    One special character (!@#$%^&*...)
                  </li>
                </ul>
              </div>
            )}
          </div>

          {isRegister && (
            <>
              <div>
                <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-300 mb-1">
                  Confirm Password
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    id="confirmPassword"
                    name="confirmPassword"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-2 border border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-700 text-white pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-300"
                  >
                    {showConfirmPassword ? (
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                      </svg>
                    ) : (
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? 'Processing...' : isRegister ? 'Create Account' : 'Sign In'}
          </button>
        </form>

        <div className="mt-6 text-center">
          <button
            type="button"
            onClick={() => {
              setIsRegister(!isRegister);
              setError('');
            }}
            className="text-blue-400 hover:text-blue-300 text-sm"
          >
            {isRegister ? 'Already have an account? Sign in' : "Don't have an account? Sign up"}
          </button>
        </div>

        {!isRegister && (
          <div className="mt-4 text-center">
            <a
              href="/forgot-password"
              className="text-blue-400 hover:text-blue-300 text-sm"
            >
              Forgot password?
            </a>
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-400 hover:text-white transition-colors"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  );
}

export default AuthModal;

