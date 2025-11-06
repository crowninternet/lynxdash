import React, { useState, useEffect, useRef } from 'react';
import { useDrop } from 'react-dnd';
import CategorySidebar from './CategorySidebar';
import WeatherWidget from './WeatherWidget';
import BookmarkCard from './BookmarkCard';
import BookmarkForm from './BookmarkForm';
import UserSettings from './UserSettings';
import LoadingOverlay from './LoadingOverlay';
import { bookmarksAPI, categoriesAPI, userAPI } from '../services/api';

function Dashboard({ user, onLogout, onUserUpdate }) {
  const [bookmarks, setBookmarks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [editingBookmark, setEditingBookmark] = useState(null);
  const [currentUser, setCurrentUser] = useState(user);
  const [loading, setLoading] = useState(false); // Start as false - render immediately
  const [saving, setSaving] = useState(false);
  const [categoryLoading, setCategoryLoading] = useState(false);
  const profileLoadedRef = useRef(false);

  useEffect(() => {
    // Load data on mount - but don't block rendering
    // Use setTimeout to defer data loading slightly, allowing UI to render first
    const timer = setTimeout(() => {
      loadData();
    }, 0); // Defer to next tick, allowing React to render first
    
    return () => clearTimeout(timer);
  }, []); // Empty dependency array - only run once on mount

  useEffect(() => {
    // Update currentUser when user prop changes (e.g., after login)
    setCurrentUser(user);
    
    // If user doesn't have background_image (e.g., loaded from localStorage),
    // load the full profile to get background_image
    if (user && !user.background_image) {
      console.log('[Dashboard] User missing background_image, loading profile...');
      loadUserProfile();
    }
  }, [user]); // Run when user prop changes

  const loadUserProfile = async () => {
    try {
      const response = await userAPI.getProfile();
      // Update currentUser with full profile including background_image
      setCurrentUser(response.data);
      // Don't call onUserUpdate here to avoid infinite loop
      // The parent component already has the user data from login
    } catch (error) {
      console.error('Error loading user profile:', error);
      // Don't fail silently - if it's an auth error, let loadData handle it
    }
  };

  const handleUserUpdate = (updatedUser) => {
    setCurrentUser(updatedUser);
    if (onUserUpdate) {
      onUserUpdate(updatedUser);
    }
  };

  const loadData = async () => {
    // Don't set loading to true - render UI immediately
    // This allows the Dashboard to appear instantly while data loads in background
    const startTime = performance.now();
    console.log('[Dashboard] Starting data load at', startTime);
    
    try {
      // Load bookmarks and categories in parallel
      const bookmarksStart = performance.now();
      const categoriesStart = performance.now();
      
      const [bookmarksRes, categoriesRes] = await Promise.all([
        bookmarksAPI.getAll().then(res => {
          console.log('[Dashboard] Bookmarks loaded in', performance.now() - bookmarksStart, 'ms');
          return res;
        }),
        categoriesAPI.getAll().then(res => {
          console.log('[Dashboard] Categories loaded in', performance.now() - categoriesStart, 'ms');
          return res;
        })
      ]);
      
      // Update state immediately as data arrives (progressive loading)
      setBookmarks(bookmarksRes.data);
      setCategories(categoriesRes.data);
      console.log('[Dashboard] Initial data loaded in', performance.now() - startTime, 'ms');
      
      /**
       * Performance Optimization: Skip profile load on initial mount
       * 
       * The profile endpoint was taking 7+ seconds due to network/proxy SSL overhead.
       * Since login already returns all necessary user data (dark_mode, background_image, etc.),
       * we skip the profile load entirely on Dashboard mount.
       * 
       * This saves 7+ seconds on initial load without losing any functionality.
       * Profile will still be loaded when needed (e.g., after background image upload).
       * 
       * See: /api/auth/login endpoint returns full user object including:
       * - dark_mode
       * - background_image
       * - background_opacity
       * - username, email, id
       */
      console.log('[Dashboard] Skipping profile load - using user data from login');
    } catch (error) {
      console.error('[Dashboard] Error loading data:', error);
      if (error.response?.status === 401 || error.response?.status === 403) {
        // Session expired, redirect to login
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('user');
        window.location.href = '/login';
      }
    }
    console.log('[Dashboard] Total load time:', performance.now() - startTime, 'ms');
  };

  const handleCategorySelect = (categoryId) => {
    setSelectedCategory(categoryId);
    setSearchQuery('');
    // No API call needed - filtering is done client-side via filteredBookmarks
  };

  const handleSearch = async (query) => {
    setSearchQuery(query);
    if (query.trim()) {
      // For small datasets, filter client-side for instant results
      // Only use API search for longer queries or if we want server-side search
      if (bookmarks.length < 50) {
        // Client-side search - instant, no loading needed
        return;
      }
      // For larger datasets, use API search
      setCategoryLoading(true);
      try {
        const response = await bookmarksAPI.search(query);
        setBookmarks(response.data);
      } catch (error) {
        console.error('Error searching:', error);
      } finally {
        setCategoryLoading(false);
      }
    } else {
      handleCategorySelect(selectedCategory);
    }
  };

  const handleBookmarkCreated = async () => {
    setShowForm(false);
    setSaving(true);
    try {
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleBookmarkUpdated = async () => {
    setEditingBookmark(null);
    setShowForm(false);
    setSaving(true);
    try {
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleBookmarkDeleted = async (id) => {
    try {
      await bookmarksAPI.delete(id);
      loadData();
    } catch (error) {
      console.error('Error deleting bookmark:', error);
    }
  };

  const handleEditBookmark = (bookmark) => {
    setEditingBookmark(bookmark);
    setShowForm(true);
  };

  const [draggedBookmark, setDraggedBookmark] = useState(null);

  const filteredBookmarks = searchQuery
    ? bookmarks.filter(b => 
        b.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        b.url.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (b.description && b.description.toLowerCase().includes(searchQuery.toLowerCase()))
      )
    : bookmarks.filter(b => !selectedCategory || b.category_id === selectedCategory);

  const [{ isOver }, drop] = useDrop({
    accept: 'bookmark',
    drop: async (item, monitor) => {
      const didDrop = monitor.didDrop();
      if (didDrop) {
        return; // Already handled by a nested drop target
      }

      // Handle category change
      if (item.category_id !== selectedCategory) {
        try {
          await bookmarksAPI.update(item.id, { category_id: selectedCategory });
          loadData();
        } catch (error) {
          console.error('Error moving bookmark:', error);
        }
      } else if (draggedBookmark && draggedBookmark.originalIndex !== draggedBookmark.currentIndex) {
        // Handle reordering within the same category
        await handleBookmarkReorder(draggedBookmark.originalIndex, draggedBookmark.currentIndex);
        setDraggedBookmark(null);
      }
    },
    collect: (monitor) => ({
      isOver: monitor.isOver()
    })
  });

  const handleBookmarkReorder = async (dragIndex, hoverIndex) => {
    if (dragIndex === hoverIndex) return;

    const newBookmarks = [...filteredBookmarks];
    const draggedBookmark = newBookmarks[dragIndex];
    
    // Remove dragged item
    newBookmarks.splice(dragIndex, 1);
    // Insert at new position
    newBookmarks.splice(hoverIndex, 0, draggedBookmark);

    // Update order_index for all bookmarks that were reordered
    // Only update order_index for bookmarks that were manually positioned
    const reorderedBookmarks = newBookmarks.map((bookmark, index) => ({
      id: bookmark.id,
      order_index: index + 1, // Start from 1 for manually ordered items
      user_id: currentUser.id
    }));

    try {
      await bookmarksAPI.reorder(reorderedBookmarks);
      // Reload data to get the updated order
      await loadData();
    } catch (error) {
      console.error('Error reordering bookmarks:', error);
      // Reload on error to restore original order
      loadData();
    }
  };

  const handleBookmarkDragStart = (originalIndex) => {
    setDraggedBookmark({ originalIndex, currentIndex: originalIndex });
  };

  const handleBookmarkHover = (hoverIndex) => {
    // Update current hover position for visual feedback
    if (draggedBookmark && draggedBookmark.currentIndex !== hoverIndex) {
      setDraggedBookmark({ ...draggedBookmark, currentIndex: hoverIndex });
    }
  };

  // Don't block entire UI - render immediately and show loading states per section
  // This provides instant feedback and better perceived performance

  return (
    <>
      {saving && <LoadingOverlay message="Saving changes..." />}
      <div className="flex h-screen bg-gray-50 dark:bg-gray-900">
      <CategorySidebar
        categories={categories}
        selectedCategory={selectedCategory}
        onSelectCategory={handleCategorySelect}
        onCategoryCreated={loadData}
        onCategoryUpdated={loadData}
        onCategoryDeleted={loadData}
      />

      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="bg-white dark:bg-gray-800 shadow-sm border-b border-gray-200 dark:border-gray-700">
          <div className="px-6 py-4 flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100">Dashy</h1>
              <WeatherWidget />
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-gray-600 dark:text-gray-300">Welcome, {currentUser.username}</span>
              <button
                onClick={() => {
                  // Optimistic logout - clear UI immediately for instant feedback
                  setSaving(true);
                  // Call onLogout immediately to update parent state
                  onLogout();
                  // Clear storage after small delay for visual feedback
                  setTimeout(() => {
                    localStorage.removeItem('user');
                    localStorage.removeItem('accessToken');
                    localStorage.removeItem('refreshToken');
                    setSaving(false);
                    // Navigation happens automatically via App.jsx routing
                  }, 100);
                }}
                className="px-4 py-2 text-sm bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors disabled:opacity-50"
                disabled={saving}
              >
                {saving ? 'Logging out...' : 'Logout'}
              </button>
            </div>
          </div>
        </header>

        <main 
          className="flex-1 overflow-y-auto p-6 relative"
          style={{
            backgroundImage: currentUser?.background_image 
              ? (() => {
                  const bgImg = currentUser.background_image;
                  // Check if it's base64 data
                  if (bgImg.startsWith('data:image/')) {
                    // Use base64 directly (for old data)
                    return `url(${bgImg})`;
                  }
                  // It's a file path - construct proper URL
                  if (bgImg.startsWith('http')) {
                    return `url(${bgImg})`;
                  }
                  // Relative path - ensure it starts with /
                  const path = bgImg.startsWith('/') ? bgImg : `/${bgImg}`;
                  return `url(${path})`;
                })()
              : undefined,
            backgroundSize: 'cover',
            backgroundPosition: 'center center',
            backgroundRepeat: 'no-repeat',
            backgroundColor: currentUser?.dark_mode ? 'rgb(17, 24, 39)' : 'rgb(249, 250, 251)',
            backgroundBlendMode: 'normal'
          }}
        >
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: currentUser?.background_image 
                ? (currentUser.dark_mode 
                    ? `rgba(17, 24, 39, ${1 - (currentUser.background_opacity || 10) / 100})` 
                    : `rgba(249, 250, 251, ${1 - (currentUser.background_opacity || 10) / 100})`)
                : 'transparent',
              pointerEvents: 'none',
              zIndex: 0
            }}
          />
          <div
            style={{
              position: 'relative',
              zIndex: 1,
              padding: '1.5rem'
            }}
            className="-m-6"
          >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-semibold text-gray-700 dark:text-gray-200">
              {searchQuery
                ? `Search Results: "${searchQuery}"`
                : selectedCategory
                ? categories.find(c => c.id === selectedCategory)?.name || 'Bookmarks'
                : 'All Bookmarks'}
            </h2>
            <button
              onClick={() => {
                setEditingBookmark(null);
                setShowForm(true);
              }}
              className="px-4 py-2 bg-blue-600 dark:bg-blue-700 text-white rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors"
            >
              Add Bookmark
            </button>
          </div>

          <div
            ref={drop}
            className={`grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 ${
              isOver ? 'bg-blue-50' : ''
            }`}
          >
            {/* Show loading only if we have no bookmarks yet and are still loading */}
            {bookmarks.length === 0 && (loading || categoryLoading) ? (
              <div className="col-span-full text-center py-12">
                <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-gray-300 dark:border-gray-600 border-t-blue-600 dark:border-t-blue-500 mb-4"></div>
                <p className="text-gray-500 dark:text-gray-400">Loading bookmarks...</p>
              </div>
            ) : filteredBookmarks.length === 0 ? (
              <div className="col-span-full text-center py-12 text-gray-500 dark:text-gray-400">
                {searchQuery ? 'No bookmarks found' : 'No bookmarks yet. Add one to get started!'}
              </div>
            ) : (
              filteredBookmarks.map((bookmark, index) => (
                <BookmarkCard
                  key={bookmark.id}
                  bookmark={bookmark}
                  index={index}
                  onEdit={handleEditBookmark}
                  onDelete={handleBookmarkDeleted}
                  onDragStart={handleBookmarkDragStart}
                  onHover={handleBookmarkHover}
                />
              ))
            )}
          </div>
          </div>
        </main>
      </div>

      {showForm && (
        <BookmarkForm
          bookmark={editingBookmark}
          categories={categories}
          onClose={() => {
            setShowForm(false);
            setEditingBookmark(null);
          }}
          onSave={editingBookmark ? handleBookmarkUpdated : handleBookmarkCreated}
        />
      )}

      {showSettings && (
        <UserSettings
          user={currentUser}
          onClose={() => setShowSettings(false)}
          onUpdate={handleUserUpdate}
        />
      )}

      {/* Settings gear icon in bottom left */}
      <button
        onClick={() => setShowSettings(true)}
        className="fixed bottom-6 left-6 w-12 h-12 bg-blue-600 dark:bg-blue-700 text-white rounded-full shadow-lg hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors flex items-center justify-center z-40"
        title="User Settings"
      >
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      </button>
      </div>
    </>
  );
}

export default Dashboard;

