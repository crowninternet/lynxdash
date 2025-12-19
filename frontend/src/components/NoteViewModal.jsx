import React, { useState, useEffect, useRef } from 'react';
import { notesAPI, noteAttachmentsAPI } from '../services/api';
import { formatPhoenixDateSimple } from '../utils/dateFormat';

function NoteViewModal({ note, categories, onClose, onEdit, onDelete }) {
  const [fullNote, setFullNote] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedCodeId, setCopiedCodeId] = useState(null);
  const [attachment, setAttachment] = useState(null);
  const [downloadingFile, setDownloadingFile] = useState(false);

  useEffect(() => {
    if (note) {
      setLoading(true);
      // Fetch full note with decrypted content
      notesAPI.getOne(note.id)
        .then(response => {
          setFullNote(response.data);
          setLoading(false);
          
          // Fetch attachment metadata if it exists
          noteAttachmentsAPI.getMetadata(note.id)
            .then(attachmentResponse => {
              setAttachment(attachmentResponse.data);
            })
            .catch(err => {
              // No attachment found, ignore error
              if (err.response?.status !== 404) {
                console.error('Error fetching attachment:', err);
              }
              setAttachment(null);
            });
        })
        .catch(err => {
          console.error('Error loading note:', err);
          setError(err.response?.data?.message || 'Failed to load note');
          setLoading(false);
        });
    }
  }, [note]);

  const handleEdit = () => {
    onEdit(note);
    onClose();
  };

  const handleDelete = () => {
    if (window.confirm('Are you sure you want to delete this note?')) {
      onDelete(note.id);
      onClose();
    }
  };

  const handleDownloadFile = async () => {
    if (!attachment || !note) return;
    
    setDownloadingFile(true);
    try {
      const response = await noteAttachmentsAPI.download(note.id, attachment.id);
      
      // Create blob URL and trigger download
      const blob = new Blob([response.data], { type: attachment.mime_type });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = attachment.filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Error downloading file:', err);
      setError(err.response?.data?.message || 'Failed to download file');
    } finally {
      setDownloadingFile(false);
    }
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  };

  // Handle copy to clipboard for code blocks
  useEffect(() => {
    const handleCopyClick = (e) => {
      const copyButton = e.target.closest('.copy-code-button');
      if (copyButton) {
        const codeBlock = copyButton.closest('pre');
        if (codeBlock) {
          const codeElement = codeBlock.querySelector('code');
          const textToCopy = codeElement ? codeElement.textContent : codeBlock.textContent;
          
          navigator.clipboard.writeText(textToCopy).then(() => {
            const codeId = copyButton.dataset.codeId;
            setCopiedCodeId(codeId);
            setTimeout(() => setCopiedCodeId(null), 2000);
          }).catch(err => {
            console.error('Failed to copy:', err);
          });
        }
      }
    };

    document.addEventListener('click', handleCopyClick);
    return () => document.removeEventListener('click', handleCopyClick);
  }, []);

  // Add copy buttons to code blocks after content is rendered
  useEffect(() => {
    if (fullNote && !loading) {
      const contentDiv = document.querySelector('.note-content-view');
      if (contentDiv) {
        const codeBlocks = contentDiv.querySelectorAll('pre');
        codeBlocks.forEach((pre, index) => {
          // Check if copy button already exists
          if (!pre.querySelector('.copy-code-button')) {
            const copyButton = document.createElement('button');
            copyButton.className = 'copy-code-button';
            copyButton.dataset.codeId = `code-${index}`;
            copyButton.innerHTML = copiedCodeId === `code-${index}` 
              ? '<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg>'
              : '<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"></path></svg>';
            copyButton.title = copiedCodeId === `code-${index}` ? 'Copied!' : 'Copy code';
            pre.style.position = 'relative';
            pre.appendChild(copyButton);
          } else {
            // Update existing button
            const existingButton = pre.querySelector('.copy-code-button');
            existingButton.innerHTML = copiedCodeId === `code-${index}` 
              ? '<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg>'
              : '<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"></path></svg>';
            existingButton.title = copiedCodeId === `code-${index}` ? 'Copied!' : 'Copy code';
          }
        });
      }
    }
  }, [fullNote, loading, copiedCodeId]);

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 dark:bg-opacity-70 flex items-center justify-center z-50">
        <div className="bg-white dark:bg-gray-800 rounded-lg p-6 mx-5 sm:mx-0">
          <div className="text-center">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-gray-300 dark:border-gray-600 border-t-blue-600 dark:border-t-blue-500 mb-4"></div>
            <p className="text-gray-600 dark:text-gray-400">Loading note...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error || !fullNote) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 dark:bg-opacity-70 flex items-center justify-center z-50">
        <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-full max-w-4xl mx-5 sm:mx-0">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-100">Error</h3>
            <button
              onClick={onClose}
              className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <p className="text-red-600 dark:text-red-400">{error || 'Note not found'}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 dark:bg-opacity-70 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-gray-800 rounded-lg w-full max-w-4xl max-h-[90vh] flex flex-col mx-5 sm:mx-0">
        <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700 flex-shrink-0">
          <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-100">
            {fullNote.title}
          </h3>
          <div className="flex items-center space-x-2">
            <button
              onClick={handleEdit}
              className="p-2 text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg transition-colors"
              title="Edit"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            </button>
            <button
              onClick={handleDelete}
              className="p-2 text-gray-500 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-colors"
              title="Delete"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
            <button
              onClick={onClose}
              className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {attachment && (
            <div className="mb-6 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <svg className="w-8 h-8 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                  </svg>
                  <div>
                    <p className="text-sm font-medium text-gray-800 dark:text-gray-200">{attachment.filename}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{formatFileSize(attachment.file_size)}</p>
                  </div>
                </div>
                <button
                  onClick={handleDownloadFile}
                  disabled={downloadingFile}
                  className="px-4 py-2 bg-blue-600 dark:bg-blue-700 text-white rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
                >
                  {downloadingFile ? (
                    <>
                      <div className="inline-block animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                      <span>Downloading...</span>
                    </>
                  ) : (
                    <>
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                      </svg>
                      <span>Download</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
          <div 
            className="note-content-view text-gray-800 dark:text-gray-100"
            dangerouslySetInnerHTML={{ __html: fullNote.content || '' }}
          />
          <style>{`
            .note-content-view {
              font-size: 16px;
              line-height: 1.6;
            }
            .note-content-view h1 {
              font-size: 2em;
              font-weight: bold;
              margin-top: 0.67em;
              margin-bottom: 0.67em;
              color: inherit;
            }
            .note-content-view h2 {
              font-size: 1.5em;
              font-weight: bold;
              margin-top: 0.83em;
              margin-bottom: 0.83em;
              color: inherit;
            }
            .note-content-view h3 {
              font-size: 1.17em;
              font-weight: bold;
              margin-top: 1em;
              margin-bottom: 1em;
              color: inherit;
            }
            .note-content-view p {
              margin-top: 1em;
              margin-bottom: 1em;
              color: inherit;
            }
            .note-content-view ul, .note-content-view ol {
              margin-top: 1em;
              margin-bottom: 1em;
              padding-left: 2em;
            }
            .note-content-view a {
              color: #3B82F6;
              text-decoration: underline;
            }
            .dark .note-content-view a {
              color: #60A5FA;
            }
            .note-content-view img {
              max-width: 100%;
              height: auto;
            }
            .note-content-view strong {
              font-weight: bold;
            }
            .note-content-view em {
              font-style: italic;
            }
            .note-content-view u {
              text-decoration: underline;
            }
            .note-content-view s {
              text-decoration: line-through;
            }
            /* Code block styling - formatted like code snippets */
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
              position: relative;
            }
            .note-content-view pre:hover .copy-code-button {
              opacity: 1;
            }
            .note-content-view .copy-code-button {
              position: absolute;
              top: 0.75em;
              right: 0.75em;
              background-color: rgba(30, 41, 59, 0.8);
              border: 1px solid #475569;
              border-radius: 6px;
              padding: 0.5em;
              cursor: pointer;
              opacity: 0;
              transition: opacity 0.2s, background-color 0.2s;
              color: #e2e8f0;
              display: flex;
              align-items: center;
              justify-content: center;
              z-index: 10;
            }
            .note-content-view .copy-code-button:hover {
              background-color: rgba(51, 65, 85, 0.9);
              border-color: #64748b;
            }
            .note-content-view .copy-code-button:active {
              background-color: rgba(71, 85, 105, 0.9);
            }
            .dark .note-content-view .copy-code-button {
              background-color: rgba(15, 23, 42, 0.8);
              border-color: #1e293b;
            }
            .dark .note-content-view .copy-code-button:hover {
              background-color: rgba(30, 41, 59, 0.9);
              border-color: #334155;
            }
            .note-content-view pre code {
              background: transparent;
              padding: 0;
              border-radius: 0;
              font-size: inherit;
              color: inherit;
              font-family: inherit;
              display: block;
              white-space: pre;
              word-wrap: normal;
              overflow-wrap: normal;
            }
            /* Inline code styling */
            .note-content-view code:not(pre code) {
              background-color: #f1f5f9;
              padding: 0.2em 0.4em;
              border-radius: 4px;
              font-family: 'Courier New', 'Monaco', 'Menlo', 'Ubuntu Mono', 'Consolas', monospace;
              font-size: 0.9em;
              color: #0f172a;
              border: 1px solid #cbd5e1;
            }
            .dark .note-content-view pre {
              background-color: #0f172a;
              border-color: #1e293b;
              color: #e2e8f0;
              box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
            }
            .dark .note-content-view code:not(pre code) {
              background-color: #1e293b;
              color: #fbbf24;
              border-color: #334155;
            }
          `}</style>
        </div>

        <div className="p-4 border-t border-gray-200 dark:border-gray-700 text-xs text-gray-500 dark:text-gray-400 flex-shrink-0">
          Created: {formatPhoenixDateSimple(fullNote.created_at)} | 
          Updated: {formatPhoenixDateSimple(fullNote.updated_at || fullNote.created_at)}
        </div>
      </div>
    </div>
  );
}

export default NoteViewModal;

