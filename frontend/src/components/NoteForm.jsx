import React, { useState, useEffect } from 'react';
import { notesAPI, noteCategoriesAPI, noteAttachmentsAPI } from '../services/api';
import WysiwygEditor from './WysiwygEditor';
import IconPicker from './IconPicker';

function NoteForm({ note, categories, onClose, onSave, onCategoryCreated }) {
  const [formData, setFormData] = useState({
    title: '',
    content: '',
    description: '',
    category_id: null,
    icon_url: null
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [loadingNote, setLoadingNote] = useState(false);
  const [showCreateCategory, setShowCreateCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryColor, setNewCategoryColor] = useState('#3B82F6');
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [existingAttachment, setExistingAttachment] = useState(null);

  useEffect(() => {
    if (note) {
      setLoadingNote(true);
      // Fetch full note with decrypted content
      notesAPI.getOne(note.id)
        .then(response => {
          setFormData({
            title: response.data.title || '',
            content: response.data.content || '',
            description: response.data.description || '',
            category_id: response.data.category_id || null,
            icon_url: response.data.icon_url || null
          });
          setLoadingNote(false);
          
          // Check for existing attachment
          noteAttachmentsAPI.getMetadata(note.id)
            .then(attachmentResponse => {
              setExistingAttachment(attachmentResponse.data);
            })
            .catch(err => {
              // No attachment found, ignore error
              if (err.response?.status !== 404) {
                console.error('Error fetching attachment:', err);
              }
            });
        })
        .catch(err => {
          console.error('Error loading note:', err);
          setError(err.response?.data?.message || 'Failed to load note');
          setLoadingNote(false);
        });
    } else {
      // Reset attachment state for new notes
      setExistingAttachment(null);
      setSelectedFile(null);
    }
  }, [note]);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
    setError('');
  };

  const handleContentChange = (content) => {
    setFormData({
      ...formData,
      content: content
    });
    setError('');
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) {
      setSelectedFile(null);
      return;
    }

    // Validate file size (100MB = 104,857,600 bytes)
    const maxSize = 100 * 1024 * 1024;
    if (file.size > maxSize) {
      setError(`File size exceeds 100MB limit. Selected file is ${(file.size / (1024 * 1024)).toFixed(2)}MB`);
      setSelectedFile(null);
      e.target.value = ''; // Clear file input
      return;
    }

    // Validate file type
    const allowedTypes = [
      // Documents
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'text/csv',
      'application/csv',
      'text/comma-separated-values',
      'text/x-csv',
      // Images
      'image/jpeg', 'image/png', 'image/gif', 'image/webp',
      // Video
      'video/mp4',
      'video/x-msvideo',
      'video/quicktime',
      'video/x-matroska',
      'video/webm',
      // Audio
      'audio/mpeg',
      'audio/wav',
      'audio/x-wav',
      'audio/ogg',
      'audio/webm',
      'audio/aac',
      'audio/flac',
      // Archives
      'application/zip',
      'application/x-rar-compressed',
      'application/x-7z-compressed',
      'application/x-tar',
      'application/gzip'
    ];

    // Also check file extension for CSV (browsers sometimes send different MIME types)
    const fileExtension = file.name.toLowerCase().split('.').pop();
    const isCsvByExtension = fileExtension === 'csv';

    if (!allowedTypes.includes(file.type) && !isCsvByExtension) {
      setError(`File type rejected: "${file.type}" is not allowed. Supported types: PDF, Images (JPEG, PNG, GIF, WebP), Word, Excel, PowerPoint, CSV, Video (MP4, AVI, MOV, MKV, WebM), Audio (MP3, WAV, OGG, AAC, FLAC), Archives (ZIP, RAR, 7Z, TAR, GZIP)`);
      setSelectedFile(null);
      e.target.value = ''; // Clear file input
      return;
    }

    setSelectedFile(file);
    setError('');
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    // Clear file input
    const fileInput = document.getElementById('file-upload');
    if (fileInput) {
      fileInput.value = '';
    }
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const accessToken = localStorage.getItem('accessToken');
      const refreshTokenValue = localStorage.getItem('refreshToken');
      
      if (!accessToken || !refreshTokenValue) {
        setError('Your session has expired. Please log in again.');
        setTimeout(() => {
          window.location.href = '/login';
        }, 2000);
        return;
      }

      const submitData = {
        title: formData.title.trim(),
        content: formData.content || '',
        description: formData.description?.trim() || null,
        category_id: formData.category_id || null,
        icon_url: formData.icon_url || null
      };
      
      // Ensure category_id is properly formatted
      if (submitData.category_id === '' || submitData.category_id === 'null' || submitData.category_id === null || submitData.category_id === undefined) {
        submitData.category_id = null;
      } else {
        submitData.category_id = parseInt(submitData.category_id);
        // Ensure it's a valid number
        if (isNaN(submitData.category_id)) {
          submitData.category_id = null;
        }
      }
      
      let savedNoteId;
      if (note) {
        await notesAPI.update(note.id, submitData);
        savedNoteId = note.id;
      } else {
        const response = await notesAPI.create(submitData);
        savedNoteId = response.data.id;
      }

      // Upload file if one is selected
      if (selectedFile && savedNoteId) {
        setUploadingFile(true);
        try {
          await noteAttachmentsAPI.upload(savedNoteId, selectedFile);
          setSelectedFile(null);
        } catch (fileErr) {
          console.error('File upload error:', fileErr);
          let errorMessage = 'File upload failed. ';
          
          if (fileErr.response?.status === 413) {
            // Storage limit exceeded
            errorMessage = fileErr.response?.data?.message || 'Storage limit exceeded. Please free up space before uploading.';
          } else if (fileErr.response?.status === 400) {
            // Security scan, validation failure, or multer error
            const errorData = fileErr.response?.data;
            if (errorData?.issues && Array.isArray(errorData.issues) && errorData.issues.length > 0) {
              // Security scan failure with specific issues
              errorMessage = `File rejected: ${errorData.issues.join('; ')}`;
            } else if (errorData?.message) {
              // Use the detailed error message from backend
              errorMessage = errorData.message;
            } else {
              errorMessage = 'File validation failed. Please check the file type and size, then try again.';
            }
          } else if (fileErr.response?.status === 404) {
            errorMessage = 'Note not found. Please refresh and try again.';
          } else {
            errorMessage = fileErr.response?.data?.message || 'File upload failed. Please check the file and try again.';
          }
          
          setError(errorMessage);
          // Don't prevent form submission - note is already saved
        } finally {
          setUploadingFile(false);
        }
      }

      onSave();
    } catch (err) {
      console.error('Note save error:', err);
      
      if (err.response?.status === 400) {
        const errorData = err.response.data;
        if (errorData.errors && Array.isArray(errorData.errors)) {
          const errorMessages = errorData.errors.map(e => {
            const msg = e.msg || e.message || JSON.stringify(e);
            const field = e.path || e.param || '';
            return field ? `${field}: ${msg}` : msg;
          }).join(', ');
          setError(`Validation error: ${errorMessages}`);
        } else {
          setError(errorData.message || 'Invalid data. Please check your inputs.');
        }
      } else if (err.response?.status === 401 || err.message?.includes('Session expired')) {
        setError('Your session has expired. Redirecting to login...');
        setTimeout(() => {
          localStorage.removeItem('accessToken');
          localStorage.removeItem('refreshToken');
          localStorage.removeItem('user');
          window.location.href = '/login';
        }, 2000);
      } else {
        setError(err.response?.data?.message || err.message || 'An error occurred');
      }
    } finally {
      setLoading(false);
    }
  };

  if (loadingNote) {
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

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 dark:bg-opacity-70 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-full max-w-4xl max-h-[90vh] overflow-y-auto mx-5 sm:mx-0">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-100">
            {note ? 'Edit Note' : 'New Note'}
          </h3>
          <button
            onClick={onClose}
            className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-100 dark:bg-red-900/30 border border-red-400 dark:border-red-600 text-red-700 dark:text-red-300 rounded">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="title" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Title *
            </label>
            <input
              type="text"
              id="title"
              name="title"
              value={formData.title}
              onChange={handleChange}
              required
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Content *
            </label>
            <WysiwygEditor
              value={formData.content}
              onChange={handleContentChange}
              placeholder="Enter your note content..."
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="category_id" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Category
              </label>
              {!showCreateCategory && (
                <button
                  type="button"
                  onClick={() => setShowCreateCategory(true)}
                  className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
                >
                  + Create New
                </button>
              )}
            </div>
            {showCreateCategory ? (
              <div className="space-y-2 p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg border border-gray-300 dark:border-gray-600">
                <input
                  type="text"
                  placeholder="Category name"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={newCategoryColor}
                    onChange={(e) => setNewCategoryColor(e.target.value)}
                    className="h-10 w-20 border border-gray-300 dark:border-gray-600 rounded cursor-pointer"
                  />
                  <div className="flex-1 flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        if (!newCategoryName.trim()) {
                          setError('Category name is required');
                          return;
                        }
                        setCreatingCategory(true);
                        setError('');
                        try {
                          const response = await noteCategoriesAPI.create({
                            name: newCategoryName.trim(),
                            color: newCategoryColor
                          });
                          const newCategoryId = parseInt(response.data.id);
                          // Update form data with new category ID immediately
                          setFormData(prev => ({ ...prev, category_id: newCategoryId }));
                          setShowCreateCategory(false);
                          setNewCategoryName('');
                          setNewCategoryColor('#3B82F6');
                          // Wait for parent to refresh categories list
                          if (onCategoryCreated) {
                            await onCategoryCreated();
                          }
                        } catch (err) {
                          setError(err.response?.data?.message || 'Failed to create category');
                        } finally {
                          setCreatingCategory(false);
                        }
                      }}
                      disabled={creatingCategory || !newCategoryName.trim()}
                      className="flex-1 px-3 py-2 bg-blue-600 dark:bg-blue-700 text-white rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 disabled:opacity-50 text-sm"
                    >
                      {creatingCategory ? 'Creating...' : 'Create'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowCreateCategory(false);
                        setNewCategoryName('');
                        setNewCategoryColor('#3B82F6');
                      }}
                      className="px-3 py-2 bg-gray-200 dark:bg-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-500 text-sm"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <select
                id="category_id"
                name="category_id"
                value={formData.category_id || ''}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
              >
                <option value="">No Category</option>
                {categories.map(cat => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <IconPicker
            selectedIcon={formData.icon_url}
            onSelectIcon={(icon) => setFormData({ ...formData, icon_url: icon })}
          />

          <div>
            <label htmlFor="description" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Description
            </label>
            <textarea
              id="description"
              name="description"
              value={formData.description}
              onChange={handleChange}
              rows="2"
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
            />
          </div>

          <div>
            <label htmlFor="file-upload" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              File Attachment (Optional)
            </label>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">
              Max file size: 100MB. Supported: PDF, Images (JPEG, PNG, GIF, WebP), Word, Excel, PowerPoint, CSV, Video (MP4, AVI, MOV, MKV, WebM), Audio (MP3, WAV, OGG, AAC, FLAC), Archives (ZIP, RAR, 7Z, TAR, GZIP)
            </p>
            {existingAttachment && !selectedFile && (
              <div className="mb-2 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <svg className="w-5 h-5 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                    </svg>
                    <div>
                      <p className="text-sm font-medium text-gray-800 dark:text-gray-200">{existingAttachment.filename}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">{formatFileSize(existingAttachment.file_size)}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      if (window.confirm('Are you sure you want to remove this attachment?')) {
                        try {
                          await noteAttachmentsAPI.delete(note.id, existingAttachment.id);
                          setExistingAttachment(null);
                        } catch (err) {
                          setError(err.response?.data?.message || 'Failed to remove attachment');
                        }
                      }
                    }}
                    className="text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-300"
                    title="Remove attachment"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>
            )}
            {selectedFile && (
              <div className="mb-2 p-3 bg-gray-50 dark:bg-gray-700/50 border border-gray-300 dark:border-gray-600 rounded-lg">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <svg className="w-5 h-5 text-gray-600 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                    </svg>
                    <div>
                      <p className="text-sm font-medium text-gray-800 dark:text-gray-200">{selectedFile.name}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">{formatFileSize(selectedFile.size)}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleRemoveFile}
                    className="text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-300"
                    title="Remove file"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>
            )}
            <input
              type="file"
              id="file-upload"
              onChange={handleFileChange}
              accept=".pdf,.jpg,.jpeg,.png,.gif,.webp,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.mp4,.avi,.mov,.mkv,.webm,.mp3,.wav,.ogg,.aac,.flac,.zip,.rar,.7z,.tar,.gz,application/pdf,image/*,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,text/csv,application/csv,video/*,audio/*,application/zip,application/x-rar-compressed,application/x-7z-compressed,application/x-tar,application/gzip"
              disabled={loading || uploadingFile}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 dark:file:bg-blue-900/20 dark:file:text-blue-400 dark:hover:file:bg-blue-900/30 disabled:opacity-50 disabled:cursor-not-allowed"
            />
          </div>

          <div className="flex justify-end space-x-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-700 dark:text-gray-300 bg-gray-200 dark:bg-gray-700 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 dark:bg-blue-700 text-white rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors disabled:opacity-50"
              disabled={loading || uploadingFile || !formData.title.trim() || !formData.content.trim()}
            >
              {uploadingFile ? 'Uploading file...' : loading ? 'Saving...' : note ? 'Update Note' : 'Create Note'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default NoteForm;

