import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { sharedNotesAPI } from '../services/api';
import axios from 'axios';

// Create axios instance for public endpoints (no auth required)
const getApiBaseUrl = () => {
  if (typeof window !== 'undefined') {
    const hostname = window.location.hostname;
    if (hostname !== 'localhost' && 
        hostname !== '127.0.0.1' && 
        !hostname.startsWith('192.168.') &&
        !hostname.startsWith('10.') &&
        !hostname.startsWith('172.')) {
      return ''; // Relative URLs
    }
  }
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL;
  }
  if (typeof window !== 'undefined') {
    const hostname = window.location.hostname;
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return 'http://localhost:3001';
    }
  }
  // Default: use relative URLs for production domains
  return '';
};

const publicApi = axios.create({
  baseURL: getApiBaseUrl() || '',
  timeout: 120000, // 2 minute timeout for large file downloads
});
import * as HeroIcons from '@heroicons/react/24/outline';
import Footer from './Footer';
import lynxLogo from '../lynx.svg';
import lynxLogoWhite from '../lynx-white.svg';

function PublicNoteView() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [noteData, setNoteData] = useState(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    const fetchSharedNote = async () => {
      try {
        const response = await sharedNotesAPI.getSharedNote(token);
        setNoteData(response.data);
      } catch (err) {
        if (err.response?.status === 404) {
          setError('Shared note not found. The link may be invalid or expired.');
        } else if (err.response?.status === 410) {
          const reason = err.response.data.reason;
          if (reason === 'visit_limit') {
            setError('This shared note link has expired due to visit limit.');
          } else {
            setError('This shared note link has expired due to time limit.');
          }
        } else {
          setError('Error loading shared note. Please try again.');
        }
      } finally {
        setLoading(false);
      }
    };

    if (token) {
      fetchSharedNote();
    }
  }, [token]);

  // Get icon component from HeroIcons
  const IconComponent = noteData?.note?.icon_url && HeroIcons[noteData.note.icon_url]
    ? HeroIcons[noteData.note.icon_url]
    : null;

  const handleDownloadAttachment = async () => {
    if (!noteData?.attachment || downloading) return;
    
    setDownloading(true);
    try {
      const response = await publicApi.get(
        `/api/shared-notes/attachment/${token}/${noteData.attachment.id}/download`,
        { responseType: 'blob' }
      );
      
      // Check if response is actually an error (blob might contain JSON error)
      if (response.headers['content-type']?.includes('application/json')) {
        const text = await response.data.text();
        const errorData = JSON.parse(text);
        throw new Error(errorData.message || 'Failed to download attachment');
      }
      
      // Create a blob URL and trigger download
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', noteData.attachment.filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Error downloading attachment:', err);
      let errorMessage = 'Failed to download attachment. Please try again.';
      
      if (err.response) {
        // Try to parse error from blob response
        if (err.response.data instanceof Blob) {
          try {
            const text = await err.response.data.text();
            const errorData = JSON.parse(text);
            errorMessage = errorData.message || errorMessage;
          } catch (parseError) {
            // If parsing fails, use status-based message
            if (err.response.status === 410) {
              errorMessage = 'This shared note link has expired. The attachment is no longer available.';
            } else if (err.response.status === 404) {
              errorMessage = 'Attachment not found.';
            } else if (err.response.status === 403) {
              errorMessage = 'Attachment not included in this shared note.';
            }
          }
        } else if (err.response.data?.message) {
          errorMessage = err.response.data.message;
        } else if (err.response.status === 410) {
          errorMessage = 'This shared note link has expired. The attachment is no longer available.';
        } else if (err.response.status === 404) {
          errorMessage = 'Attachment not found.';
        } else if (err.response.status === 403) {
          errorMessage = 'Attachment not included in this shared note.';
        }
      } else if (err.message) {
        errorMessage = err.message;
      }
      
      setError(errorMessage);
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4"></div>
          <p className="text-gray-600 dark:text-gray-400">Loading note...</p>
        </div>
      </div>
    );
  }

  if (error && !noteData) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 text-center">
          <div className="mb-4">
            <svg className="w-16 h-16 mx-auto text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-gray-800 dark:text-gray-100 mb-2">Error</h2>
          <p className="text-gray-600 dark:text-gray-400 mb-4">{error}</p>
          <button
            onClick={() => navigate('/login')}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  if (!noteData) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 md:p-8">
          {/* Logo */}
          <div className="flex justify-center mb-6">
            <img src={lynxLogo} alt="Lynx" className="h-16 w-auto dark:hidden" />
            <img src={lynxLogoWhite} alt="Lynx" className="h-16 w-auto hidden dark:block" />
          </div>
          {/* Header */}
          <div className="mb-6 pb-6 border-b border-gray-200 dark:border-gray-700">
            <div className="flex items-center space-x-3 mb-4">
              {IconComponent ? (
                <IconComponent className="w-8 h-8 text-blue-600 dark:text-blue-400" />
              ) : (
                <div className="w-8 h-8 rounded bg-blue-600"></div>
              )}
              <h1 className="text-3xl font-bold text-gray-800 dark:text-gray-100">
                {noteData.note.title}
              </h1>
            </div>
            {noteData.note.description && (
              <p className="text-gray-600 dark:text-gray-400 text-lg">
                {noteData.note.description}
              </p>
            )}
          </div>

          {/* Content */}
          <div className="prose prose-lg dark:prose-invert max-w-none">
            <div
              className="note-content-view text-gray-800 dark:text-gray-100"
              dangerouslySetInnerHTML={{ __html: noteData.note.content || '' }}
            />
          </div>

          {/* Attachment Section */}
          {noteData.attachment && noteData.sharedNote.include_attachment && (
            <div className="mt-8 pt-6 border-t border-gray-200 dark:border-gray-700">
              <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-4">Attachments</h3>
              {error && noteData && (
                <div className="mb-4 p-3 bg-red-100 dark:bg-red-900/30 border border-red-400 dark:border-red-700 text-red-700 dark:text-red-200 rounded">
                  {error}
                </div>
              )}
              <div className="flex items-center justify-between bg-gray-50 dark:bg-gray-700/50 p-4 rounded-lg border border-gray-200 dark:border-gray-600">
                <div className="flex items-center space-x-3">
                  <svg className="w-6 h-6 text-gray-600 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                  </svg>
                  <div>
                    <p className="text-sm font-medium text-gray-800 dark:text-gray-200">{noteData.attachment.filename}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {Math.round(noteData.attachment.file_size / 1024)} KB
                    </p>
                  </div>
                </div>
                <button
                  onClick={handleDownloadAttachment}
                  disabled={downloading}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {downloading ? 'Downloading...' : 'Download'}
                </button>
              </div>
            </div>
          )}

          {/* Footer Info */}
          <div className="mt-8 pt-6 border-t border-gray-200 dark:border-gray-700">
            <div className="text-sm text-gray-500 dark:text-gray-400 space-y-1 mb-4">
              {noteData.sharedNote.expires_after_visits && (
                <p>
                  Visits remaining: {Math.max(0, (noteData.sharedNote.expires_after_visits || 0) - noteData.sharedNote.visit_count)}
                </p>
              )}
              {noteData.sharedNote.expires_at && (
                <p>
                  Expires: {new Date(noteData.sharedNote.expires_at).toLocaleString()}
                </p>
              )}
            </div>
            <Footer />
          </div>
        </div>

        {/* Copy-to-clipboard styles for code blocks */}
        <style>{`
          .note-content-view pre {
            background-color: #1e293b;
            border: 1px solid #334155;
            border-radius: 8px;
            padding: 1.25em;
            margin: 1em 0;
            overflow-x: auto;
            font-family: 'Courier New', 'Monaco', 'Menlo', 'Ubuntu Mono', 'Consolas', monospace;
            font-size: 0.875em;
            line-height: 1.6;
            color: #e2e8f0;
            box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
          }
          .note-content-view code {
            background-color: #f3f4f6;
            color: #1f2937;
            padding: 0.2em 0.4em;
            border-radius: 4px;
            font-size: 0.9em;
            font-family: 'Courier New', 'Monaco', 'Menlo', 'Ubuntu Mono', 'Consolas', monospace;
          }
          .dark .note-content-view code {
            background-color: #374151;
            color: #e5e7eb;
          }
          .note-content-view pre code {
            background-color: transparent;
            color: inherit;
            padding: 0;
          }
          .note-content-view a {
            color: #2563eb;
            text-decoration: underline;
          }
          .dark .note-content-view a {
            color: #60a5fa;
          }
          .note-content-view p {
            margin-bottom: 1em;
          }
        `}</style>
      </div>
    </div>
  );
}

export default PublicNoteView;

