import React, { useState, useEffect } from 'react';
import { adminAPI } from '../services/api';
import LoadingOverlay from './LoadingOverlay';

function SendGridSettings({ currentAdminEmail }) {
  const [sendGridApiKey, setSendGridApiKey] = useState('');
  const [sendGridSenderEmail, setSendGridSenderEmail] = useState('');
  const [sendGridApiKeyMasked, setSendGridApiKeyMasked] = useState('');
  const [testEmail, setTestEmail] = useState('');
  const [testingEmail, setTestingEmail] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  
  // Admin email state
  const [adminEmail, setAdminEmail] = useState('');
  const [adminEmailLoading, setAdminEmailLoading] = useState(false);
  const [adminEmailSaving, setAdminEmailSaving] = useState(false);
  const [adminEmailError, setAdminEmailError] = useState('');
  const [adminEmailSuccess, setAdminEmailSuccess] = useState('');

  const loadSendGridConfig = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await adminAPI.getSendGridConfig();
      const config = response.data;
      if (config) {
        if (config.senderEmail) {
          setSendGridSenderEmail(config.senderEmail);
        }
        if (config.apiKeyMasked) {
          setSendGridApiKeyMasked(config.apiKeyMasked);
        }
      }
    } catch (error) {
      console.error('Error loading SendGrid config:', error);
      setError('Failed to load SendGrid configuration');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSendGridConfig();
    loadAdminEmail();
  }, []);
  
  const loadAdminEmail = async () => {
    setAdminEmailLoading(true);
    setAdminEmailError('');
    try {
      const response = await adminAPI.getAdminEmail();
      if (response.data && response.data.adminEmail) {
        setAdminEmail(response.data.adminEmail);
      } else if (currentAdminEmail) {
        // If no admin email is configured, pre-populate with current admin user's email
        setAdminEmail(currentAdminEmail);
      }
    } catch (error) {
      console.error('Error loading admin email:', error);
      setAdminEmailError('Failed to load admin email configuration');
      // On error, still try to pre-populate with current admin email
      if (currentAdminEmail) {
        setAdminEmail(currentAdminEmail);
      }
    } finally {
      setAdminEmailLoading(false);
    }
  };
  
  const handleAdminEmailSubmit = async (e) => {
    e.preventDefault();
    setAdminEmailError('');
    setAdminEmailSuccess('');
    setAdminEmailSaving(true);

    try {
      const response = await adminAPI.setAdminEmail(adminEmail.trim());
      setAdminEmailSuccess('Admin email configured successfully! You will receive notifications at this address.');
      await loadAdminEmail();
    } catch (err) {
      const errorMessage = err.response?.data?.message || 'An error occurred';
      const errorDetails = err.response?.data?.errors;
      if (errorDetails && Array.isArray(errorDetails)) {
        const detailsText = errorDetails.map(e => typeof e === 'string' ? e : e.msg || e.message || JSON.stringify(e)).join(', ');
        setAdminEmailError(detailsText || errorMessage);
      } else {
        setAdminEmailError(errorMessage);
      }
    } finally {
      setAdminEmailSaving(false);
    }
  };

  const handleSendGridSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);

    try {
      const apiKey = sendGridApiKey.trim() || undefined;
      const response = await adminAPI.configureSendGrid(apiKey, sendGridSenderEmail);
      setSuccess('SendGrid configured successfully! Make sure your sender email is verified in SendGrid dashboard. Password reset emails are now enabled.');
      
      setSendGridApiKey('');
      
      if (response.data && response.data.config) {
        const config = response.data.config;
        if (config.senderEmail) {
          setSendGridSenderEmail(config.senderEmail);
        }
        if (config.apiKeyMasked) {
          setSendGridApiKeyMasked(config.apiKeyMasked);
        }
      } else {
        await loadSendGridConfig();
      }
    } catch (err) {
      const errorMessage = err.response?.data?.message || 'An error occurred';
      const errorDetails = err.response?.data?.errors;
      if (errorDetails && Array.isArray(errorDetails)) {
        const detailsText = errorDetails.map(e => typeof e === 'string' ? e : e.msg || e.message || JSON.stringify(e)).join(', ');
        setError(detailsText || errorMessage);
      } else {
        setError(errorMessage);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleTestEmail = async () => {
    if (!testEmail.trim()) {
      setError('Please enter an email address to send the test email to');
      return;
    }

    setError('');
    setSuccess('');
    setTestingEmail(true);

    try {
      await adminAPI.testSendGrid(testEmail.trim());
      setSuccess(`Test email sent successfully! Please check your inbox at ${testEmail.trim()}`);
    } catch (err) {
      const errorMessage = err.response?.data?.message || 'An error occurred while sending test email';
      setError(errorMessage);
    } finally {
      setTestingEmail(false);
    }
  };

  if (loading) {
    return <LoadingOverlay message="Loading SendGrid configuration..." />;
  }

  return (
    <div className="p-6 bg-white dark:bg-gray-800 rounded-lg shadow-md">
      {saving && <LoadingOverlay message="Saving changes..." />}
      <h2 className="text-2xl font-bold text-gray-800 dark:text-gray-100 mb-6">SendGrid Email Settings</h2>
      <p className="text-sm text-gray-600 dark:text-gray-400 mb-6">
        Configure SendGrid for system-wide email functionality. These settings will be used for all password reset emails and other system notifications.
      </p>

      {error && (
        <div className="mb-4 p-3 bg-red-100 dark:bg-red-900/30 border border-red-400 dark:border-red-600 text-red-700 dark:text-red-300 rounded" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div className="mb-4 p-3 bg-green-100 dark:bg-green-900/30 border border-green-400 dark:border-green-600 text-green-700 dark:text-green-300 rounded" role="alert">
          {success}
        </div>
      )}

      <form onSubmit={handleSendGridSubmit} className="space-y-4">
        <div>
          <label htmlFor="sendGridApiKey" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            SendGrid API Key <span className="text-red-500">*</span>
            {sendGridApiKeyMasked && (
              <span className="ml-2 text-xs font-normal text-green-600 dark:text-green-400">
                (Configured: {sendGridApiKeyMasked})
              </span>
            )}
          </label>
          {sendGridApiKeyMasked && (
            <div className="mb-2 p-2 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded text-xs text-green-700 dark:text-green-300">
              API Key configured: {sendGridApiKeyMasked}
            </div>
          )}
          {!sendGridApiKeyMasked && (
            <div className="mb-2 p-2 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded text-xs text-yellow-700 dark:text-yellow-300">
              No API key configured. Please enter your SendGrid API key below.
            </div>
          )}
          <input
            type="password"
            id="sendGridApiKey"
            name="sendGridApiKey"
            value={sendGridApiKey}
            onChange={(e) => {
              setSendGridApiKey(e.target.value);
              setError('');
              setSuccess('');
            }}
            placeholder={sendGridApiKeyMasked ? "Enter new API key to update (or leave blank to keep current)" : "Enter your SendGrid API key (starts with SG.)"}
            required={!sendGridApiKeyMasked}
            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 font-mono text-sm"
          />
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            {sendGridApiKeyMasked 
              ? 'API key is configured. Enter a new key only if you want to update it. The last 6 characters are shown above for verification.'
              : 'Your API key starts with "SG." and will be encrypted before storage.'}
          </p>
        </div>

        <div>
          <label htmlFor="sendGridSenderEmail" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Verified Sender Email Address <span className="text-red-500">*</span>
          </label>
          {sendGridSenderEmail && (
            <div className="mb-2 p-2 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded text-xs text-green-700 dark:text-green-300">
              Current sender email: {sendGridSenderEmail}
            </div>
          )}
          {!sendGridSenderEmail && (
            <div className="mb-2 p-2 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded text-xs text-yellow-700 dark:text-yellow-300">
              No sender email configured. Please enter your verified sender email address below.
            </div>
          )}
          <input
            type="email"
            id="sendGridSenderEmail"
            name="sendGridSenderEmail"
            value={sendGridSenderEmail}
            onChange={(e) => {
              setSendGridSenderEmail(e.target.value);
              setError('');
              setSuccess('');
            }}
            placeholder={sendGridSenderEmail ? "" : "Enter your verified sender email address"}
            required
            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
          />
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            This email must be verified in SendGrid dashboard. It will be used as the "From" address for all system emails including password reset emails.
          </p>
        </div>

        <div className="flex space-x-2 pt-4">
          <button
            type="submit"
            disabled={saving || (!sendGridApiKey.trim() && !sendGridApiKeyMasked) || !sendGridSenderEmail.trim()}
            className="flex-1 px-4 py-2 bg-blue-600 dark:bg-blue-700 text-white rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {saving ? 'Saving...' : sendGridApiKeyMasked ? 'Update Configuration' : 'Save Configuration'}
          </button>
        </div>
      </form>

      <div className="pt-6 mt-6 border-t border-gray-200 dark:border-gray-700">
        <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-4">Test Email Configuration</h3>
        <div className="space-y-4">
          <div>
            <label htmlFor="testEmail" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Test Email Address
            </label>
            <input
              type="email"
              id="testEmail"
              name="testEmail"
              value={testEmail}
              onChange={(e) => {
                setTestEmail(e.target.value);
                setError('');
                setSuccess('');
              }}
              placeholder="Enter email address to send test email to"
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
            />
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              Enter an email address to send a test email and verify your SendGrid configuration.
            </p>
          </div>
          <button
            type="button"
            onClick={handleTestEmail}
            disabled={testingEmail || !testEmail.trim()}
            className="w-full px-4 py-2 bg-green-600 dark:bg-green-700 text-white rounded-lg hover:bg-green-700 dark:hover:bg-green-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center"
          >
            {testingEmail ? (
              <>
                <div className="inline-block animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2"></div>
                Sending Test Email...
              </>
            ) : (
              <>
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
                Send Test Email
              </>
            )}
          </button>
        </div>
      </div>

      {/* Admin Email Configuration Section */}
      <div className="pt-6 mt-6 border-t border-gray-200 dark:border-gray-700">
        <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-4">Admin Notification Email</h3>
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-6">
          Configure the email address where admin notifications will be sent. This includes notifications for new user registrations and unsuspend requests.
        </p>

        {adminEmailError && (
          <div className="mb-4 p-3 bg-red-100 dark:bg-red-900/30 border border-red-400 dark:border-red-600 text-red-700 dark:text-red-300 rounded" role="alert">
            {adminEmailError}
          </div>
        )}

        {adminEmailSuccess && (
          <div className="mb-4 p-3 bg-green-100 dark:bg-green-900/30 border border-green-400 dark:border-green-600 text-green-700 dark:text-green-300 rounded" role="alert">
            {adminEmailSuccess}
          </div>
        )}

        {adminEmailLoading ? (
          <div className="text-center py-4">
            <div className="inline-block animate-spin rounded-full h-6 w-6 border-2 border-gray-300 border-t-blue-600"></div>
            <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">Loading admin email configuration...</p>
          </div>
        ) : (
          <form onSubmit={handleAdminEmailSubmit} className="space-y-4">
            <div>
              <label htmlFor="adminEmail" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Admin Notification Email Address <span className="text-red-500">*</span>
              </label>
              {adminEmail && (
                <div className="mb-2 p-2 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded text-xs text-green-700 dark:text-green-300">
                  Current admin email: {adminEmail}
                </div>
              )}
              {!adminEmail && (
                <div className="mb-2 p-2 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded text-xs text-yellow-700 dark:text-yellow-300">
                  No admin email configured. Admin notifications will not be sent until this is configured.
                </div>
              )}
              <input
                type="email"
                id="adminEmail"
                name="adminEmail"
                value={adminEmail}
                onChange={(e) => {
                  setAdminEmail(e.target.value);
                  setAdminEmailError('');
                  setAdminEmailSuccess('');
                }}
                placeholder="admin@yourdomain.com"
                required
                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
              />
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                This email will receive notifications for new user registrations and unsuspend requests.
              </p>
            </div>

            <div className="flex space-x-2 pt-4">
              <button
                type="submit"
                disabled={adminEmailSaving || !adminEmail.trim()}
                className="flex-1 px-4 py-2 bg-blue-600 dark:bg-blue-700 text-white rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {adminEmailSaving ? 'Saving...' : 'Save Admin Email'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default SendGridSettings;

