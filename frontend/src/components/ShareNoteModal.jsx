import React, { useState, useEffect } from 'react';
import { sharedNotesAPI, noteAttachmentsAPI } from '../services/api';

function ShareNoteModal({ note, onClose, onSuccess }) {
  const [email, setEmail] = useState('');
  const [expiresAfterVisits, setExpiresAfterVisits] = useState('');
  const [expiresAfterTime, setExpiresAfterTime] = useState('');
  const [timeUnit, setTimeUnit] = useState('hours'); // seconds, minutes, hours, days
  const [includeAttachment, setIncludeAttachment] = useState(false);
  const [hasAttachment, setHasAttachment] = useState(false);
  const [loading, setLoading] = useState(false);
  const [checkingAttachment, setCheckingAttachment] = useState(true);
  const [error, setError] = useState('');

  // Check if note has an attachment
  useEffect(() => {
    const checkAttachment = async () => {
      try {
        await noteAttachmentsAPI.getMetadata(note.id);
        setHasAttachment(true);
      } catch (error) {
        // 404 means no attachment, which is fine
        if (error.response?.status !== 404) {
          console.error('Error checking attachment:', error);
        }
        setHasAttachment(false);
      } finally {
        setCheckingAttachment(false);
      }
    };
    
    checkAttachment();
  }, [note.id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      // Convert time to seconds based on unit
      let expiresAfterTimeSeconds = null;
      if (expiresAfterTime && expiresAfterTime.trim() !== '') {
        const timeValue = parseInt(expiresAfterTime);
        if (!isNaN(timeValue) && timeValue > 0) {
          switch (timeUnit) {
            case 'seconds':
              expiresAfterTimeSeconds = timeValue;
              break;
            case 'minutes':
              expiresAfterTimeSeconds = timeValue * 60;
              break;
            case 'hours':
              expiresAfterTimeSeconds = timeValue * 3600;
              break;
            case 'days':
              expiresAfterTimeSeconds = timeValue * 86400;
              break;
            default:
              expiresAfterTimeSeconds = timeValue * 3600;
          }
        }
      }

      const expiresAfterVisitsInt = (expiresAfterVisits && expiresAfterVisits.trim() !== '') 
        ? parseInt(expiresAfterVisits) 
        : null;

      // Validate parsed values
      if (expiresAfterVisitsInt !== null && (isNaN(expiresAfterVisitsInt) || expiresAfterVisitsInt < 1)) {
        setError('Visit limit must be a positive integer');
        setLoading(false);
        return;
      }

      if (expiresAfterTimeSeconds !== null && expiresAfterTimeSeconds < 1) {
        setError('Time limit must be a positive value');
        setLoading(false);
        return;
      }

      await sharedNotesAPI.share(note.id, {
        recipient_email: email,
        expires_after_visits: expiresAfterVisitsInt || undefined,
        expires_after_time: expiresAfterTimeSeconds || undefined,
        include_attachment: includeAttachment && hasAttachment
      });

      if (onSuccess) {
        onSuccess();
      }
      onClose();
    } catch (err) {
      const errorMessage = err.response?.data?.message || 'Error sharing note. Please try again.';
      const errorDetails = err.response?.data?.errors;
      
      if (errorDetails && Array.isArray(errorDetails)) {
        // Show detailed validation errors
        const errorText = errorDetails.map(e => e.msg || e.message || JSON.stringify(e)).join(', ');
        setError(`${errorMessage}: ${errorText}`);
      } else {
        setError(errorMessage);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto mx-5 sm:mx-0">
        <div className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-gray-800 dark:text-gray-100">
              Share Note: {note.title}
            </h2>
            <button
              onClick={onClose}
              className="text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-colors"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 bg-red-100 dark:bg-red-900 border border-red-400 dark:border-red-700 text-red-700 dark:text-red-200 rounded">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Recipient Email Address *
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="recipient@example.com"
              />
            </div>

            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Expiration Options (Optional)
              </label>
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">
                Leave both blank for a link that never expires
              </p>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs text-gray-600 dark:text-gray-400 mb-1">
                    Expire after visits:
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={expiresAfterVisits}
                    onChange={(e) => setExpiresAfterVisits(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="e.g., 5"
                  />
                </div>

                <div>
                  <label className="block text-xs text-gray-600 dark:text-gray-400 mb-1">
                    Expire after time:
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min="1"
                      value={expiresAfterTime}
                      onChange={(e) => setExpiresAfterTime(e.target.value)}
                      className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="e.g., 7"
                    />
                    <select
                      value={timeUnit}
                      onChange={(e) => setTimeUnit(e.target.value)}
                      className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      <option value="seconds">Seconds</option>
                      <option value="minutes">Minutes</option>
                      <option value="hours">Hours</option>
                      <option value="days">Days</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {hasAttachment && (
              <div className="mb-4">
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeAttachment}
                    onChange={(e) => setIncludeAttachment(e.target.checked)}
                    className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500 dark:bg-gray-700 dark:border-gray-600"
                  />
                  <span className="text-sm text-gray-700 dark:text-gray-300">
                    Include file attachment (recipient can download the file)
                  </span>
                </label>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 ml-6">
                  The recipient will be able to download the file when they visit the secure link
                </p>
              </div>
            )}

            <div className="flex justify-end space-x-3 mt-6">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-gray-700 dark:text-gray-300 bg-gray-200 dark:bg-gray-700 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {loading ? 'Sending...' : 'Send Email'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default ShareNoteModal;

