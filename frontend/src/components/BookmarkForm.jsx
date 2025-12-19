import React, { useState, useEffect } from 'react';
import { bookmarksAPI, categoriesAPI } from '../services/api';
import IconPicker from './IconPicker';

function BookmarkForm({ bookmark, categories, onClose, onSave, onCategoryCreated }) {
  const [formData, setFormData] = useState({
    title: '',
    url: '',
    description: '',
    category_id: null,
    icon: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showCreateCategory, setShowCreateCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryColor, setNewCategoryColor] = useState('#3B82F6');
  const [creatingCategory, setCreatingCategory] = useState(false);

  useEffect(() => {
    if (bookmark) {
      setFormData({
        title: bookmark.title || '',
        url: bookmark.url || '',
        description: bookmark.description || '',
        category_id: bookmark.category_id || null,
        icon: bookmark.icon_url || ''
      });
    }
  }, [bookmark]);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      // Check if we have valid tokens before submitting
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
        url: formData.url.trim(),
        description: formData.description?.trim() || null,
        category_id: formData.category_id || null,
        icon_url: formData.icon && formData.icon.trim() !== '' ? formData.icon.trim() : null
      };
      
      // Remove icon field, use icon_url for API
      delete submitData.icon;
      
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
      
      console.log('Submitting bookmark data:', submitData);
      
      if (bookmark) {
        await bookmarksAPI.update(bookmark.id, submitData);
      } else {
        await bookmarksAPI.create(submitData);
      }
      onSave();
    } catch (err) {
      console.error('Bookmark save error:', err);
      console.error('Error response:', err.response?.data);
      console.error('Error status:', err.response?.status);
      console.error('Request data:', err.config?.data);
      
      // Handle validation errors
      if (err.response?.status === 400) {
        const errorData = err.response.data;
        console.error('Validation errors:', errorData.errors);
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

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 dark:bg-opacity-70 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto mx-5 sm:mx-0">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-100">
            {bookmark ? 'Edit Bookmark' : 'New Bookmark'}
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
            <label htmlFor="url" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              URL *
            </label>
            <input
              type="url"
              id="url"
              name="url"
              value={formData.url}
              onChange={handleChange}
              required
              placeholder="https://example.com"
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 placeholder-gray-500 dark:placeholder-gray-400"
            />
            <p className="mt-1 text-xs" style={{ color: '#eab308' }}>
              http:// or https:// is required
            </p>
          </div>

          <IconPicker
            selectedIcon={formData.icon}
            onSelectIcon={(icon) => setFormData({ ...formData, icon })}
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
              rows="3"
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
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
                          const response = await categoriesAPI.create({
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
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    category_id: e.target.value ? parseInt(e.target.value) : null
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
              >
                <option value="">Uncategorized</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex space-x-2">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-2 bg-blue-600 dark:bg-blue-700 text-white rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 disabled:opacity-50 transition-colors"
            >
              {loading ? 'Saving...' : bookmark ? 'Update' : 'Create'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default BookmarkForm;

