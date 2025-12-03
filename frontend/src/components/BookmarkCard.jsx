import React, { useRef } from 'react';
import { useDrag, useDrop } from 'react-dnd';
import * as HeroIcons from '@heroicons/react/24/outline';

function BookmarkCard({ bookmark, index, onEdit, onDelete, onFavorite, onDragStart, onHover, categoryColor }) {
  const ref = useRef(null);

  const [{ isDragging }, drag] = useDrag({
    type: 'bookmark',
    item: () => {
      if (onDragStart) {
        onDragStart(index);
      }
      return { id: bookmark.id, index, category_id: bookmark.category_id };
    },
    collect: (monitor) => ({
      isDragging: monitor.isDragging()
    })
  });

  const [{ isOver }, drop] = useDrop({
    accept: 'bookmark',
    hover: (draggedItem) => {
      if (!ref.current) {
        return;
      }
      if (draggedItem.id === bookmark.id) {
        return;
      }
      if (draggedItem.category_id !== bookmark.category_id) {
        return; // Don't reorder across categories
      }

      // Update hover position for visual feedback
      if (draggedItem.index !== undefined && draggedItem.index !== index) {
        if (onHover) {
          onHover(index);
        }
        draggedItem.index = index;
      }
    },
    collect: (monitor) => ({
      isOver: monitor.isOver()
    })
  });

  drag(drop(ref));

  const handleClick = () => {
    window.open(bookmark.url, '_blank', 'noopener,noreferrer');
  };

  const handleEdit = (e) => {
    e.stopPropagation();
    onEdit(bookmark);
  };

  const handleDelete = async (e) => {
    e.stopPropagation();
    if (window.confirm('Are you sure you want to delete this bookmark?')) {
      onDelete(bookmark.id);
    }
  };

  const handleFavorite = (e) => {
    e.stopPropagation();
    if (onFavorite) {
      onFavorite(bookmark.id, bookmark.is_favorite !== 1);
    }
  };

  return (
    <div
      ref={ref}
      className={`bg-white dark:bg-gray-800 rounded-lg shadow-md hover:shadow-lg transition-all cursor-pointer ${
        isDragging ? 'opacity-50' : ''
      } ${isOver ? 'ring-2 ring-blue-500' : ''}`}
      style={{
        transition: 'background-color 0.2s ease, transform 0.2s ease'
      }}
      onMouseEnter={(e) => {
        if (!isDragging) {
          // Check if dark mode is active
          const isDarkMode = document.documentElement.classList.contains('dark') || 
                            document.documentElement.style.colorScheme === 'dark';
          // Use gray-200 for light mode, #2a3240 for dark mode
          e.currentTarget.style.backgroundColor = isDarkMode ? '#2a3240' : '#e5e7eb'; // gray-200
          e.currentTarget.style.transform = 'scale(1.02)';
        }
      }}
      onMouseLeave={(e) => {
        if (!isDragging) {
          // Reset to default - Tailwind classes will handle it
          e.currentTarget.style.backgroundColor = '';
          e.currentTarget.style.transform = '';
        }
      }}
      onClick={handleClick}
    >
      <div className="p-4">
        <div className="flex items-start justify-between mb-2">
          <div className="flex items-center space-x-2 flex-1 min-w-0">
            {bookmark.icon_url ? (
              // Check if icon_url is a Heroicon name (ends with 'Icon' and starts with capital letter)
              bookmark.icon_url.endsWith('Icon') && bookmark.icon_url[0] === bookmark.icon_url[0].toUpperCase() ? (
                (() => {
                  const IconComponent = HeroIcons[bookmark.icon_url];
                  const iconColor = categoryColor || '#3B82F6'; // Default to blue if no category color
                  return IconComponent ? (
                    <IconComponent 
                      className="w-6 h-6 flex-shrink-0" 
                      style={{ color: iconColor }}
                    />
                  ) : (
                    <div className="w-6 h-6 rounded flex-shrink-0" style={{ backgroundColor: iconColor }}></div>
                  );
                })()
              ) : (
                // Check if icon_url is an emoji (backward compatibility)
                bookmark.icon_url.length <= 4 && !bookmark.icon_url.startsWith('http') && !bookmark.icon_url.includes('.') ? (
                  <span className="text-2xl flex-shrink-0">{bookmark.icon_url}</span>
                ) : (
                  // Otherwise, treat as image URL (favicon)
                  <img
                    src={bookmark.icon_url}
                    alt=""
                    className="w-6 h-6 flex-shrink-0"
                    onError={(e) => {
                      e.target.style.display = 'none';
                    }}
                  />
                )
              )
            ) : (
              <div className="w-6 h-6 rounded flex-shrink-0" style={{ backgroundColor: categoryColor || '#3B82F6' }}></div>
            )}
            <h3 className="font-semibold text-gray-800 dark:text-gray-100 truncate">{bookmark.title}</h3>
          </div>
        </div>

        {bookmark.description && (
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-2 line-clamp-2">{bookmark.description}</p>
        )}

        <div className="flex items-center justify-between mt-3">
          <a
            href={bookmark.url}
            onClick={(e) => e.stopPropagation()}
            className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 truncate flex-1"
            target="_blank"
            rel="noopener noreferrer"
          >
            {new URL(bookmark.url).hostname}
          </a>
          <div className="flex space-x-1 ml-2">
            <button
              onClick={handleFavorite}
              className={`p-1 transition-colors ${
                bookmark.is_favorite === 1 || bookmark.is_favorite === true
                  ? 'text-yellow-500 dark:text-yellow-400'
                  : 'text-gray-500 dark:text-gray-400 hover:text-yellow-600 dark:hover:text-yellow-400'
              }`}
              title={bookmark.is_favorite === 1 || bookmark.is_favorite === true ? 'Remove from favorites' : 'Add to favorites'}
            >
              {bookmark.is_favorite === 1 || bookmark.is_favorite === true ? (
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                </svg>
              ) : (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                </svg>
              )}
            </button>
            <button
              onClick={handleEdit}
              className="p-1 text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
              title="Edit"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            </button>
            <button
              onClick={handleDelete}
              className="p-1 text-gray-500 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
              title="Delete"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default BookmarkCard;

