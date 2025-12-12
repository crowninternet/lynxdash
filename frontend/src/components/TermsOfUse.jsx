import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import lynxLogoWhite from '../lynx-white.svg';
import AuthModal from './AuthModal';

function TermsOfUse() {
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
            Terms of Use
          </h1>
          <p className="text-sm text-gray-400 mb-8 text-center">
            Last Updated: {new Date().toLocaleDateString()}
          </p>
          
          <div className="prose prose-lg dark:prose-invert max-w-none text-gray-300">
            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-white mb-4">
                1. Acceptance of Terms
              </h2>
              <p className="mb-4 text-gray-300">
                By accessing and using Lynx, you accept and agree to be bound by these Terms of Use. If you do not agree to these terms, please do not use the service.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-white mb-4">
                2. Account Registration and Security
              </h2>
              <ul className="list-disc pl-6 mb-4 space-y-2 text-gray-300">
                <li>You must provide accurate and complete information when creating an account</li>
                <li>You are responsible for maintaining the confidentiality of your account credentials</li>
                <li>You are responsible for all activities that occur under your account</li>
                <li>You must notify administrators immediately of any unauthorized use of your account</li>
                <li>Email verification is required to activate your account</li>
                <li>Accounts that are not verified within 10 minutes may be automatically deleted</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-white mb-4">
                3. User Responsibilities
              </h2>
              <h3 className="text-xl font-semibold text-white mb-3 mt-4">
                3.1 Acceptable Use
              </h3>
              <p className="mb-4 text-gray-300">You agree to use Lynx only for lawful purposes and in accordance with these Terms. You agree NOT to:</p>
              <ul className="list-disc pl-6 mb-4 space-y-2 text-gray-300">
                <li>Use the service to transmit any malicious code, viruses, or harmful content</li>
                <li>Attempt to gain unauthorized access to other users' accounts or data</li>
                <li>Interfere with or disrupt the service or servers</li>
                <li>Use automated systems to access the service without permission</li>
                <li>Share content that violates any laws or infringes on others' rights</li>
                <li>Impersonate any person or entity</li>
              </ul>

              <h3 className="text-xl font-semibold text-white mb-3 mt-4">
                3.2 Content Responsibility
              </h3>
              <p className="mb-4 text-gray-300">
                You are solely responsible for all content you create, upload, or share through Lynx. You retain ownership of your content but grant Lynx the necessary rights to store, encrypt, and display your content as part of the service.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-white mb-4">
                4. Note Sharing and Privacy
              </h2>
              <ul className="list-disc pl-6 mb-4 space-y-2 text-gray-300">
                <li>When you share a note via email, you are responsible for ensuring the recipient is authorized to receive the content</li>
                <li>Shared note links can be set to expire after a certain number of visits or time period</li>
                <li>You can revoke shared note access at any time by deleting the share link</li>
                <li>Shared notes are accessible to anyone with the share link - use caution when sharing sensitive information</li>
                <li>Lynx is not responsible for content shared outside the platform</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-white mb-4">
                5. Data Security and Encryption
              </h2>
              <ul className="list-disc pl-6 mb-4 space-y-2 text-gray-300">
                <li>Note content is encrypted at rest using AES-256-GCM encryption</li>
                <li>You are responsible for maintaining the security of your master cipher key</li>
                <li>If you lose your cipher key, encrypted note content cannot be recovered</li>
                <li>You can change your cipher key at any time, which will automatically re-encrypt all your notes</li>
                <li>Passwords are hashed and cannot be recovered if forgotten - use password reset functionality</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-white mb-4">
                6. Account Suspension and Termination
              </h2>
              <ul className="list-disc pl-6 mb-4 space-y-2 text-gray-300">
                <li>Administrators reserve the right to suspend or terminate accounts that violate these Terms</li>
                <li>Suspended users can request unsuspension through the provided process</li>
                <li>You may delete your account at any time through the user settings</li>
                <li>Upon account deletion, all associated data (bookmarks, notes, categories) will be permanently deleted</li>
                <li>Shared note links created by deleted accounts will become invalid</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-white mb-4">
                7. Service Availability
              </h2>
              <ul className="list-disc pl-6 mb-4 space-y-2 text-gray-300">
                <li>Lynx is provided "as is" without warranties of any kind</li>
                <li>We strive to maintain service availability but do not guarantee uninterrupted access</li>
                <li>Scheduled maintenance may temporarily interrupt service</li>
                <li>We reserve the right to modify or discontinue the service at any time</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-white mb-4">
                8. Limitation of Liability
              </h2>
              <p className="mb-4 text-gray-300">
                To the maximum extent permitted by law, Lynx and its administrators shall not be liable for any indirect, incidental, special, consequential, or punitive damages, including but not limited to loss of data, loss of profits, or business interruption, arising from your use of the service.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-white mb-4">
                9. Changes to Terms
              </h2>
              <p className="mb-4 text-gray-300">
                We reserve the right to modify these Terms of Use at any time. Material changes will be communicated through the application or via email. Continued use of the service after changes constitutes acceptance of the modified terms.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-white mb-4">
                10. Contact Information
              </h2>
              <p className="mb-4 text-gray-300">
                For questions about these Terms of Use, please contact the administrator of this Lynx instance.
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

export default TermsOfUse;
