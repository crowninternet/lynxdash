import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { authAPI } from '../services/api';
import SuspendedUserLogin from './SuspendedUserLogin';
import EmailVerification from './EmailVerification';
import Footer from './Footer';
import lynxLogo from '../lynx.svg';

function Login({ onLogin }) {
  const navigate = useNavigate();
  const [isRegister, setIsRegister] = useState(false);
  const [suspendedUser, setSuspendedUser] = useState(null); // { userId, username }
  const [verificationRequired, setVerificationRequired] = useState(null); // { userId, email }
  const [unverifiedUser, setUnverifiedUser] = useState(null); // { userId, email }
  const [mfaRequired, setMfaRequired] = useState(null); // { mfaToken }
  const [mfaCode, setMfaCode] = useState(['', '', '', '', '', '']);
  const mfaCodeRefs = useRef([]);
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

  // If suspended user is detected, show SuspendedUserLogin component
  if (suspendedUser) {
    return <SuspendedUserLogin userId={suspendedUser.userId} username={suspendedUser.username} />;
  }

  // If verification is required, show EmailVerification component
  if (verificationRequired) {
    return (
      <EmailVerification 
        userId={verificationRequired.userId} 
        email={verificationRequired.email}
        onVerified={onLogin}
      />
    );
  }

  // If MFA is required, show MFA verification form
  if (mfaRequired) {
    const handleMFAInputChange = (index, value) => {
      // Only allow single digit
      const digit = value.replace(/\D/g, '').slice(0, 1);
      const newCode = [...mfaCode];
      newCode[index] = digit;
      setMfaCode(newCode);
      setError('');

      // Auto-focus next input
      if (digit && index < 5) {
        mfaCodeRefs.current[index + 1]?.focus();
      }

      // Auto-submit when all 6 digits are entered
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
        // Fill all 6 fields with the pasted digits
        const newCode = digits.split('');
        setMfaCode(newCode);
        setError('');
        // Auto-submit after a brief delay to ensure state is updated
        setTimeout(() => {
          handleMFAVerify(digits);
        }, 100);
      } else if (digits.length > 0) {
        // Fill what we can from the beginning
        const newCode = [...mfaCode];
        for (let i = 0; i < Math.min(digits.length, 6); i++) {
          newCode[i] = digits[i];
        }
        setMfaCode(newCode);
        setError('');
        // Focus the next empty field or the last field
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
        onLogin(response.data.user, response.data.accessToken, response.data.refreshToken);
        // Redirect to bookmarks dashboard after successful MFA verification
        navigate('/bookmarks');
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

    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
        <div className="bg-white p-8 rounded-lg shadow-xl w-full max-w-md">
          <div className="flex justify-center mb-6">
            <img src={lynxLogo} alt="Lynx" className="w-[200px] h-auto" />
          </div>
          <h2 className="text-xl font-semibold text-center mb-2 text-gray-600">
            Multi-Factor Authentication
          </h2>
          <p className="text-sm text-gray-600 text-center mb-8">
            Enter the 6-digit verification code generated by <strong>your authenticator app</strong>.
          </p>

          {error && (
            <div className="mb-6 p-3 bg-red-100 border border-red-400 text-red-700 rounded" role="alert">
              {error}
            </div>
          )}

          <div className="space-y-6">
            <div>
              <div className="flex justify-center items-center gap-2 mb-6">
                {[0, 1, 2, 3, 4, 5].map((index) => (
                  <React.Fragment key={index}>
                    <input
                      ref={(el) => (mfaCodeRefs.current[index] = el)}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={1}
                      value={mfaCode[index]}
                      onChange={(e) => handleMFAInputChange(index, e.target.value)}
                      onKeyDown={(e) => handleMFAKeyDown(index, e)}
                      onPaste={handleMFAPaste}
                      data-index={index}
                      disabled={loading}
                      className="w-12 h-14 text-center text-2xl font-semibold border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none disabled:opacity-50 disabled:cursor-not-allowed"
                      autoFocus={index === 0}
                    />
                    {index === 2 && (
                      <span className="text-gray-400 mx-1">-</span>
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleMFAVerify()}
              disabled={loading || mfaCode.join('').length !== 6}
              className="w-full bg-purple-500 hover:bg-purple-600 text-white py-3 px-4 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium"
            >
              {loading ? 'Verifying...' : 'Continue'}
            </button>
          </div>

          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => {
                setMfaRequired(null);
                setMfaCode(['', '', '', '', '', '']);
                setError('');
                setFormData({ ...formData, password: '' });
              }}
              className="text-blue-600 hover:text-blue-800 text-sm"
            >
              Back to login
            </button>
          </div>

          <Footer />
        </div>
      </div>
    );
  }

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
    
    // Validate password strength in real-time for registration
    if (isRegister && name === 'password') {
      const validation = validatePassword(value);
      setPasswordErrors(validation.errors);
      setPasswordRequirements(validation.requirements);
    } else if (name !== 'password') {
      setPasswordErrors([]);
      setPasswordRequirements({
        length: false,
        uppercase: false,
        lowercase: false,
        number: false,
        special: false
      });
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
        
        // Check if verification is required
        if (response.data.requiresVerification) {
          setVerificationRequired({
            userId: response.data.userId,
            email: response.data.email
          });
          return;
        }
        
        onLogin(response.data.user, response.data.accessToken, response.data.refreshToken);
        // Redirect to bookmarks dashboard after successful registration
        navigate('/bookmarks');
      } else {
        const response = await authAPI.login(
          formData.username,
          formData.password
        );
        
        // Check if account is suspended
        if (response.data.code === 'ACCOUNT_SUSPENDED') {
          setSuspendedUser({
            userId: response.data.user_id,
            username: formData.username
          });
          return;
        }
        
        // Check if MFA is required
        if (response.data.requiresMFA && response.data.mfaToken) {
          setMfaRequired({ mfaToken: response.data.mfaToken });
          return;
        }
        
        onLogin(response.data.user, response.data.accessToken, response.data.refreshToken);
        // Redirect to bookmarks dashboard after successful login
        navigate('/bookmarks');
      }
    } catch (err) {
      console.error('Registration/Login error:', err);
      
      // Handle network errors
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

      // Handle suspended account
      if (err.response?.status === 403 && err.response?.data?.code === 'ACCOUNT_SUSPENDED') {
        setSuspendedUser({
          userId: err.response.data.user_id,
          username: formData.username
        });
        return;
      }

      // Handle unverified email
      if (err.response?.status === 403 && err.response?.data?.code === 'EMAIL_NOT_VERIFIED') {
        setUnverifiedUser({
          userId: err.response.data.user_id,
          email: err.response.data.email
        });
        setVerificationRequired({
          userId: err.response.data.user_id,
          email: err.response.data.email
        });
        return;
      }

      // Handle validation errors
      const errorMessage = err.response?.data?.message || 'An error occurred';
      const errorDetails = err.response?.data?.errors;
      
      if (errorDetails && Array.isArray(errorDetails)) {
        // Handle multiple errors (e.g., both username and email taken)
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

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="bg-white p-8 rounded-lg shadow-xl w-full max-w-md">
        <div className="flex justify-center mb-6">
          <img src={lynxLogo} alt="Lynx" className="w-[200px] h-auto" />
        </div>
        <h2 className="text-xl font-semibold text-center mb-6 text-gray-600">
          {isRegister ? 'Create Account' : 'Sign In'}
        </h2>

        {error && (
          <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded" role="alert">
            <p className="font-medium">Error:</p>
            <p>{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="username" className="block text-sm font-medium text-gray-700 mb-1">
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
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          {isRegister && (
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
                Email
              </label>
              <input
                type="email"
                id="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                required
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          )}

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                id="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                required
                minLength={isRegister ? 12 : undefined}
                className="w-full px-4 py-2 pr-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.906 5.236m-3.59-3.59L3 3m16.59 16.59L21 21" />
                  </svg>
                ) : (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                )}
              </button>
            </div>
            {isRegister && (
              <div className="mt-2 text-xs">
                <p className="font-medium mb-2 text-gray-700 dark:text-gray-300">Password Requirements:</p>
                <ul className="space-y-1">
                  <li className={`flex items-center ${passwordRequirements.length ? 'text-green-600 dark:text-green-400' : 'text-gray-600 dark:text-gray-400'}`}>
                    <svg className={`w-4 h-4 mr-2 ${passwordRequirements.length ? 'text-green-600 dark:text-green-400' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      {passwordRequirements.length ? (
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      ) : (
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      )}
                    </svg>
                    At least 12 characters
                  </li>
                  <li className={`flex items-center ${passwordRequirements.uppercase ? 'text-green-600 dark:text-green-400' : 'text-gray-600 dark:text-gray-400'}`}>
                    <svg className={`w-4 h-4 mr-2 ${passwordRequirements.uppercase ? 'text-green-600 dark:text-green-400' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      {passwordRequirements.uppercase ? (
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      ) : (
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      )}
                    </svg>
                    One uppercase letter (A-Z)
                  </li>
                  <li className={`flex items-center ${passwordRequirements.lowercase ? 'text-green-600 dark:text-green-400' : 'text-gray-600 dark:text-gray-400'}`}>
                    <svg className={`w-4 h-4 mr-2 ${passwordRequirements.lowercase ? 'text-green-600 dark:text-green-400' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      {passwordRequirements.lowercase ? (
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      ) : (
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      )}
                    </svg>
                    One lowercase letter (a-z)
                  </li>
                  <li className={`flex items-center ${passwordRequirements.number ? 'text-green-600 dark:text-green-400' : 'text-gray-600 dark:text-gray-400'}`}>
                    <svg className={`w-4 h-4 mr-2 ${passwordRequirements.number ? 'text-green-600 dark:text-green-400' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      {passwordRequirements.number ? (
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      ) : (
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      )}
                    </svg>
                    One number (0-9)
                  </li>
                  <li className={`flex items-center ${passwordRequirements.special ? 'text-green-600 dark:text-green-400' : 'text-gray-600 dark:text-gray-400'}`}>
                    <svg className={`w-4 h-4 mr-2 ${passwordRequirements.special ? 'text-green-600 dark:text-green-400' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
            <div>
              <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700 mb-1">
                Confirm Password
              </label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  id="confirmPassword"
                  name="confirmPassword"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  required
                  className="w-full px-4 py-2 pr-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                  aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                >
                  {showConfirmPassword ? (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.906 5.236m-3.59-3.59L3 3m16.59 16.59L21 21" />
                    </svg>
                  ) : (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  )}
                </button>
              </div>
              {formData.confirmPassword && (
                <div className="mt-2 flex items-center text-xs">
                  {formData.password === formData.confirmPassword ? (
                    <div className="flex items-center text-green-600 dark:text-green-400">
                      <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                      Passwords match
                    </div>
                  ) : (
                    <div className="flex items-center text-red-600 dark:text-red-400">
                      <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                      Passwords do not match
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || (isRegister && (passwordErrors.length > 0 || formData.password !== formData.confirmPassword))}
            className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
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
              setPasswordRequirements({
                length: false,
                uppercase: false,
                lowercase: false,
                number: false,
                special: false
              });
              setShowPassword(false);
              setShowConfirmPassword(false);
              setFormData({
                username: '',
                email: '',
                password: '',
                confirmPassword: ''
              });
            }}
            className="text-blue-600 hover:text-blue-800 text-sm"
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
              className="text-blue-600 hover:text-blue-800 text-sm"
            >
              Forgot your password?
            </button>
          </div>
        )}

        <Footer />
      </div>
    </div>
  );
}

export default Login;

