import React from 'react';
import { Link } from 'react-router-dom';
import lynxLogo from '../lynx.svg';
import lynxLogoWhite from '../lynx-white.svg';

function PrivacyPolicy() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 md:p-8">
          <div className="flex justify-center mb-6">
            <img src={lynxLogo} alt="Lynx" className="h-16 w-auto dark:hidden" />
            <img src={lynxLogoWhite} alt="Lynx" className="h-16 w-auto hidden dark:block" />
          </div>
          <h1 className="text-3xl font-bold text-gray-800 dark:text-gray-100 mb-6 text-center">
            Privacy Policy
          </h1>
          
          <div className="prose prose-lg dark:prose-invert max-w-none text-gray-700 dark:text-gray-300">
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
              Last Updated: {new Date().toLocaleDateString()}
            </p>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-800 dark:text-gray-100 mb-4">
                1. Information We Collect
              </h2>
              <p className="mb-4">
                Lynx collects the following types of information:
              </p>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li><strong>Account Information:</strong> Username, email address, first name, last name (optional), and password (hashed)</li>
                <li><strong>User Preferences:</strong> Dark mode preference, background image, background opacity, zip code for weather</li>
                <li><strong>Content Data:</strong> Bookmarks, notes, categories, and associated metadata</li>
                <li><strong>Usage Data:</strong> Last login timestamps, account creation dates</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-800 dark:text-gray-100 mb-4">
                2. Data Storage and Security
              </h2>
              <h3 className="text-xl font-semibold text-gray-800 dark:text-gray-100 mb-3 mt-4">
                2.1 Database Storage
              </h3>
              <p className="mb-4">
                All data is stored locally on our server using SQLite database. The database file is stored securely and is not accessible to external parties.
              </p>
              
              <h3 className="text-xl font-semibold text-gray-800 dark:text-gray-100 mb-3 mt-4">
                2.2 Encryption at Rest
              </h3>
              <p className="mb-4">
                <strong>Note Content:</strong> All note content is encrypted at rest using AES-256-GCM encryption. Each user has their own master cipher key that is:
              </p>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li>Encrypted using system-level encryption before storage</li>
                <li>Required to decrypt any note content</li>
                <li>Never transmitted or stored in plain text</li>
                <li>Managed entirely by the user (users set and update their own cipher keys)</li>
              </ul>
              <p className="mb-4">
                <strong>Password Security:</strong> User passwords are hashed using bcrypt with secure rounds before storage. Passwords are never stored in plain text and cannot be recovered by administrators.
              </p>
              <p className="mb-4">
                <strong>Sensitive Configuration:</strong> System-level sensitive data (such as SendGrid API keys) are encrypted before storage in the database.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-800 dark:text-gray-100 mb-4">
                3. Authentication and Sessions
              </h2>
              <h3 className="text-xl font-semibold text-gray-800 dark:text-gray-100 mb-3 mt-4">
                3.1 JWT Tokens
              </h3>
              <p className="mb-4">
                Lynx uses JSON Web Tokens (JWT) for authentication:
              </p>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li><strong>Access Tokens:</strong> Short-lived tokens used for API authentication</li>
                <li><strong>Refresh Tokens:</strong> Longer-lived tokens used to obtain new access tokens</li>
                <li>Tokens are stored in browser localStorage (not cookies)</li>
                <li>Tokens contain user ID and expiration information</li>
                <li>Tokens are automatically refreshed before expiration</li>
              </ul>
              
              <h3 className="text-xl font-semibold text-gray-800 dark:text-gray-100 mb-3 mt-4">
                3.2 Local Storage
              </h3>
              <p className="mb-4">
                The application uses browser localStorage to store:
              </p>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li>Access and refresh tokens for session management</li>
                <li>User profile information (excluding sensitive data like background images)</li>
                <li>Dark mode preference for immediate UI rendering</li>
              </ul>
              <p className="mb-4">
                <strong>Note:</strong> We do not use HTTP cookies for session management. All session data is stored in localStorage, which is managed by your browser.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-800 dark:text-gray-100 mb-4">
                4. Data Sharing and Disclosure
              </h2>
              <p className="mb-4">
                <strong>Note Sharing:</strong> When you share a note via email:
              </p>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li>A unique, secure share token is generated</li>
                <li>The recipient receives an email with a link to view the note</li>
                <li>Shared notes can have expiration limits (by visits or time)</li>
                <li>You can delete shared note links at any time</li>
                <li>Shared notes are decrypted only when accessed via the share link</li>
              </ul>
              <p className="mb-4">
                <strong>Third-Party Services:</strong> We use SendGrid for email delivery. Email addresses and note titles are transmitted to SendGrid only for the purpose of sending shared note notifications. SendGrid's privacy policy applies to their handling of this data.
              </p>
              <p className="mb-4">
                <strong>Weather Data:</strong> Weather information is fetched from Open-Meteo API using your zip code. Your zip code is sent to Open-Meteo for weather data retrieval.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-800 dark:text-gray-100 mb-4">
                5. Your Rights and Control
              </h2>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li><strong>Access:</strong> You can access all your data through the application interface</li>
                <li><strong>Modification:</strong> You can update your profile information, bookmarks, and notes at any time</li>
                <li><strong>Deletion:</strong> You can delete your account, bookmarks, notes, and categories at any time</li>
                <li><strong>Encryption:</strong> You control your note encryption key and can change it at any time</li>
                <li><strong>Data Export:</strong> You can view and export your data through the application interface</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-800 dark:text-gray-100 mb-4">
                6. Data Retention
              </h2>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li>Account data is retained until you delete your account</li>
                <li>Deleted accounts and associated data are permanently removed from the database</li>
                <li>Shared note links expire based on the limits you set, or can be manually deleted</li>
                <li>Log files are automatically rotated and compressed, with old logs deleted after retention period</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-800 dark:text-gray-100 mb-4">
                7. Security Measures
              </h2>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li>All data transmission uses HTTPS encryption</li>
                <li>Note content is encrypted at rest with AES-256-GCM</li>
                <li>Passwords are hashed with bcrypt</li>
                <li>JWT tokens are signed and validated on every request</li>
                <li>SQL injection protection through parameterized queries</li>
                <li>Regular security updates and monitoring</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-800 dark:text-gray-100 mb-4">
                8. Contact Information
              </h2>
              <p className="mb-4">
                If you have questions about this Privacy Policy or how your data is handled, please contact the administrator of this Lynx instance.
              </p>
            </section>

            <div className="mt-8 pt-6 border-t border-gray-200 dark:border-gray-700">
              <Link 
                to="/login" 
                className="text-blue-600 dark:text-blue-400 hover:underline"
              >
                ← Back to Login
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default PrivacyPolicy;


