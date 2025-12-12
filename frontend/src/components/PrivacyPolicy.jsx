import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import lynxLogoWhite from '../lynx-white.svg';
import AuthModal from './AuthModal';

function PrivacyPolicy() {
  const navigate = useNavigate();
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showSignupModal, setShowSignupModal] = useState(false);

  useEffect(() => {
    const checkLoginStatus = () => {
      const accessToken = localStorage.getItem('accessToken');
      const user = localStorage.getItem('user');
      setIsLoggedIn(!!(accessToken && user));
    };
    
    checkLoginStatus();
    const interval = setInterval(checkLoginStatus, 1000);
    return () => clearInterval(interval);
  }, []);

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
    setShowLoginModal(true);
  };

  const openSignupModal = () => {
    setShowSignupModal(true);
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
                <button
                  onClick={handleLogout}
                  className="px-4 py-2 text-sm font-medium text-gray-300 hover:text-white transition-colors"
                >
                  Log Out
                </button>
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

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="bg-gray-800/50 rounded-xl border border-gray-700 p-6 md:p-8 lg:p-12">
          <div className="flex justify-center mb-8">
            <img src={lynxLogoWhite} alt="Lynx" className="h-16 w-auto" />
          </div>
          <h1 className="text-4xl font-bold text-white mb-2 text-center">
            Privacy Policy
          </h1>
          <p className="text-sm text-gray-400 mb-8 text-center">
            Last Updated: {new Date().toLocaleDateString()}
          </p>
          
          <div className="prose prose-lg dark:prose-invert max-w-none text-gray-300">
            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-white mb-4">
                1. Information We Collect
              </h2>
              <p className="mb-4 text-gray-300">
                Lynx collects the following types of information:
              </p>
              <ul className="list-disc pl-6 mb-4 space-y-2 text-gray-300">
                <li><strong className="text-white">Account Information:</strong> Username, email address, first name, last name (optional), password (hashed), and optional Multi-Factor Authentication (MFA) settings</li>
                <li><strong className="text-white">User Preferences:</strong> Dark mode preference, background image, background opacity, zip code for weather</li>
                <li><strong className="text-white">Content Data:</strong> Bookmarks, notes, categories, and associated metadata</li>
                <li><strong className="text-white">Usage Data:</strong> Last login timestamps, account creation dates</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-white mb-4">
                2. Data Storage and Security
              </h2>
              <h3 className="text-xl font-semibold text-white mb-3 mt-4">
                2.1 Database Storage
              </h3>
              <p className="mb-4 text-gray-300">
                All data is stored locally on our server using SQLite database. The database file is stored securely and is not accessible to external parties.
              </p>
              
              <h3 className="text-xl font-semibold text-white mb-3 mt-4">
                2.2 Encryption at Rest
              </h3>
              <p className="mb-4 text-gray-300">
                <strong className="text-white">Note Content:</strong> All note content is encrypted at rest using AES-256-GCM encryption. Each user has their own master cipher key that is:
              </p>
              <ul className="list-disc pl-6 mb-4 space-y-2 text-gray-300">
                <li>Encrypted using system-level encryption before storage</li>
                <li>Required to decrypt any note content</li>
                <li>Never transmitted or stored in plain text</li>
                <li>Managed entirely by the user (users set and update their own cipher keys)</li>
              </ul>
              <p className="mb-4 text-gray-300">
                <strong className="text-white">Password Security:</strong> User passwords are hashed using bcrypt with secure rounds before storage. Passwords are never stored in plain text and cannot be recovered by administrators.
              </p>
              <p className="mb-4 text-gray-300">
                <strong className="text-white">Sensitive Configuration:</strong> System-level sensitive data (such as SendGrid API keys) are encrypted before storage in the database.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-white mb-4">
                3. Authentication and Sessions
              </h2>
              <h3 className="text-xl font-semibold text-white mb-3 mt-4">
                3.1 JWT Tokens
              </h3>
              <p className="mb-4 text-gray-300">
                Lynx uses JSON Web Tokens (JWT) for authentication:
              </p>
              <ul className="list-disc pl-6 mb-4 space-y-2 text-gray-300">
                <li><strong className="text-white">Access Tokens:</strong> Short-lived tokens used for API authentication</li>
                <li><strong className="text-white">Refresh Tokens:</strong> Longer-lived tokens used to obtain new access tokens</li>
                <li>Tokens are stored in browser localStorage (not cookies)</li>
                <li>Tokens contain user ID and expiration information</li>
                <li>Tokens are automatically refreshed before expiration</li>
              </ul>
              
              <h3 className="text-xl font-semibold text-white mb-3 mt-4">
                3.2 Local Storage
              </h3>
              <p className="mb-4 text-gray-300">
                The application uses browser localStorage to store:
              </p>
              <ul className="list-disc pl-6 mb-4 space-y-2 text-gray-300">
                <li>Access and refresh tokens for session management</li>
                <li>User profile information (excluding sensitive data like background images)</li>
                <li>Dark mode preference for immediate UI rendering</li>
              </ul>
              <p className="mb-4 text-gray-300">
                <strong className="text-white">Note:</strong> We do not use HTTP cookies for session management. All session data is stored in localStorage, which is managed by your browser.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-white mb-4">
                4. Data Sharing and Disclosure
              </h2>
              <p className="mb-4 text-gray-300">
                <strong className="text-white">Note Sharing:</strong> When you share a note via email:
              </p>
              <ul className="list-disc pl-6 mb-4 space-y-2 text-gray-300">
                <li>A unique, secure share token is generated</li>
                <li>The recipient receives an email with a link to view the note</li>
                <li>Shared notes can have expiration limits (by visits or time)</li>
                <li>You can delete shared note links at any time</li>
                <li>Shared notes are decrypted only when accessed via the share link</li>
              </ul>
              <p className="mb-4 text-gray-300">
                <strong className="text-white">Third-Party Services:</strong> We use SendGrid for email delivery. Email addresses and note titles are transmitted to SendGrid only for the purpose of sending shared note notifications. SendGrid's privacy policy applies to their handling of this data.
              </p>
              <p className="mb-4 text-gray-300">
                <strong className="text-white">Weather Data:</strong> Weather information is fetched from Open-Meteo API using your zip code. Your zip code is sent to Open-Meteo for weather data retrieval.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-white mb-4">
                5. Your Rights and Control
              </h2>
              <ul className="list-disc pl-6 mb-4 space-y-2 text-gray-300">
                <li><strong className="text-white">Access:</strong> You can access all your data through the application interface</li>
                <li><strong className="text-white">Modification:</strong> You can update your profile information, bookmarks, and notes at any time</li>
                <li><strong className="text-white">Deletion:</strong> You can delete your account, bookmarks, notes, and categories at any time</li>
                <li><strong className="text-white">Encryption:</strong> You control your note encryption key and can change it at any time</li>
                <li><strong className="text-white">MFA Management:</strong> You can enable, disable, or regenerate backup codes for Multi-Factor Authentication at any time</li>
                <li><strong className="text-white">Password Management:</strong> You can change your password at any time, with password strength requirements and history checks</li>
                <li><strong className="text-white">Data Export:</strong> You can view and export your data through the application interface</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-white mb-4">
                6. Data Retention
              </h2>
              <ul className="list-disc pl-6 mb-4 space-y-2 text-gray-300">
                <li>Account data is retained until you delete your account</li>
                <li>Deleted accounts and associated data are permanently removed from the database</li>
                <li>Shared note links expire based on the limits you set, or can be manually deleted</li>
                <li>Log files are automatically rotated and compressed, with old logs deleted after retention period</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-white mb-4">
                7. Security Measures
              </h2>
              <p className="mb-4 text-gray-300">
                Lynx implements comprehensive security measures to protect your data and account:
              </p>
              
              <h3 className="text-xl font-semibold text-white mb-3 mt-4">
                7.1 Encryption and Data Protection
              </h3>
              <ul className="list-disc pl-6 mb-4 space-y-2 text-gray-300">
                <li><strong className="text-white">HTTPS Encryption:</strong> All data transmission uses HTTPS/TLS encryption</li>
                <li><strong className="text-white">Note Encryption:</strong> Note content is encrypted at rest with AES-256-GCM encryption</li>
                <li><strong className="text-white">Password Hashing:</strong> Passwords are hashed using bcrypt with 12 rounds (industry-standard secure hashing)</li>
                <li><strong className="text-white">Password History:</strong> The system prevents reuse of your last 5 passwords to enhance security</li>
                <li><strong className="text-white">Sensitive Data Encryption:</strong> System-level sensitive data (API keys, MFA secrets) are encrypted before storage</li>
              </ul>
              
              <h3 className="text-xl font-semibold text-white mb-3 mt-4">
                7.2 Multi-Factor Authentication (MFA)
              </h3>
              <p className="mb-4 text-gray-300">
                Lynx supports optional Multi-Factor Authentication for enhanced account security:
              </p>
              <ul className="list-disc pl-6 mb-4 space-y-2 text-gray-300">
                <li><strong className="text-white">TOTP Support:</strong> Compatible with authenticator apps (Google Authenticator, Authy, Microsoft Authenticator, etc.)</li>
                <li><strong className="text-white">Backup Codes:</strong> One-time backup codes are provided for account recovery</li>
                <li><strong className="text-white">Secure Storage:</strong> MFA secrets are encrypted before storage in the database</li>
                <li><strong className="text-white">Optional Feature:</strong> MFA can be enabled or disabled at any time in your account settings</li>
              </ul>
              
              <h3 className="text-xl font-semibold text-white mb-3 mt-4">
                7.3 Authentication and Session Security
              </h3>
              <ul className="list-disc pl-6 mb-4 space-y-2 text-gray-300">
                <li><strong className="text-white">JWT Tokens:</strong> Secure JSON Web Tokens are signed and validated on every request</li>
                <li><strong className="text-white">Token Refresh:</strong> Access tokens are automatically refreshed before expiration</li>
                <li><strong className="text-white">CSRF Protection:</strong> Cross-Site Request Forgery (CSRF) protection is implemented for all state-changing requests</li>
                <li><strong className="text-white">Rate Limiting:</strong> Login attempts and API requests are rate-limited to prevent brute-force attacks</li>
              </ul>
              
              <h3 className="text-xl font-semibold text-white mb-3 mt-4">
                7.4 Input Validation and XSS Prevention
              </h3>
              <ul className="list-disc pl-6 mb-4 space-y-2 text-gray-300">
                <li><strong className="text-white">Input Validation:</strong> All user inputs are validated and sanitized before processing</li>
                <li><strong className="text-white">XSS Protection:</strong> Cross-Site Scripting (XSS) attacks are prevented through HTML sanitization</li>
                <li><strong className="text-white">File Upload Security:</strong> File uploads are validated for type, size, and dimensions to prevent malicious uploads</li>
                <li><strong className="text-white">SQL Injection Protection:</strong> All database queries use parameterized statements to prevent SQL injection</li>
              </ul>
              
              <h3 className="text-xl font-semibold text-white mb-3 mt-4">
                7.5 Security Headers
              </h3>
              <p className="mb-4 text-gray-300">
                Lynx implements comprehensive security headers to protect against common web vulnerabilities:
              </p>
              <ul className="list-disc pl-6 mb-4 space-y-2 text-gray-300">
                <li><strong className="text-white">Content Security Policy (CSP):</strong> Restricts resource loading to prevent XSS attacks</li>
                <li><strong className="text-white">Strict Transport Security (HSTS):</strong> Forces HTTPS connections</li>
                <li><strong className="text-white">X-Frame-Options:</strong> Prevents clickjacking attacks</li>
                <li><strong className="text-white">X-Content-Type-Options:</strong> Prevents MIME type sniffing</li>
                <li><strong className="text-white">Referrer Policy:</strong> Controls referrer information sharing</li>
              </ul>
              
              <h3 className="text-xl font-semibold text-white mb-3 mt-4">
                7.6 Password Security Requirements
              </h3>
              <p className="mb-4 text-gray-300">
                To ensure strong passwords, Lynx enforces the following requirements:
              </p>
              <ul className="list-disc pl-6 mb-4 space-y-2 text-gray-300">
                <li>Minimum 12 characters in length</li>
                <li>At least one uppercase letter (A-Z)</li>
                <li>At least one lowercase letter (a-z)</li>
                <li>At least one number (0-9)</li>
                <li>At least one special character (!@#$%^&*...)</li>
                <li>Cannot reuse any of your last 5 passwords</li>
                <li>Real-time password strength meter provides visual feedback during password creation</li>
              </ul>
              
              <h3 className="text-xl font-semibold text-white mb-3 mt-4">
                7.7 Logging and Monitoring
              </h3>
              <ul className="list-disc pl-6 mb-4 space-y-2 text-gray-300">
                <li><strong className="text-white">Secure Logging:</strong> All logs are sanitized to remove sensitive information (passwords, tokens, API keys)</li>
                <li><strong className="text-white">Error Monitoring:</strong> System errors are logged securely without exposing sensitive user data</li>
                <li><strong className="text-white">Access Logging:</strong> Login attempts and authentication events are logged for security monitoring</li>
              </ul>
              
              <h3 className="text-xl font-semibold text-white mb-3 mt-4">
                7.8 Regular Security Updates
              </h3>
              <p className="mb-4 text-gray-300">
                We regularly update our security measures and monitor for new threats. Security patches and updates are applied promptly to maintain the highest level of protection for your data.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-white mb-4">
                8. Contact Information
              </h2>
              <p className="mb-4 text-gray-300">
                If you have questions about this Privacy Policy or how your data is handled, please contact the administrator of this Lynx instance.
              </p>
            </section>

            <div className="mt-8 pt-6 border-t border-gray-700">
              <Link 
                to="/" 
                className="text-blue-400 hover:text-blue-300 transition-colors inline-flex items-center"
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
                Back to Home
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-gray-900 border-t border-gray-800 py-12 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-3 gap-8">
            <div>
              <div className="flex items-center mb-4">
                <Link to="/">
                  <img src={lynxLogoWhite} alt="Lynx" className="h-8 w-auto" />
                </Link>
              </div>
              <p className="text-gray-400 text-sm">
                Your secure digital workspace for bookmarks, notes, and productivity.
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

      {/* Auth Modals */}
      <AuthModal
        isOpen={showLoginModal}
        onClose={() => setShowLoginModal(false)}
        mode="login"
        onLogin={handleLogin}
      />
      <AuthModal
        isOpen={showSignupModal}
        onClose={() => setShowSignupModal(false)}
        mode="signup"
        onLogin={handleLogin}
      />
    </div>
  );
}

export default PrivacyPolicy;
