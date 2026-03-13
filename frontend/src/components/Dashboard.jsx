import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useDrop } from 'react-dnd';
import { useNavigate } from 'react-router-dom';
import CategorySidebar from './CategorySidebar';
import WeatherWidget from './WeatherWidget';
import BookmarkCard from './BookmarkCard';
import BookmarkForm from './BookmarkForm';
import UserSettings from './UserSettings';
import LoadingOverlay from './LoadingOverlay';
import ChatInviteModal from './ChatInviteModal';
import { bookmarksAPI, categoriesAPI, userAPI, chatsAPI } from '../services/api';
import lynxLogoWhite from '../lynx-white.svg';
import lynxLogo from '../lynx.svg';

function Dashboard({ user, onLogout, onUserUpdate }) {
  const navigate = useNavigate();
  const [bookmarks, setBookmarks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showChatInvite, setShowChatInvite] = useState(false);
  const [editingBookmark, setEditingBookmark] = useState(null);
  const [currentUser, setCurrentUser] = useState(user);
  const [pendingChatInvitations, setPendingChatInvitations] = useState([]);
  const [loading, setLoading] = useState(false); // Start as false - render immediately
  const [saving, setSaving] = useState(false);
  const [categoryLoading, setCategoryLoading] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const profileLoadedRef = useRef(false);
  const drawerRef = useRef(null);
  const touchStartX = useRef(0);
  const touchStartY = useRef(0);
  const overlayRef = useRef(null);
  const contentRef = useRef(null);
  // Use state instead of ref so it triggers re-renders and useMemo updates
  // Track if we should use cache-busting timestamp (only when image was recently updated)
  const [backgroundImageTimestamp, setBackgroundImageTimestamp] = useState(() => {
    // Initialize from sessionStorage synchronously on mount
    if (typeof window !== 'undefined' && user?.background_image) {
      const cachedPath = sessionStorage.getItem('bgImagePath');
      const cachedTimestamp = sessionStorage.getItem('bgImageTimestamp');
      // Only use cached timestamp if path matches and timestamp exists (image was recently updated)
      if (cachedPath === user.background_image && cachedTimestamp) {
        return parseInt(cachedTimestamp);
      }
    }
    return null;
  });
  const [backgroundImageError, setBackgroundImageError] = useState(false);

  useEffect(() => {
    // Load data on mount - but don't block rendering
    // Use setTimeout to defer data loading slightly, allowing UI to render first
    const timer = setTimeout(() => {
      loadData();
    }, 0); // Defer to next tick, allowing UI to render first
    
    return () => clearTimeout(timer);
  }, []); // Empty dependency array - only run once on mount

  useEffect(() => {
    // Update currentUser when user prop changes (e.g., after login)
    console.log('[Dashboard] User prop changed:', user?.id, user?.username);
    setCurrentUser(user);
    
    // Always load the full profile on mount to ensure we have latest data including zip_code
    // This ensures zip_code and other settings are always up-to-date
    if (user) {
      loadUserProfile();
    }
  }, [user]); // Run when user prop changes

  // Check for pending chat invitations - define before useEffects that use it
  const checkPendingInvitations = useCallback(async () => {
    try {
      console.log('[Dashboard] ===== Checking for pending chat invitations =====');
      console.log('[Dashboard] Current user ID:', user?.id || currentUser?.id);
      const response = await chatsAPI.getPendingInvitations();
      console.log('[Dashboard] Full response object:', response);
      console.log('[Dashboard] Response status:', response?.status);
      console.log('[Dashboard] Response data:', JSON.stringify(response?.data, null, 2));
      const invitations = response?.data?.invitations || [];
      console.log('[Dashboard] ===== Found', invitations.length, 'pending invitation(s) =====');
      if (invitations.length > 0) {
        console.log('[Dashboard] Invitations:', invitations);
      }
      setPendingChatInvitations(invitations);
      console.log('[Dashboard] State updated with', invitations.length, 'invitation(s)');
    } catch (error) {
      console.error('[Dashboard] ===== ERROR checking pending chat invitations =====');
      console.error('[Dashboard] Error object:', error);
      console.error('[Dashboard] Error message:', error.message);
      console.error('[Dashboard] Error response:', error.response?.data);
      console.error('[Dashboard] Error status:', error.response?.status);
      setPendingChatInvitations([]);
    }
  }, [user?.id, currentUser?.id]);

  // Debug: Log state changes for pending invitations
  useEffect(() => {
    console.log('[Dashboard] Pending invitations state changed:', pendingChatInvitations?.length || 0, 'items');
    if (pendingChatInvitations && pendingChatInvitations.length > 0) {
      console.log('[Dashboard] Badge should be visible with', pendingChatInvitations.length, 'invitation(s)');
    }
  }, [pendingChatInvitations]);

  // Check for pending invitations when user prop changes (most reliable)
  useEffect(() => {
    console.log('[Dashboard] useEffect triggered for user.id change, user?.id:', user?.id);
    if (user?.id) {
      console.log('[Dashboard] User prop detected (ID:', user.id, '), checking pending invitations');
      // Check immediately
      checkPendingInvitations();
      // Also check after a small delay to ensure state is fully set
      const timer = setTimeout(() => {
        console.log('[Dashboard] Delayed check (user prop change)');
        checkPendingInvitations();
      }, 300);
      return () => clearTimeout(timer);
    } else {
      console.log('[Dashboard] No user.id found, skipping check');
    }
  }, [user?.id, checkPendingInvitations]);

  // Check for pending invitations when component mounts, when currentUser changes, and when window regains focus
  useEffect(() => {
    console.log('[Dashboard] useEffect for pending invitations check - currentUser:', currentUser?.id);
    if (currentUser?.id) {
      console.log('[Dashboard] currentUser exists (ID:', currentUser.id, '), calling checkPendingInvitations');
      // Check immediately
      checkPendingInvitations();
      
      // Also check after a short delay to catch any timing issues
      const delayTimer = setTimeout(() => {
        console.log('[Dashboard] Delayed check for pending invitations');
        checkPendingInvitations();
      }, 500);
      
      // Refresh pending invitations when window regains focus (user returns to tab)
      const handleFocus = () => {
        console.log('[Dashboard] Window focus - checking pending invitations');
        checkPendingInvitations();
      };
      
      window.addEventListener('focus', handleFocus);
      return () => {
        clearTimeout(delayTimer);
        window.removeEventListener('focus', handleFocus);
      };
    } else {
      console.log('[Dashboard] currentUser is null/undefined, skipping pending invitations check');
    }
  }, [currentUser?.id, checkPendingInvitations]);

  // Reload user profile when settings modal closes to ensure zip_code is updated
  useEffect(() => {
    if (!showSettings) {
      // Settings modal just closed - reload profile to get latest zip_code and other updates
      loadUserProfile();
    }
  }, [showSettings]);

  // Store background image path in sessionStorage to track when image changes
  // Only use timestamp for cache busting when image was recently updated
  useEffect(() => {
    if (currentUser?.background_image) {
      const cachedPath = sessionStorage.getItem('bgImagePath');
      
      if (currentUser?.background_image_updated_at) {
        // Image was recently updated - cache the timestamp and path
        setBackgroundImageTimestamp(currentUser.background_image_updated_at);
        sessionStorage.setItem('bgImageTimestamp', currentUser.background_image_updated_at.toString());
        sessionStorage.setItem('bgImagePath', currentUser.background_image);
      } else {
        // No update timestamp - check if this is the same image from cache
        if (cachedPath === currentUser.background_image) {
          // Same image - clear timestamp state so we use path without timestamp
          setBackgroundImageTimestamp(null);
        } else {
          // Different image or first load - cache the path but don't set timestamp
          sessionStorage.setItem('bgImagePath', currentUser.background_image);
          setBackgroundImageTimestamp(null);
        }
      }
    } else {
      // Reset state when no background image
      setBackgroundImageTimestamp(null);
      sessionStorage.removeItem('bgImageTimestamp');
      sessionStorage.removeItem('bgImagePath');
    }
  }, [currentUser?.background_image, currentUser?.background_image_updated_at]);

  // Update overlay height to match content height
  useEffect(() => {
    const updateOverlayHeight = () => {
      if (overlayRef.current && contentRef.current) {
        overlayRef.current.style.height = `${contentRef.current.scrollHeight}px`;
      }
    };

    updateOverlayHeight();
    
    // Update on window resize and scroll
    window.addEventListener('resize', updateOverlayHeight);
    
    // Use MutationObserver to watch for content changes
    if (contentRef.current) {
      const observer = new MutationObserver(updateOverlayHeight);
      observer.observe(contentRef.current, { 
        childList: true, 
        subtree: true,
        attributes: true,
        attributeFilter: ['style', 'class']
      });
      
      return () => {
        window.removeEventListener('resize', updateOverlayHeight);
        observer.disconnect();
      };
    }
  }, [bookmarks, categories, searchQuery, selectedCategory]);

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
    // Merge with existing user state to preserve all fields
    // Add timestamp to force image refresh when background_image changes
    // Bust cache when background image changes
    const newTimestamp = Date.now();
    const imageChanged = updatedUser.background_image && 
                         updatedUser.background_image !== currentUser?.background_image;
    
    if (imageChanged) {
      // Clear cache when image changes to force reload
      sessionStorage.removeItem('bgImageTimestamp');
      sessionStorage.removeItem('bgImagePath');
    }
    
    console.log('[Dashboard] handleUserUpdate called with zip_code:', updatedUser.zip_code);
    
    const updatedUserWithTimestamp = {
      ...currentUser,
      ...updatedUser,
      background_image_updated_at: imageChanged ? newTimestamp : (updatedUser.background_image_updated_at || newTimestamp)
    };
    setCurrentUser(updatedUserWithTimestamp);
    console.log('[Dashboard] Updated currentUser, new zip_code:', updatedUserWithTimestamp.zip_code);
    
    // Reload full profile to ensure we have latest data including zip_code
    loadUserProfile();
    
    if (onUserUpdate) {
      onUserUpdate(updatedUserWithTimestamp);
    }
  };

  const loadData = async () => {
    // Don't set loading to true - render UI immediately
    // This allows the Dashboard to appear instantly while data loads in background
    try {
      // Always load user profile first to ensure we have latest zip_code and other settings
      // This is critical for weather widget to use correct zip code
      await loadUserProfile();
      
      // Load bookmarks and categories in parallel
      const [bookmarksRes, categoriesRes] = await Promise.all([
        bookmarksAPI.getAll(),
        categoriesAPI.getAll()
      ]);
      
      // Sort categories by order_index, then alphabetically
      const sortedCategories = [...categoriesRes.data].sort((a, b) => {
        const aOrder = a.order_index != null ? a.order_index : Infinity;
        const bOrder = b.order_index != null ? b.order_index : Infinity;
        if (aOrder !== bOrder) {
          return aOrder - bOrder;
        }
        return (a.name || '').localeCompare(b.name || '');
      });
      
      // Update state immediately as data arrives (progressive loading)
      setBookmarks(bookmarksRes.data);
      setCategories(sortedCategories);
      
      // Set first category as default if no category is selected and categories exist
      // This ensures the first category is selected on initial load
      if (selectedCategory === null && sortedCategories.length > 0) {
        setSelectedCategory(sortedCategories[0].id);
      }
      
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
    } catch (error) {
      console.error('[Dashboard] Error loading data:', error);
      if (error.response?.status === 401 || error.response?.status === 403) {
        // Session expired, redirect to login
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('user');
        window.location.href = '/';
      }
    }
  };

  const handleCategorySelect = (categoryId) => {
    setSelectedCategory(categoryId);
    setSearchQuery('');
    // Close mobile menu after selection
    setMobileMenuOpen(false);
    // No API call needed - filtering is done client-side via filteredBookmarks
  };

  // Touch gesture handlers for swipe to open/close drawer
  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchMove = (e) => {
    if (!drawerRef.current) return;
    
    const touchX = e.touches[0].clientX;
    const touchY = e.touches[0].clientY;
    const deltaX = touchX - touchStartX.current;
    const deltaY = touchY - touchStartY.current;
    
    // Only handle horizontal swipes (more horizontal than vertical)
    if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 10) {
      const drawer = drawerRef.current;
      
      if (deltaX > 0 && !mobileMenuOpen && touchStartX.current < 20) {
        // Swiping right from left edge - open drawer
        drawer.style.transform = `translateX(${Math.min(deltaX, 280)}px)`;
      } else if (deltaX < 0 && mobileMenuOpen) {
        // Swiping left - close drawer
        const currentTranslate = mobileMenuOpen ? 0 : -280;
        drawer.style.transform = `translateX(${Math.max(currentTranslate + deltaX, -280)}px)`;
      }
    }
  };

  const handleTouchEnd = (e) => {
    if (!drawerRef.current) return;
    
    const touchX = e.changedTouches[0].clientX;
    const deltaX = touchX - touchStartX.current;
    const drawer = drawerRef.current;
    
    // Reset transform
    drawer.style.transform = '';
    
    // Open/close based on swipe distance
    if (deltaX > 100 && !mobileMenuOpen && touchStartX.current < 20) {
      setMobileMenuOpen(true);
    } else if (deltaX < -100 && mobileMenuOpen) {
      setMobileMenuOpen(false);
    }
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

  const handleToggleFavorite = async (id, isFavorite) => {
    try {
      await bookmarksAPI.toggleFavorite(id, isFavorite);
      // Reload data to ensure state is in sync with server
      await loadData();
    } catch (error) {
      console.error('Error toggling favorite:', error);
      // Reload data on error to sync with server
      loadData();
    }
  };

  const [draggedBookmark, setDraggedBookmark] = useState(null);

  const filteredBookmarks = (searchQuery
    ? bookmarks.filter(b => 
        b.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        b.url.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (b.description && b.description.toLowerCase().includes(searchQuery.toLowerCase()))
      )
    : selectedCategory === 'favorites'
    ? bookmarks.filter(b => b.is_favorite === 1 || b.is_favorite === true)
    : bookmarks.filter(b => !selectedCategory || b.category_id === selectedCategory)
  ).sort((a, b) => {
    // First, sort by order_index if both have it (manual ordering takes precedence)
    // Bookmarks with order_index NULL or 0 should sort alphabetically
    // Bookmarks with order_index > 0 should be sorted by order_index first
    const aOrder = a.order_index && a.order_index > 0 ? a.order_index : null;
    const bOrder = b.order_index && b.order_index > 0 ? b.order_index : null;
    
    if (aOrder != null && bOrder != null) {
      return aOrder - bOrder;
    }
    // If only one has order_index, prioritize it
    if (aOrder != null) return -1;
    if (bOrder != null) return 1;
    // Otherwise, sort alphabetically by title (case-insensitive)
    const titleA = (a.title || '').toLowerCase();
    const titleB = (b.title || '').toLowerCase();
    return titleA.localeCompare(titleB);
  });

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
      <div 
        className="flex h-screen bg-gray-50 dark:bg-gray-900"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
      {/* Desktop Sidebar - hidden on mobile */}
      <div className="hidden md:block h-full">
        <CategorySidebar
          categories={categories}
          selectedCategory={selectedCategory}
          onSelectCategory={handleCategorySelect}
          onCategoryCreated={loadData}
          onCategoryUpdated={loadData}
          onCategoryDeleted={loadData}
          onCategoryReordered={loadData}
          hasFavorites={bookmarks.some(b => b.is_favorite === 1 || b.is_favorite === true)}
        />
      </div>

      {/* Mobile Drawer - slides in from left */}
      <div
        ref={drawerRef}
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 transform transition-transform duration-300 ease-in-out md:hidden ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <CategorySidebar
          categories={categories}
          selectedCategory={selectedCategory}
          onSelectCategory={handleCategorySelect}
          onCategoryCreated={loadData}
          onCategoryUpdated={loadData}
          onCategoryDeleted={loadData}
          onCategoryReordered={loadData}
          hasFavorites={bookmarks.some(b => b.is_favorite === 1 || b.is_favorite === true)}
        />
      </div>

      {/* Mobile overlay backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-40 md:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="bg-white dark:bg-gray-800 shadow-sm border-b border-gray-200 dark:border-gray-700 relative">
          <div className="px-2 sm:px-4 md:px-6 py-4 flex items-center gap-2 relative">
            {/* Left side - can shrink */}
            <div className="flex items-center gap-2 min-w-0 flex-1">
              {/* Mobile hamburger menu button */}
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="md:hidden p-2 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors flex-shrink-0"
                aria-label="Toggle menu"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  {mobileMenuOpen ? (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  ) : (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                  )}
                </svg>
              </button>
              <button
                onClick={() => {
                  window.location.href = '/';
                }}
                className="flex-shrink-0 hover:opacity-80 transition-opacity"
                title="Go to home page"
                aria-label="Go to home page"
              >
                <img src={lynxLogo} alt="Lynx" className="h-[40px] sm:h-[50px] w-auto dark:hidden" />
                <img src={lynxLogoWhite} alt="Lynx" className="h-[40px] sm:h-[50px] w-auto hidden dark:block" />
              </button>
              <div className="hidden sm:block min-w-0">
                <WeatherWidget zipCode={currentUser?.zip_code} />
              </div>
            </div>
            {/* Right side - always visible, never shrinks */}
            <div className="flex items-center gap-1 sm:gap-2 md:gap-4 flex-shrink-0">
              {/* Chat invite button */}
              <button
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  console.log('[Dashboard] ===== CHAT ICON CLICKED =====');
                  console.log('[Dashboard] Pending invitations:', pendingChatInvitations);
                  console.log('[Dashboard] Navigating to /chat');
                  // Always navigate to /chat screen (users can invite from there)
                  navigate('/chat');
                }}
                className="p-2 text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors flex-shrink-0 relative z-10"
                title={pendingChatInvitations.length > 0 ? `${pendingChatInvitations.length} pending invitation(s)` : "Chat"}
                aria-label={pendingChatInvitations.length > 0 ? `${pendingChatInvitations.length} pending invitation(s)` : "Chat"}
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
                {/* Red badge indicator for pending invitations */}
                {pendingChatInvitations && pendingChatInvitations.length > 0 && (
                  <span 
                    className="absolute top-0 right-0 block h-6 w-6 rounded-full bg-red-600 border-2 border-white dark:border-gray-900 z-50 flex items-center justify-center shadow-xl animate-pulse" 
                    title={`${pendingChatInvitations.length} pending invitation(s)`}
                    style={{ 
                      minWidth: '24px', 
                      minHeight: '24px',
                      transform: 'translate(30%, -30%)',
                      fontSize: '11px',
                      lineHeight: '1'
                    }}
                  >
                    <span className="text-white font-extrabold leading-none">{pendingChatInvitations.length}</span>
                  </span>
                )}
              </button>
              {/* Mobile gear icon - visible on small screens only */}
              <button
                onClick={() => setShowSettings(true)}
                className="flex sm:hidden p-2 text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors flex-shrink-0 relative z-10 items-center justify-center"
                title="User Settings"
                aria-label="User Settings"
                style={{ minWidth: '2.5rem', minHeight: '2.5rem' }}
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </button>
              {/* Desktop settings button with text - visible on sm and larger screens */}
              <button
                onClick={() => setShowSettings(true)}
                className="hidden sm:flex items-center space-x-1.5 text-sm md:text-base text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer font-medium flex-shrink-0"
                title="User Settings"
              >
                <span>Welcome, {currentUser.username}</span>
                <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </button>
              <button
                onClick={async () => {
                  // Optimistic logout - clear UI immediately for instant feedback
                  setSaving(true);
                  
                  // Call logout API to terminate chat sessions
                  try {
                    const { authAPI } = await import('../services/api.js');
                    await authAPI.logout();
                  } catch (error) {
                    console.error('Error calling logout API:', error);
                    // Continue with logout even if API call fails
                  }
                  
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
                className="px-2 sm:px-3 md:px-4 py-2 text-xs md:text-sm bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors disabled:opacity-50 flex-shrink-0 whitespace-nowrap"
                disabled={saving}
              >
                {saving ? 'Logging out...' : 'Logout'}
              </button>
            </div>
          </div>
          {/* Mobile weather widget - shown below header on small screens */}
          <div className="sm:hidden px-4 pb-2">
            <WeatherWidget zipCode={currentUser?.zip_code} />
          </div>
        </header>

        <main 
          className="flex-1 overflow-y-auto p-6 relative"
          style={useMemo(() => {
            const getBackgroundImageUrl = () => {
              // Don't show background if there was an error loading it
              if (backgroundImageError) return undefined;
              
              if (!currentUser?.background_image) return undefined;
              
              const bgImg = currentUser.background_image;
              // Skip if it's base64 (shouldn't happen, but safety check)
              if (bgImg.startsWith('data:image/')) {
                return undefined;
              }
              // Always use URL reference - never base64
              // If it's already a full URL, use it directly
              if (bgImg.startsWith('http://') || bgImg.startsWith('https://')) {
                return `url(${bgImg})`;
              }
              // Use relative path - images are served from /uploads/images/ on the same domain
              // Ensure path is valid and starts with /
              if (!bgImg || bgImg.trim() === '') {
                return undefined;
              }
              // Clean and validate the path
              const cleanPath = bgImg.trim();
              if (cleanPath.length < 3) {
                return undefined;
              }
              const path = cleanPath.startsWith('/') ? cleanPath : `/${cleanPath}`;
              // Ensure path doesn't contain invalid characters
              if (path.includes(' ') || path.includes('\n') || path.includes('\r')) {
                return undefined;
              }
              // Use relative path - only append timestamp if image was recently updated
              // For cached images (when switching dashboards), use path without timestamp to leverage browser cache
              if (currentUser?.background_image_updated_at) {
                // Image was recently updated, use timestamp for cache busting
                const timestamp = currentUser.background_image_updated_at;
                const separator = path.includes('?') ? '&' : '?';
                const imageUrl = `${path}${separator}_t=${timestamp}`;
                return `url(${imageUrl})`;
              } else if (backgroundImageTimestamp) {
                // Using cached timestamp - don't append to URL to allow browser cache
                // The browser will use its cache since the URL is identical
                return `url(${path})`;
              } else {
                // Fallback: use path without timestamp
                return `url(${path})`;
              }
            };

            return {
              backgroundImage: getBackgroundImageUrl(),
              backgroundSize: 'cover',
              backgroundPosition: 'top left',
              backgroundRepeat: 'no-repeat',
              backgroundAttachment: 'scroll',
              backgroundColor: currentUser?.dark_mode ? 'rgb(17, 24, 39)' : 'rgb(249, 250, 251)',
              backgroundBlendMode: 'normal'
            };
          }, [currentUser?.background_image, currentUser?.background_image_updated_at, currentUser?.dark_mode, backgroundImageTimestamp, backgroundImageError])}
        >
          {/* Hidden image element to detect load errors */}
          {currentUser?.background_image && !backgroundImageError && !currentUser.background_image.startsWith('data:image/') && (
            <img
              src={(() => {
                const bgImg = currentUser.background_image;
                if (bgImg.startsWith('http://') || bgImg.startsWith('https://')) {
                  return bgImg;
                }
                const path = bgImg.startsWith('/') ? bgImg : `/${bgImg}`;
                if (currentUser?.background_image_updated_at) {
                  const timestamp = currentUser.background_image_updated_at;
                  const separator = path.includes('?') ? '&' : '?';
                  return `${path}${separator}_t=${timestamp}`;
                }
                return path;
              })()}
              alt=""
              style={{ position: 'absolute', width: 0, height: 0, opacity: 0, pointerEvents: 'none' }}
              onError={() => {
                console.warn('[Dashboard] Background image failed to load:', currentUser.background_image);
                setBackgroundImageError(true);
              }}
              onLoad={() => {
                setBackgroundImageError(false);
              }}
            />
          )}
          {/* Wrapper to ensure overlay matches full scrollable content height */}
          <div className="relative -m-6">
            {/* Opacity overlay - covers only the bookmarks panel, spans full scrollable height */}
            <div
              ref={overlayRef}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                width: '100%',
                backgroundColor: currentUser?.background_image && !currentUser.background_image.startsWith('data:image/')
                  ? (currentUser.dark_mode 
                      ? `rgba(17, 24, 39, ${1 - (currentUser.background_opacity || 10) / 100})` 
                      : `rgba(249, 250, 251, ${1 - (currentUser.background_opacity || 10) / 100})`)
                  : 'transparent',
                pointerEvents: 'none',
                zIndex: 0
              }}
            />
            <div
              ref={contentRef}
              style={{
                position: 'relative',
                zIndex: 1,
                padding: '1.5rem',
                minHeight: 'calc(100vh - 4rem)'
              }}
            >
          <div className="mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <h2 className="text-lg md:text-xl font-semibold text-gray-700 dark:text-gray-200 truncate">
              {searchQuery
                ? `Search Results: "${searchQuery}"`
                : selectedCategory
                ? selectedCategory === 'favorites'
                ? 'Favorites'
                : categories.find(c => c.id === selectedCategory)?.name || 'Bookmarks'
                : 'All Bookmarks'}
            </h2>
            <button
              onClick={() => {
                setEditingBookmark(null);
                setShowForm(true);
              }}
              className="px-4 py-2 bg-blue-600 dark:bg-blue-700 text-white rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors text-sm md:text-base whitespace-nowrap"
            >
              Add Bookmark
            </button>
          </div>

          <div
            ref={drop}
            className={`grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 md:gap-4 ${
              isOver ? 'bg-blue-50 dark:bg-blue-900/20' : ''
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
              filteredBookmarks.map((bookmark, index) => {
                // Find the category for this bookmark to get its color
                const category = categories.find(c => c.id === bookmark.category_id);
                const categoryColor = category?.color || '#3B82F6'; // Default to blue if no category
                
                return (
                  <BookmarkCard
                    key={bookmark.id}
                    bookmark={bookmark}
                    index={index}
                    categoryColor={categoryColor}
                    onEdit={handleEditBookmark}
                    onFavorite={handleToggleFavorite}
                    onDelete={handleBookmarkDeleted}
                    onDragStart={handleBookmarkDragStart}
                    onHover={handleBookmarkHover}
                  />
                );
              })
            )}
          </div>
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
          onCategoryCreated={loadData}
        />
      )}

      {showSettings && (
        <UserSettings
          user={currentUser}
          onClose={() => setShowSettings(false)}
          onUpdate={handleUserUpdate}
        />
      )}
      {showChatInvite && (
        <ChatInviteModal
          onClose={() => setShowChatInvite(false)}
          onInviteSent={() => {
            setShowChatInvite(false);
            navigate('/chat');
          }}
        />
      )}
      </div>
    </>
  );
}

export default Dashboard;

