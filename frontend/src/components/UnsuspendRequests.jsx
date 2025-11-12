import React, { useState, useEffect } from 'react';
import { adminAPI } from '../services/api';
import { formatPhoenixDateSimple } from '../utils/dateFormat';

function UnsuspendRequests({ onRequestProcessed }) {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');

  const loadRequests = async () => {
    try {
      setLoading(true);
      const response = await adminAPI.getUnsuspendRequests();
      setRequests(response.data);
    } catch (err) {
      console.error('Error loading unsuspend requests:', err);
      setError('Failed to load unsuspend requests');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
    // Refresh every 30 seconds
    const interval = setInterval(loadRequests, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleApprove = async (requestId) => {
    setProcessing(true);
    setError('');
    try {
      await adminAPI.approveUnsuspendRequest(requestId);
      await loadRequests();
      // Call the callback to refresh user list
      if (onRequestProcessed) {
        onRequestProcessed();
      }
    } catch (err) {
      console.error('Error approving request:', err);
      setError(err.response?.data?.message || 'Failed to approve request');
    } finally {
      setProcessing(false);
    }
  };

  const handleReject = async (requestId) => {
    setProcessing(true);
    setError('');
    try {
      await adminAPI.rejectUnsuspendRequest(requestId);
      await loadRequests();
      if (onRequestProcessed) {
        onRequestProcessed();
      }
    } catch (err) {
      console.error('Error rejecting request:', err);
      setError(err.response?.data?.message || 'Failed to reject request');
    } finally {
      setProcessing(false);
    }
  };

  if (loading) {
    return null;
  }

  if (requests.length === 0) {
    return null;
  }

  return (
    <div className="mb-6 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center mb-2">
            <svg className="w-5 h-5 text-yellow-600 dark:text-yellow-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <h3 className="text-lg font-semibold text-yellow-800 dark:text-yellow-200">
              Pending Unsuspend Requests ({requests.length})
            </h3>
          </div>
          
          {error && (
            <div className="mb-3 p-2 bg-red-100 dark:bg-red-900/30 border border-red-400 dark:border-red-600 text-red-700 dark:text-red-300 rounded text-sm">
              {error}
            </div>
          )}

          <div className="space-y-2">
            {requests.map((request) => (
              <div key={request.id} className="bg-white dark:bg-gray-800 rounded-lg p-3 border border-yellow-200 dark:border-yellow-700">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
                      {request.username} ({request.email})
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      Requested: {formatPhoenixDateSimple(request.requested_at)}
                    </p>
                  </div>
                  <div className="flex space-x-2">
                    <button
                      onClick={() => handleApprove(request.id)}
                      disabled={processing}
                      className="px-3 py-1 text-xs bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => handleReject(request.id)}
                      disabled={processing}
                      className="px-3 py-1 text-xs bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default UnsuspendRequests;

