import React, { useState, useEffect } from 'react';
import { notesAPI } from '../services/api';
import { formatPhoenixDateSimple } from '../utils/dateFormat';

function NoteViewModal({ note, categories, onClose, onEdit, onDelete }) {
  const [fullNote, setFullNote] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (note) {
      setLoading(true);
      // Fetch full note with decrypted content
      notesAPI.getOne(note.id)
        .then(response => {
          setFullNote(response.data);
          setLoading(false);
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

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 dark:bg-opacity-70 flex items-center justify-center z-50">
        <div className="bg-white dark:bg-gray-800 rounded-lg p-6">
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
        <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-full max-w-4xl">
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
      <div className="bg-white dark:bg-gray-800 rounded-lg w-full max-w-4xl max-h-[90vh] flex flex-col">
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

