import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { authAPI, passwordResetAPI } from '../services/api';
import lynxLogoWhite from '../lynx-white.svg';

function AuthModal({ isOpen, onClose, mode = 'login', onLogin, initialData = {} }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [currentMode, setCurrentMode] = useState(mode);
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
  
  // Email verification state
  const [verificationRequired, setVerificationRequired] = useState(null); // { userId, email }
  const [verificationCode, setVerificationCode] = useState('');
  const [verificationError, setVerificationError] = useState('');
  const [verificationLoading, setVerificationLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState(600); // 10 minutes
  
  // Forgot password state
  const [forgotPasswordEmail, setForgotPasswordEmail] = useState('');
  const [forgotPasswordError, setForgotPasswordError] = useState('');
  const [forgotPasswordSuccess, setForgotPasswordSuccess] = useState(false);
  const [forgotPasswordLoading, setForgotPasswordLoading] = useState(false);
  
  // Reset password state
  const [resetPasswordToken, setResetPasswordToken] = useState(null);
  const [resetPasswordValidating, setResetPasswordValidating] = useState(false);
  const [resetPasswordTokenValid, setResetPasswordTokenValid] = useState(false);
  const [resetPasswordEmail, setResetPasswordEmail] = useState('');
  const [resetPasswordData, setResetPasswordData] = useState({
    password: '',
    confirmPassword: ''
  });
  const [resetPasswordErrors, setResetPasswordErrors] = useState([]);
  const [resetPasswordError, setResetPasswordError] = useState('');
  const [resetPasswordSuccess, setResetPasswordSuccess] = useState(false);
  const [resetPasswordLoading, setResetPasswordLoading] = useState(false);

  useEffect(() => {
    setCurrentMode(mode);
    setIsRegister(mode === 'signup');
    
    // Check for reset password token in URL
    if (mode === 'reset-password' || searchParams.get('token')) {
      const token = searchParams.get('token') || initialData.token;
      if (token) {
        setResetPasswordToken(token);
        setCurrentMode('reset-password');
      }
    }
    
    // Set initial data for email verification
    if (mode === 'email-verification' && initialData.userId && initialData.email) {
      setVerificationRequired({
        userId: initialData.userId,
        email: initialData.email
      });
      setTimeRemaining(600);
    }
  }, [mode, initialData, searchParams]);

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
      setVerificationRequired(null);
      setVerificationCode('');
      setVerificationError('');
      setForgotPasswordEmail('');
      setForgotPasswordError('');
      setForgotPasswordSuccess(false);
      setResetPasswordToken(null);
      setResetPasswordTokenValid(false);
      setResetPasswordEmail('');
      setResetPasswordData({ password: '', confirmPassword: '' });
      setResetPasswordErrors([]);
      setResetPasswordError('');
      setResetPasswordSuccess(false);
      
      // Check for reset password token in URL when modal opens
      const token = searchParams.get('token');
      if (token) {
        setResetPasswordToken(token);
        setCurrentMode('reset-password');
        validateResetToken(token);
      }
    }
  }, [isOpen, searchParams]);
  
  // Email verification countdown timer
  useEffect(() => {
    if (verificationRequired && timeRemaining > 0) {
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
    }
  }, [verificationRequired, timeRemaining]);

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
          // Show email verification in modal
          setVerificationRequired({
            userId: response.data.userId,
            email: response.data.email
          });
          setTimeRemaining(600);
          setCurrentMode('email-verification');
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
        setVerificationRequired({
          userId: err.response.data.user_id,
          email: err.response.data.email
        });
        setTimeRemaining(600);
        setCurrentMode('email-verification');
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

  const validateResetToken = async (token) => {
    if (!token) {
      setResetPasswordTokenValid(false);
      setResetPasswordError('Invalid reset link. Please request a new password reset.');
      setResetPasswordValidating(false);
      return;
    }

    setResetPasswordValidating(true);
    try {
      const response = await passwordResetAPI.verifyToken(token);
      setResetPasswordTokenValid(response.data.valid);
      setResetPasswordEmail(response.data.email || '');
      if (!response.data.valid) {
        setResetPasswordError('Invalid or expired reset token.');
      }
    } catch (err) {
      setResetPasswordTokenValid(false);
      const errorMessage = err.response?.data?.message || 'Invalid or expired reset token.';
      setResetPasswordError(errorMessage);
    } finally {
      setResetPasswordValidating(false);
    }
  };

  const validateResetPassword = (password) => {
    const errors = [];
    if (password.length < 12) {
      errors.push('At least 12 characters');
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

  const handleForgotPasswordSubmit = async (e) => {
    e.preventDefault();
    setForgotPasswordError('');
    setForgotPasswordSuccess(false);
    setForgotPasswordLoading(true);

    try {
      await passwordResetAPI.requestReset(forgotPasswordEmail);
      setForgotPasswordSuccess(true);
    } catch (err) {
      console.error('Password reset request error:', err);
      const errorMessage = err.response?.data?.message || 'An error occurred. Please try again.';
      setForgotPasswordError(errorMessage);
    } finally {
      setForgotPasswordLoading(false);
    }
  };

  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    setResetPasswordError('');

    if (resetPasswordData.password !== resetPasswordData.confirmPassword) {
      setResetPasswordError('Passwords do not match');
      return;
    }

    const passwordValidation = validateResetPassword(resetPasswordData.password);
    if (passwordValidation.length > 0) {
      setResetPasswordError('Password does not meet requirements');
      setResetPasswordErrors(passwordValidation);
      return;
    }

    setResetPasswordLoading(true);

    try {
      await passwordResetAPI.resetPassword(resetPasswordToken, resetPasswordData.password);
      setResetPasswordSuccess(true);
      setTimeout(() => {
        onClose();
        setCurrentMode('login');
        setResetPasswordSuccess(false);
      }, 3000);
    } catch (err) {
      console.error('Password reset error:', err);
      const errorMessage = err.response?.data?.message || 'An error occurred. Please try again.';
      const errorDetails = err.response?.data?.errors;
      
      if (errorDetails && Array.isArray(errorDetails)) {
        const detailsText = errorDetails.map(e => {
          if (typeof e === 'string') return e;
          if (e.msg) return e.msg;
          if (e.message) return e.message;
          return JSON.stringify(e);
        }).join(', ');
        setResetPasswordError(detailsText || errorMessage);
      } else {
        setResetPasswordError(errorMessage);
      }
    } finally {
      setResetPasswordLoading(false);
    }
  };

  const handleVerificationSubmit = async (e) => {
    e.preventDefault();
    setVerificationError('');
    
    if (verificationCode.length !== 6) {
      setVerificationError('Please enter a 6-digit verification code');
      return;
    }

    setVerificationLoading(true);
    try {
      const response = await authAPI.verifyEmail(verificationRequired.userId, verificationCode);
      if (onLogin) {
        onLogin(response.data.user, response.data.accessToken, response.data.refreshToken, response.data.csrfToken);
      }
      // Redirect to bookmarks dashboard after successful email verification
      window.location.href = '/bookmarks';
    } catch (err) {
      console.error('Verification error:', err);
      const errorMessage = err.response?.data?.message || 'Invalid verification code. Please try again.';
      setVerificationError(errorMessage);
    } finally {
      setVerificationLoading(false);
    }
  };

  const handleResendVerification = async () => {
    setResending(true);
    setVerificationError('');
    try {
      await authAPI.resendVerification(verificationRequired.userId);
      setTimeRemaining(600); // Reset timer
      setVerificationError('');
      alert('Verification code resent! Please check your email (including spam folder).');
    } catch (err) {
      console.error('Resend error:', err);
      const errorMessage = err.response?.data?.message || 'Error resending verification code. Please try again.';
      setVerificationError(errorMessage);
    } finally {
      setResending(false);
    }
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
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

  // Reset Password - Validating Token
  if (currentMode === 'reset-password' && resetPasswordValidating) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 dark:bg-opacity-70 flex items-center justify-center z-50" onClick={onClose}>
        <div className="bg-gray-800 rounded-lg shadow-xl w-full max-w-md p-8 mx-5 sm:mx-0 text-center" onClick={(e) => e.stopPropagation()}>
          <div className="flex justify-center mb-6">
            <img src={lynxLogoWhite} alt="Lynx" className="h-16 w-auto" />
          </div>
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-gray-600 border-t-blue-600 mb-4"></div>
          <p className="text-gray-300">Validating reset token...</p>
        </div>
      </div>
    );
  }

  // Reset Password - Invalid Token
  if (currentMode === 'reset-password' && !resetPasswordValidating && !resetPasswordTokenValid) {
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
          <div className="mb-4 p-4 bg-red-900/30 border border-red-600 text-red-300 rounded">
            <p className="font-medium">Invalid Reset Link</p>
            <p className="mt-2 text-sm">{resetPasswordError}</p>
          </div>
          <button
            onClick={() => {
              setCurrentMode('forgot-password');
              setResetPasswordError('');
            }}
            className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors"
          >
            Request New Reset Link
          </button>
        </div>
      </div>
    );
  }

  // Reset Password - Valid Token
  if (currentMode === 'reset-password' && resetPasswordTokenValid) {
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
          <h2 className="text-xl font-semibold text-center mb-6 text-white">Reset Password</h2>

          {resetPasswordSuccess ? (
            <div className="text-center">
              <div className="mb-4 p-4 bg-green-900/30 border border-green-600 text-green-300 rounded">
                <p className="font-medium">Password Reset Successful!</p>
                <p className="mt-2 text-sm">Your password has been reset. Closing modal...</p>
              </div>
            </div>
          ) : (
            <>
              {resetPasswordEmail && (
                <p className="mb-4 text-gray-400 text-sm text-center">
                  Resetting password for: <strong className="text-white">{resetPasswordEmail}</strong>
                </p>
              )}

              {resetPasswordError && (
                <div className="mb-4 p-3 bg-red-900/30 border border-red-600 text-red-300 rounded" role="alert">
                  {resetPasswordError}
                </div>
              )}

              <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
                <div>
                  <label htmlFor="resetPassword" className="block text-sm font-medium text-gray-300 mb-1">
                    New Password
                  </label>
                  <input
                    type="password"
                    id="resetPassword"
                    name="password"
                    value={resetPasswordData.password}
                    onChange={(e) => {
                      const value = e.target.value;
                      setResetPasswordData({ ...resetPasswordData, password: value });
                      setResetPasswordErrors(validateResetPassword(value));
                      setResetPasswordError('');
                    }}
                    required
                    minLength={12}
                    className="w-full px-4 py-2 border border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-700 text-white"
                  />
                  {resetPasswordErrors.length > 0 && (
                    <div className="mt-2 text-xs text-gray-400">
                      <p className="font-medium mb-1">Password must contain:</p>
                      <ul className="list-disc list-inside space-y-1">
                        {resetPasswordErrors.map((err, idx) => (
                          <li key={idx} className="text-red-400">{err}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div>
                  <label htmlFor="resetConfirmPassword" className="block text-sm font-medium text-gray-300 mb-1">
                    Confirm New Password
                  </label>
                  <input
                    type="password"
                    id="resetConfirmPassword"
                    name="confirmPassword"
                    value={resetPasswordData.confirmPassword}
                    onChange={(e) => {
                      setResetPasswordData({ ...resetPasswordData, confirmPassword: e.target.value });
                      setResetPasswordError('');
                    }}
                    required
                    minLength={12}
                    className="w-full px-4 py-2 border border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-700 text-white"
                  />
                </div>

                <button
                  type="submit"
                  disabled={resetPasswordLoading || resetPasswordErrors.length > 0}
                  className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {resetPasswordLoading ? 'Resetting...' : 'Reset Password'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    );
  }

  // Forgot Password View
  if (currentMode === 'forgot-password') {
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
          <h2 className="text-xl font-semibold text-center mb-6 text-white">Reset Password</h2>

          {forgotPasswordSuccess ? (
            <div className="text-center">
              <div className="mb-4 p-4 bg-green-900/30 border border-green-600 text-green-300 rounded">
                <p className="font-medium">Email Sent!</p>
                <p className="mt-2 text-sm">
                  If an account with that email exists, a password reset link has been sent.
                  Please check your email and follow the instructions.
                </p>
              </div>
              <button
                onClick={() => {
                  setCurrentMode('login');
                  setForgotPasswordSuccess(false);
                }}
                className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors"
              >
                Back to Sign In
              </button>
            </div>
          ) : (
            <>
              {forgotPasswordError && (
                <div className="mb-4 p-3 bg-red-900/30 border border-red-600 text-red-300 rounded" role="alert">
                  {forgotPasswordError}
                </div>
              )}

              <p className="mb-4 text-gray-400 text-sm">
                Enter your email address and we'll send you a link to reset your password.
              </p>

              <form onSubmit={handleForgotPasswordSubmit} className="space-y-4">
                <div>
                  <label htmlFor="forgotEmail" className="block text-sm font-medium text-gray-300 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    id="forgotEmail"
                    name="email"
                    value={forgotPasswordEmail}
                    onChange={(e) => setForgotPasswordEmail(e.target.value)}
                    required
                    className="w-full px-4 py-2 border border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-700 text-white"
                    placeholder="your@email.com"
                  />
                </div>

                <button
                  type="submit"
                  disabled={forgotPasswordLoading}
                  className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {forgotPasswordLoading ? 'Sending...' : 'Send Reset Link'}
                </button>
              </form>

              <div className="mt-4 text-center">
                <button
                  type="button"
                  onClick={() => setCurrentMode('login')}
                  className="text-blue-400 hover:text-blue-300 text-sm"
                >
                  Back to Sign In
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  // Email Verification View
  if (currentMode === 'email-verification' && verificationRequired) {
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
          <h2 className="text-xl font-semibold text-center mb-6 text-white">Verify Your Email</h2>

          <div className="mb-4 p-4 bg-yellow-900/30 border border-yellow-600 rounded-lg">
            <p className="text-sm text-yellow-300 font-medium mb-2">
              IMPORTANT: Account Verification Required
            </p>
            <p className="text-xs text-yellow-400">
              Your account will be automatically deleted if not verified within 10 minutes. 
              Please check your spam folder if you don't see the email.
            </p>
          </div>

          <div className="mb-4 p-3 bg-blue-900/30 border border-blue-600 rounded-lg">
            <p className="text-sm text-gray-300 mb-1">
              Verification code sent to:
            </p>
            <p className="text-sm font-medium text-white">{verificationRequired.email}</p>
          </div>

          {timeRemaining > 0 && (
            <div className="mb-4 text-center">
              <p className="text-sm text-gray-400">
                Time remaining: <span className="font-bold text-red-400">{formatTime(timeRemaining)}</span>
              </p>
            </div>
          )}

          {timeRemaining === 0 && (
            <div className="mb-4 p-3 bg-red-900/30 border border-red-600 rounded-lg">
              <p className="text-sm text-red-300 font-medium">
                Verification code has expired. Please request a new code.
              </p>
            </div>
          )}

          {verificationError && (
            <div className="mb-4 p-3 bg-red-900/30 border border-red-600 text-red-300 rounded" role="alert">
              <p className="font-medium">Error:</p>
              <p>{verificationError}</p>
            </div>
          )}

          <form onSubmit={handleVerificationSubmit} className="space-y-4">
            <div>
              <label htmlFor="verificationCode" className="block text-sm font-medium text-gray-300 mb-1">
                Enter 6-Digit Verification Code
              </label>
              <input
                type="text"
                id="verificationCode"
                name="code"
                value={verificationCode}
                onChange={(e) => {
                  const value = e.target.value.replace(/\D/g, '').slice(0, 6);
                  setVerificationCode(value);
                  setVerificationError('');
                }}
                required
                maxLength={6}
                placeholder="000000"
                className="w-full px-4 py-3 text-center text-2xl font-mono tracking-widest border border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-700 text-white"
                disabled={verificationLoading || timeRemaining === 0}
              />
            </div>

            <button
              type="submit"
              disabled={verificationLoading || verificationCode.length !== 6 || timeRemaining === 0}
              className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {verificationLoading ? 'Verifying...' : 'Verify Email'}
            </button>
          </form>

          <div className="mt-4 text-center space-y-2">
            <button
              type="button"
              onClick={handleResendVerification}
              disabled={resending || timeRemaining > 0}
              className="text-blue-400 hover:text-blue-300 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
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
            <button
              type="button"
              onClick={() => setCurrentMode('forgot-password')}
              className="text-blue-400 hover:text-blue-300 text-sm"
            >
              Forgot password?
            </button>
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

