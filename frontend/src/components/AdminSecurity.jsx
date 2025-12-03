import React, { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { userAPI } from '../services/api';
import LoadingOverlay from './LoadingOverlay';

function AdminSecurity() {
  const [mfaStatus, setMfaStatus] = useState({ enabled: false, hasSecret: false });
  const [mfaSetupData, setMfaSetupData] = useState(null);
  const [mfaVerificationCode, setMfaVerificationCode] = useState('');
  const [mfaBackupCodes, setMfaBackupCodes] = useState(null);
  const [showBackupCodes, setShowBackupCodes] = useState(false);
  const [mfaDisablePassword, setMfaDisablePassword] = useState('');
  const [mfaRegeneratePassword, setMfaRegeneratePassword] = useState('');
  const [loadingMFAStatus, setLoadingMFAStatus] = useState(false);
  const [backupCodesStatus, setBackupCodesStatus] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadMFAStatus();
  }, []);

  const loadMFAStatus = async () => {
    try {
      setLoadingMFAStatus(true);
      const response = await userAPI.getMFAStatus();
      setMfaStatus(response.data);
      
      // Load backup codes status if MFA is enabled
      if (response.data.enabled) {
        try {
          const backupResponse = await userAPI.getBackupCodesStatus();
          setBackupCodesStatus(backupResponse.data);
        } catch (err) {
          console.error('Error loading backup codes status:', err);
          setBackupCodesStatus(null);
        }
      }
    } catch (error) {
      console.error('Error loading MFA status:', error);
      setMfaStatus({ enabled: false, hasSecret: false });
    } finally {
      setLoadingMFAStatus(false);
    }
  };

  const handleMFASetup = async () => {
    try {
      setError('');
      setSuccess('');
      setSaving(true);
      const response = await userAPI.setupMFA();
      setMfaSetupData(response.data);
      setSuccess('Scan the QR code with your authenticator app');
    } catch (err) {
      console.error('Error setting up MFA:', err);
      const errorMessage = err.response?.data?.message || 'Error setting up MFA';
      setError(errorMessage);
    } finally {
      setSaving(false);
    }
  };

  const handleMFAEnable = async (e) => {
    e.preventDefault();
    if (!mfaVerificationCode || mfaVerificationCode.length !== 6) {
      setError('Please enter a 6-digit verification code');
      return;
    }

    try {
      setError('');
      setSuccess('');
      setSaving(true);
      const response = await userAPI.enableMFA(mfaVerificationCode);
      setMfaBackupCodes(response.data.backupCodes);
      setShowBackupCodes(true);
      setMfaSetupData(null);
      setMfaVerificationCode('');
      if (response.data.status) {
        setBackupCodesStatus(response.data.status);
      }
      await loadMFAStatus();
      setSuccess('MFA enabled successfully! Please save your backup codes.');
    } catch (err) {
      console.error('Error enabling MFA:', err);
      const errorMessage = err.response?.data?.message || 'Error enabling MFA';
      setError(errorMessage);
    } finally {
      setSaving(false);
    }
  };

  const handleMFADisable = async (e) => {
    e.preventDefault();
    if (!mfaDisablePassword) {
      setError('Password is required to disable MFA');
      return;
    }

    try {
      setError('');
      setSuccess('');
      setSaving(true);
      await userAPI.disableMFA(mfaDisablePassword);
      setMfaDisablePassword('');
      setMfaBackupCodes(null);
      setShowBackupCodes(false);
      await loadMFAStatus();
      setSuccess('MFA disabled successfully');
    } catch (err) {
      console.error('Error disabling MFA:', err);
      const errorMessage = err.response?.data?.message || 'Error disabling MFA';
      setError(errorMessage);
    } finally {
      setSaving(false);
    }
  };

  const handleRegenerateBackupCodes = async (e) => {
    e.preventDefault();
    if (!mfaRegeneratePassword) {
      setError('Password is required to regenerate backup codes');
      return;
    }

    try {
      setError('');
      setSuccess('');
      setSaving(true);
      const response = await userAPI.regenerateBackupCodes(mfaRegeneratePassword);
      setMfaBackupCodes(response.data.backupCodes);
      setShowBackupCodes(true);
      setMfaRegeneratePassword('');
      if (response.data.status) {
        setBackupCodesStatus(response.data.status);
      }
      setSuccess('Backup codes regenerated successfully! Please save them.');
    } catch (err) {
      console.error('Error regenerating backup codes:', err);
      const errorMessage = err.response?.data?.message || 'Error regenerating backup codes';
      setError(errorMessage);
    } finally {
      setSaving(false);
    }
  };

  const downloadBackupCodes = () => {
    if (!mfaBackupCodes) return;
    
    const codesText = mfaBackupCodes.join('\n');
    const blob = new Blob([codesText], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dashy-backup-codes-${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  };

  return (
    <>
      {saving && <LoadingOverlay message="Processing..." />}
      <div className="space-y-6">
        {error && (
          <div className="p-3 bg-red-100 dark:bg-red-900/30 border border-red-400 dark:border-red-600 text-red-700 dark:text-red-300 rounded" role="alert">
            {error}
          </div>
        )}

        {success && (
          <div className="p-3 bg-green-100 dark:bg-green-900/30 border border-green-400 dark:border-green-600 text-green-700 dark:text-green-300 rounded" role="alert">
            {success}
          </div>
        )}

        {/* MFA Status Section */}
        <div className={`p-4 border rounded-lg ${
          mfaStatus.enabled
            ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800'
            : 'bg-gray-50 dark:bg-gray-700/50 border-gray-200 dark:border-gray-700'
        }`}>
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-1">
                Multi-Factor Authentication (MFA)
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                {mfaStatus.enabled
                  ? 'MFA is enabled. You will need to enter a code from your authenticator app when logging in.'
                  : 'Add an extra layer of security to your account by enabling MFA. You will need an authenticator app like Google Authenticator or Authy.'}
              </p>
            </div>
            <div className="flex items-center">
              {loadingMFAStatus ? (
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
              ) : (
                <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                  mfaStatus.enabled
                    ? 'bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200'
                    : 'bg-gray-200 dark:bg-gray-600 text-gray-700 dark:text-gray-300'
                }`}>
                  {mfaStatus.enabled ? 'Enabled' : 'Disabled'}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* MFA Setup Flow */}
        {!mfaStatus.enabled && (
          <div className="space-y-4">
            {!mfaSetupData ? (
              <div className="p-4 border border-gray-200 dark:border-gray-700 rounded-lg">
                <h4 className="text-md font-semibold text-gray-800 dark:text-gray-100 mb-2">
                  Enable MFA
                </h4>
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                  Click the button below to generate a QR code. Scan it with your authenticator app to set up MFA.
                </p>
                <button
                  type="button"
                  onClick={handleMFASetup}
                  disabled={saving || loadingMFAStatus}
                  className="px-4 py-2 bg-blue-600 dark:bg-blue-700 text-white rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {saving ? 'Setting up...' : 'Start MFA Setup'}
                </button>
              </div>
            ) : (
              <div className="p-4 border border-gray-200 dark:border-gray-700 rounded-lg space-y-4">
                <h4 className="text-md font-semibold text-gray-800 dark:text-gray-100">
                  Scan QR Code
                </h4>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Scan this QR code with your authenticator app (Google Authenticator, Authy, etc.):
                </p>
                <div className="flex justify-center p-4 bg-white dark:bg-gray-800 rounded-lg">
                  <QRCodeSVG value={mfaSetupData.qrCodeUrl} size={200} />
                </div>
                <div className="p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
                  <p className="text-xs text-gray-600 dark:text-gray-400 mb-2">
                    <strong>Can't scan?</strong> Enter this code manually:
                  </p>
                  <code className="text-sm font-mono text-gray-800 dark:text-gray-200 break-all">
                    {mfaSetupData.secret}
                  </code>
                </div>
                <form onSubmit={handleMFAEnable} className="space-y-4">
                  <div>
                    <label htmlFor="mfaVerificationCode" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Enter Verification Code
                    </label>
                    <input
                      type="text"
                      id="mfaVerificationCode"
                      value={mfaVerificationCode}
                      onChange={(e) => setMfaVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="000000"
                      maxLength={6}
                      required
                      className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-center text-2xl tracking-widest"
                    />
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      Enter the 6-digit code from your authenticator app
                    </p>
                  </div>
                  <div className="flex space-x-2">
                    <button
                      type="submit"
                      disabled={saving || mfaVerificationCode.length !== 6}
                      className="flex-1 px-4 py-2 bg-blue-600 dark:bg-blue-700 text-white rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      {saving ? 'Enabling...' : 'Enable MFA'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMfaSetupData(null);
                        setMfaVerificationCode('');
                        setError('');
                      }}
                      disabled={saving}
                      className="px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        )}

        {/* Backup Codes Display */}
        {showBackupCodes && mfaBackupCodes && (
          <div className="p-4 border border-yellow-200 dark:border-yellow-800 rounded-lg bg-yellow-50 dark:bg-yellow-900/20">
            <h4 className="text-md font-semibold text-yellow-800 dark:text-yellow-200 mb-2">
              Save Your Backup Codes
            </h4>
            <p className="text-sm text-yellow-700 dark:text-yellow-300 mb-4">
              These backup codes can be used to access your account if you lose your authenticator device. Save them in a safe place. Each code can only be used once.
            </p>
            <div className="grid grid-cols-2 gap-2 mb-4">
              {mfaBackupCodes.map((code, index) => (
                <code key={index} className="p-2 bg-white dark:bg-gray-800 rounded text-sm font-mono text-center">
                  {code}
                </code>
              ))}
            </div>
            <div className="flex space-x-2">
              <button
                type="button"
                onClick={downloadBackupCodes}
                className="px-4 py-2 bg-blue-600 dark:bg-blue-500 text-white font-semibold rounded-lg hover:bg-blue-700 dark:hover:bg-blue-400 transition-colors shadow-md hover:shadow-lg"
              >
                Download Codes
              </button>
              <button
                type="button"
                onClick={() => setShowBackupCodes(false)}
                className="px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
              >
                I've Saved Them
              </button>
            </div>
          </div>
        )}

        {/* MFA Management (when enabled) */}
        {mfaStatus.enabled && !showBackupCodes && (
          <div className="space-y-4">
            {/* Backup Codes Management */}
            <div className="p-4 border border-gray-200 dark:border-gray-700 rounded-lg">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h4 className="text-md font-semibold text-gray-800 dark:text-gray-100 mb-1">
                    Backup Codes
                  </h4>
                  {backupCodesStatus && backupCodesStatus.hasCodes && (
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      You have <strong>{backupCodesStatus.count}</strong> backup code{backupCodesStatus.count !== 1 ? 's' : ''} remaining.
                    </p>
                  )}
                  {(!backupCodesStatus || !backupCodesStatus.hasCodes) && (
                    <p className="text-sm text-yellow-600 dark:text-yellow-400">
                      No backup codes available. Regenerate codes to get new ones.
                    </p>
                  )}
                </div>
              </div>
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                Backup codes can be used to access your account if you lose your authenticator device. Each code can only be used once. Regenerate codes if you've used them or need new ones.
              </p>
              <form onSubmit={handleRegenerateBackupCodes} className="space-y-3">
                <div>
                  <label htmlFor="mfaRegeneratePassword" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Password
                  </label>
                  <input
                    type="password"
                    id="mfaRegeneratePassword"
                    value={mfaRegeneratePassword}
                    onChange={(e) => setMfaRegeneratePassword(e.target.value)}
                    required
                    className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                  />
                </div>
                <button
                  type="submit"
                  disabled={saving || !mfaRegeneratePassword}
                  className="px-4 py-2 bg-blue-600 dark:bg-blue-700 text-white rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {saving ? 'Regenerating...' : 'Regenerate Backup Codes'}
                </button>
              </form>
            </div>

            {/* Disable MFA */}
            <div className="p-4 border border-red-200 dark:border-red-800 rounded-lg bg-red-50 dark:bg-red-900/20">
              <h4 className="text-md font-semibold text-red-800 dark:text-red-200 mb-2">
                Disable MFA
              </h4>
              <p className="text-sm text-red-700 dark:text-red-300 mb-4">
                Disabling MFA will remove the extra security layer from your account. You'll need to enter your password to confirm.
              </p>
              <form onSubmit={handleMFADisable} className="space-y-3">
                <div>
                  <label htmlFor="mfaDisablePassword" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Password
                  </label>
                  <input
                    type="password"
                    id="mfaDisablePassword"
                    value={mfaDisablePassword}
                    onChange={(e) => setMfaDisablePassword(e.target.value)}
                    required
                    className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                  />
                </div>
                <button
                  type="submit"
                  disabled={saving || !mfaDisablePassword}
                  className="px-4 py-2 bg-red-600 dark:bg-red-700 text-white rounded-lg hover:bg-red-700 dark:hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {saving ? 'Disabling...' : 'Disable MFA'}
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

export default AdminSecurity;

