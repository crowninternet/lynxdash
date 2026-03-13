import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useDrop } from 'react-dnd';
import { useNavigate } from 'react-router-dom';
import NoteCategorySidebar from './NoteCategorySidebar';
import WeatherWidget from './WeatherWidget';
import NoteCard from './NoteCard';
import NoteForm from './NoteForm';
import NoteViewModal from './NoteViewModal';
import ShareNoteModal from './ShareNoteModal';
import UserSettings from './UserSettings';
import LoadingOverlay from './LoadingOverlay';
import ChatInviteModal from './ChatInviteModal';
import { notesAPI, noteCategoriesAPI, userAPI, noteAttachmentsAPI, chatsAPI } from '../services/api';
import lynxLogoWhite from '../lynx-white.svg';
import lynxLogo from '../lynx.svg';

function NotesDashboard({ user, onLogout, onUserUpdate }) {
  const navigate = useNavigate();
  const [notes, setNotes] = useState([]);
  const [allNotes, setAllNotes] = useState([]); // Store all notes for search
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showChatInvite, setShowChatInvite] = useState(false);
  const [editingNote, setEditingNote] = useState(null);
  const [viewingNote, setViewingNote] = useState(null);
  const [sharingNote, setSharingNote] = useState(null);
  const [currentUser, setCurrentUser] = useState(user);
  const [pendingChatInvitations, setPendingChatInvitations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [categoryLoading, setCategoryLoading] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notesWithAttachments, setNotesWithAttachments] = useState(new Set());
  const drawerRef = useRef(null);
  const touchStartX = useRef(0);
  const touchStartY = useRef(0);
  const overlayRef = useRef(null);
  const contentRef = useRef(null);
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
    const timer = setTimeout(() => {
      loadData();
    }, 0);
    
    return () => clearTimeout(timer);
  }, []);

  // Check for pending chat invitations
  const checkPendingInvitations = useCallback(async () => {
    try {
      console.log('[NotesDashboard] Checking for pending chat invitations...');
      const response = await chatsAPI.getPendingInvitations();
      console.log('[NotesDashboard] Pending invitations response:', response.data);
      const invitations = response.data.invitations || [];
      console.log('[NotesDashboard] Found', invitations.length, 'pending invitation(s)');
      setPendingChatInvitations(invitations);
    } catch (error) {
      console.error('[NotesDashboard] Error checking pending chat invitations:', error);
      setPendingChatInvitations([]);
    }
  }, []);

  useEffect(() => {
    setCurrentUser(user);
    
    if (user && !user.background_image) {
      loadUserProfile();
    }
  }, [user]);

  // Check for pending invitations when user changes
  useEffect(() => {
    if (user) {
      // Small delay to ensure user state is fully set
      const timer = setTimeout(() => {
        checkPendingInvitations();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [user, checkPendingInvitations]);

  // Check for pending invitations when component mounts and when window regains focus
  useEffect(() => {
    if (currentUser) {
      checkPendingInvitations();
      
      // Refresh pending invitations when window regains focus (user returns to tab)
      const handleFocus = () => {
        checkPendingInvitations();
      };
      
      window.addEventListener('focus', handleFocus);
      return () => {
        window.removeEventListener('focus', handleFocus);
      };
    }
  }, [currentUser, checkPendingInvitations]);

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

  // Reset error state when background image changes
  useEffect(() => {
    setBackgroundImageError(false);
  }, [currentUser?.background_image]);

  useEffect(() => {
    const updateOverlayHeight = () => {
      if (overlayRef.current && contentRef.current) {
        overlayRef.current.style.height = `${contentRef.current.scrollHeight}px`;
      }
    };

    updateOverlayHeight();
    
    window.addEventListener('resize', updateOverlayHeight);
    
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
  }, [notes, categories, searchQuery, selectedCategory]);

  const loadUserProfile = async () => {
    try {
      const response = await userAPI.getProfile();
      setCurrentUser(response.data);
    } catch (error) {
      console.error('Error loading user profile:', error);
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
    
    const updatedUserWithTimestamp = {
      ...currentUser,
      ...updatedUser,
      background_image_updated_at: imageChanged ? newTimestamp : (updatedUser.background_image_updated_at || newTimestamp)
    };
    setCurrentUser(updatedUserWithTimestamp);
    if (onUserUpdate) {
      onUserUpdate(updatedUserWithTimestamp);
    }
  };

  const checkNoteAttachments = async (notes) => {
    // Check which notes have attachments in parallel
    const attachmentChecks = notes.map(async (note) => {
      try {
        await noteAttachmentsAPI.getMetadata(note.id);
        return note.id;
      } catch (error) {
        // 404 means no attachment, which is fine
        if (error.response?.status !== 404) {
          console.error(`Error checking attachment for note ${note.id}:`, error);
        }
        return null;
      }
    });

    const results = await Promise.all(attachmentChecks);
    const notesWithAttachmentsSet = new Set(results.filter(id => id !== null));
    setNotesWithAttachments(notesWithAttachmentsSet);
  };

  const loadData = async () => {
    try {
      const [notesRes, categoriesRes] = await Promise.all([
        notesAPI.getAll(),
        noteCategoriesAPI.getAll()
      ]);
      
      const sortedCategories = [...categoriesRes.data].sort((a, b) => {
        const aOrder = a.order_index != null ? a.order_index : Infinity;
        const bOrder = b.order_index != null ? b.order_index : Infinity;
        if (aOrder !== bOrder) {
          return aOrder - bOrder;
        }
        return (a.name || '').localeCompare(b.name || '');
      });
      
      setNotes(notesRes.data);
      setAllNotes(notesRes.data); // Store all notes for search
      setCategories(sortedCategories);
      
      // Check which notes have attachments
      await checkNoteAttachments(notesRes.data);
      
      if (selectedCategory === null && sortedCategories.length > 0 && !searchQuery) {
        setSelectedCategory(sortedCategories[0].id);
      }
    } catch (error) {
      console.error('[NotesDashboard] Error loading data:', error);
      if (error.response?.status === 401 || error.response?.status === 403) {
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
    setMobileMenuOpen(false);
    // Reload data to get all notes for the selected category
    if (!categoryId) {
      loadData();
    }
  };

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
    
    if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 10) {
      const drawer = drawerRef.current;
      
      if (deltaX > 0 && !mobileMenuOpen && touchStartX.current < 20) {
        drawer.style.transform = `translateX(${Math.min(deltaX, 280)}px)`;
      } else if (deltaX < 0 && mobileMenuOpen) {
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
    
    drawer.style.transform = '';
    
    if (deltaX > 100 && !mobileMenuOpen && touchStartX.current < 20) {
      setMobileMenuOpen(true);
    } else if (deltaX < -100 && mobileMenuOpen) {
      setMobileMenuOpen(false);
    }
  };

  const handleSearch = async (query) => {
    setSearchQuery(query);
    if (query.trim()) {
      // Clear selected category when searching
      setSelectedCategory(null);
      // Always search all notes - use API search for better performance
      setCategoryLoading(true);
      try {
        const response = await notesAPI.search(query);
        // Axios wraps the response, so response.data is the array from backend
        const searchResults = response.data || [];
        setNotes(searchResults);
      } catch (error) {
        console.error('Error searching:', error);
        // Fallback to client-side search if API fails
        const searchLower = query.toLowerCase();
        // Use allNotes if available, otherwise use current notes array
        const notesToSearch = allNotes.length > 0 ? allNotes : notes;
        const filtered = notesToSearch.filter(n => 
          (n.title && n.title.toLowerCase().includes(searchLower)) ||
          (n.description && n.description.toLowerCase().includes(searchLower))
        );
        setNotes(filtered);
      } finally {
        setCategoryLoading(false);
      }
    } else {
      // Clear search and restore category view
      setSearchQuery('');
      // Restore all notes from stored copy
      setNotes(allNotes);
      // Reload data to ensure we have latest notes
      await loadData();
      // Restore category selection if none is selected
      if (categories.length > 0 && selectedCategory === null) {
        setSelectedCategory(categories[0].id);
      }
    }
  };

  const handleNoteCreated = async () => {
    setShowForm(false);
    setSaving(true);
    try {
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleNoteUpdated = async () => {
    setEditingNote(null);
    setShowForm(false);
    setSaving(true);
    try {
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleNoteDeleted = async (id) => {
    try {
      await notesAPI.delete(id);
      loadData();
    } catch (error) {
      console.error('Error deleting note:', error);
    }
  };

  const handleViewNote = (note) => {
    setViewingNote(note);
    setShowViewModal(true);
  };

  const handleEditNote = (note) => {
    setEditingNote(note);
    setShowForm(true);
  };

  const handleToggleFavorite = async (id, isFavorite) => {
    try {
      await notesAPI.toggleFavorite(id, isFavorite);
      // Reload data to ensure state is in sync with server
      await loadData();
    } catch (error) {
      console.error('Error toggling favorite:', error);
      // Reload data on error to sync with server
      loadData();
    }
  };

  const handleShareNote = (note) => {
    setSharingNote(note);
    setShowShareModal(true);
  };

  const [draggedNote, setDraggedNote] = useState(null);

  // When searching, notes array already contains filtered results from API
  // When not searching, filter by selected category
  const filteredNotes = (searchQuery
    ? notes // Notes are already filtered by search API
    : selectedCategory === 'favorites'
    ? notes.filter(n => n.is_favorite === 1 || n.is_favorite === true)
    : selectedCategory === 'files'
    ? notes.filter(n => notesWithAttachments.has(n.id))
    : notes.filter(n => !selectedCategory || n.category_id === selectedCategory)
  ).sort((a, b) => {
    const aOrder = a.order_index && a.order_index > 0 ? a.order_index : null;
    const bOrder = b.order_index && b.order_index > 0 ? b.order_index : null;
    
    if (aOrder != null && bOrder != null) {
      return aOrder - bOrder;
    }
    if (aOrder != null) return -1;
    if (bOrder != null) return 1;
    const titleA = (a.title || '').toLowerCase();
    const titleB = (b.title || '').toLowerCase();
    return titleA.localeCompare(titleB);
  });

  const [{ isOver }, drop] = useDrop({
    accept: 'note',
    drop: async (item, monitor) => {
      const didDrop = monitor.didDrop();
      if (didDrop) {
        return;
      }

      if (item.category_id !== selectedCategory) {
        try {
          await notesAPI.update(item.id, { category_id: selectedCategory });
          loadData();
        } catch (error) {
          console.error('Error moving note:', error);
        }
      } else if (draggedNote && draggedNote.originalIndex !== draggedNote.currentIndex) {
        await handleNoteReorder(draggedNote.originalIndex, draggedNote.currentIndex);
        setDraggedNote(null);
      }
    },
    collect: (monitor) => ({
      isOver: monitor.isOver()
    })
  });

  const handleNoteReorder = async (dragIndex, hoverIndex) => {
    if (dragIndex === hoverIndex) return;

    const newNotes = [...filteredNotes];
    const draggedNote = newNotes[dragIndex];
    
    newNotes.splice(dragIndex, 1);
    newNotes.splice(hoverIndex, 0, draggedNote);

    const reorderedNotes = newNotes.map((note, index) => ({
      id: note.id,
      order_index: index + 1,
      user_id: currentUser.id
    }));

    try {
      await notesAPI.reorder(reorderedNotes);
      await loadData();
    } catch (error) {
      console.error('Error reordering notes:', error);
      loadData();
    }
  };

  const handleNoteDragStart = (originalIndex) => {
    setDraggedNote({ originalIndex, currentIndex: originalIndex });
  };

  const handleNoteHover = (hoverIndex) => {
    if (draggedNote && draggedNote.currentIndex !== hoverIndex) {
      setDraggedNote({ ...draggedNote, currentIndex: hoverIndex });
    }
  };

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
        <NoteCategorySidebar
          categories={categories}
          selectedCategory={selectedCategory}
          onSelectCategory={handleCategorySelect}
          onCategoryCreated={loadData}
          onCategoryUpdated={loadData}
          onCategoryDeleted={loadData}
          onCategoryReordered={loadData}
          hasFavorites={notes.some(n => n.is_favorite === 1 || n.is_favorite === true)}
          hasAttachments={notesWithAttachments.size > 0}
        />
      </div>

      {/* Mobile Drawer - slides in from left */}
      <div
        ref={drawerRef}
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 transform transition-transform duration-300 ease-in-out md:hidden ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <NoteCategorySidebar
          categories={categories}
          selectedCategory={selectedCategory}
          onSelectCategory={handleCategorySelect}
          onCategoryCreated={loadData}
          onCategoryUpdated={loadData}
          onCategoryDeleted={loadData}
          onCategoryReordered={loadData}
          hasFavorites={notes.some(n => n.is_favorite === 1 || n.is_favorite === true)}
          hasAttachments={notesWithAttachments.size > 0}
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
              {/* Search input - Desktop */}
              <div className="hidden md:block mx-4" style={{ minWidth: '200px', maxWidth: '400px', flex: '1 1 auto' }}>
                <div className="relative w-full">
                  <input
                    type="text"
                    placeholder="Search notes..."
                    value={searchQuery}
                    onChange={(e) => handleSearch(e.target.value)}
                    className="w-full px-4 py-2 pl-10 pr-10 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 placeholder-gray-500 dark:placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  </div>
                  {searchQuery && (
                    <button
                      onClick={() => handleSearch('')}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                      aria-label="Clear search"
                    >
                      <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  )}
                </div>
              </div>
              {/* Chat invite button */}
              <button
                onClick={() => {
                  // Always navigate to /chat screen (users can invite from there)
                  navigate('/chat');
                }}
                className="p-2 text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors flex-shrink-0 relative z-10"
                title={pendingChatInvitations.length > 0 ? `${pendingChatInvitations.length} pending invitation(s)` : "Chat"}
                aria-label={pendingChatInvitations.length > 0 ? `${pendingChatInvitations.length} pending invitation(s)` : "Chat"}
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
                className="hidden sm:flex items-center space-x-1.5 text-sm md:text-base text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer font-medium whitespace-nowrap flex-shrink-0"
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
                  setSaving(true);
                  
                  // Call logout API to terminate chat sessions
                  try {
                    const { authAPI } = await import('../services/api.js');
                    await authAPI.logout();
                  } catch (error) {
                    console.error('Error calling logout API:', error);
                    // Continue with logout even if API call fails
                  }
                  
                  onLogout();
                  setTimeout(() => {
                    localStorage.removeItem('user');
                    localStorage.removeItem('accessToken');
                    localStorage.removeItem('refreshToken');
                    setSaving(false);
                  }, 100);
                }}
                className="px-2 sm:px-3 md:px-4 py-2 text-xs md:text-sm bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors disabled:opacity-50 flex-shrink-0 whitespace-nowrap"
                disabled={saving}
              >
                {saving ? 'Logging out...' : 'Logout'}
              </button>
            </div>
          </div>
          <div className="md:hidden px-4 pb-2 space-y-2">
            <WeatherWidget zipCode={currentUser?.zip_code} />
            {/* Mobile search input */}
            <div className="relative">
              <input
                type="text"
                placeholder="Search notes..."
                value={searchQuery}
                onChange={(e) => handleSearch(e.target.value)}
                className="w-full px-4 py-2 pl-10 pr-10 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 placeholder-gray-500 dark:placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              {searchQuery && (
                <button
                  onClick={() => handleSearch('')}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                  aria-label="Clear search"
                >
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>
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
              if (bgImg.startsWith('data:image/')) {
                return undefined;
              }
              if (bgImg.startsWith('http://') || bgImg.startsWith('https://')) {
                return `url(${bgImg})`;
              }
              // Use relative path - images are served from /uploads/images/ on the same domain
              if (!bgImg || bgImg.trim() === '') {
                return undefined;
              }
              const cleanPath = bgImg.trim();
              if (cleanPath.length < 3) {
                return undefined;
              }
              const path = cleanPath.startsWith('/') ? cleanPath : `/${cleanPath}`;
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
                console.warn('[NotesDashboard] Background image failed to load:', currentUser.background_image);
                setBackgroundImageError(true);
              }}
              onLoad={() => {
                setBackgroundImageError(false);
              }}
            />
          )}
          <div className="relative -m-6">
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
                  : selectedCategory === 'files'
                  ? 'Files'
                  : categories.find(c => c.id === selectedCategory)?.name || 'Notes'
                : 'All Notes'}
            </h2>
            <button
              onClick={() => {
                setEditingNote(null);
                setShowForm(true);
              }}
              className="px-4 py-2 bg-blue-600 dark:bg-blue-700 text-white rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors text-sm md:text-base whitespace-nowrap"
            >
              Add Note
            </button>
          </div>

          <div
            ref={drop}
            className={`grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 md:gap-4 ${
              isOver ? 'bg-blue-50 dark:bg-blue-900/20' : ''
            }`}
          >
            {notes.length === 0 && (loading || categoryLoading) ? (
              <div className="col-span-full text-center py-12">
                <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-gray-300 dark:border-gray-600 border-t-blue-600 dark:border-t-blue-500 mb-4"></div>
                <p className="text-gray-500 dark:text-gray-400">Loading notes...</p>
              </div>
            ) : filteredNotes.length === 0 ? (
              <div className="col-span-full text-center py-12 text-gray-500 dark:text-gray-400">
                {searchQuery ? 'No notes found' : 'No notes yet. Add one to get started!'}
              </div>
            ) : (
              filteredNotes.map((note, index) => {
                const category = categories.find(c => c.id === note.category_id);
                const categoryColor = category?.color || '#3B82F6';
                
                return (
                  <NoteCard
                    key={note.id}
                    note={note}
                    index={index}
                    categoryColor={categoryColor}
                    hasAttachment={notesWithAttachments.has(note.id)}
                    onView={handleViewNote}
                    onEdit={handleEditNote}
                    onDelete={handleNoteDeleted}
                    onShare={handleShareNote}
                    onFavorite={handleToggleFavorite}
                    onDragStart={handleNoteDragStart}
                    onHover={handleNoteHover}
                  />
                );
              })
            )}
          </div>
            </div>
          </div>
        </main>
      </div>

      {showViewModal && viewingNote && (
        <NoteViewModal
          note={viewingNote}
          categories={categories}
          onClose={() => {
            setShowViewModal(false);
            setViewingNote(null);
          }}
          onEdit={handleEditNote}
          onDelete={handleNoteDeleted}
        />
      )}

      {showForm && (
        <NoteForm
          note={editingNote}
          categories={categories}
          onClose={() => {
            setShowForm(false);
            setEditingNote(null);
          }}
          onSave={editingNote ? handleNoteUpdated : handleNoteCreated}
          onCategoryCreated={loadData}
        />
      )}

      {showShareModal && sharingNote && (
        <ShareNoteModal
          note={sharingNote}
          onClose={() => {
            setShowShareModal(false);
            setSharingNote(null);
          }}
          onSuccess={() => {
            // Optionally show success message or refresh data
          }}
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

export default NotesDashboard;

