import React, { useRef } from 'react';
import { useDrag, useDrop } from 'react-dnd';
import * as HeroIcons from '@heroicons/react/24/outline';

function NoteCard({ note, index, onView, onEdit, onDelete, onShare, onFavorite, onDragStart, onHover, categoryColor, hasAttachment }) {
  const ref = useRef(null);

  const [{ isDragging }, drag] = useDrag({
    type: 'note',
    item: () => {
      if (onDragStart) {
        onDragStart(index);
      }
      return { id: note.id, index, category_id: note.category_id };
    },
    collect: (monitor) => ({
      isDragging: monitor.isDragging()
    })
  });

  const [{ isOver }, drop] = useDrop({
    accept: 'note',
    hover: (draggedItem) => {
      if (!ref.current) {
        return;
      }
      if (draggedItem.id === note.id) {
        return;
      }
      if (draggedItem.category_id !== note.category_id) {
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
    if (onView) {
      onView(note);
    }
  };

  const handleEdit = (e) => {
    e.stopPropagation();
    if (onEdit) {
      onEdit(note);
    }
  };

  const handleDelete = async (e) => {
    e.stopPropagation();
    if (window.confirm('Are you sure you want to delete this note?')) {
      onDelete(note.id);
    }
  };

  const handleShare = (e) => {
    e.stopPropagation();
    if (onShare) {
      onShare(note);
    }
  };

  const handleFavorite = (e) => {
    e.stopPropagation();
    if (onFavorite) {
      onFavorite(note.id, note.is_favorite !== 1);
    }
  };

  // Strip HTML tags for preview
  const stripHtml = (html) => {
    if (!html) return '';
    const tmp = document.createElement('DIV');
    tmp.innerHTML = html;
    return tmp.textContent || tmp.innerText || '';
  };

  const previewText = stripHtml(note.description || '');

  // Get icon component from HeroIcons
  const IconComponent = note.icon_url && HeroIcons[note.icon_url] 
    ? HeroIcons[note.icon_url] 
    : null;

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
          const isDarkMode = document.documentElement.classList.contains('dark') || 
                            document.documentElement.style.colorScheme === 'dark';
          e.currentTarget.style.backgroundColor = isDarkMode ? '#2a3240' : '#e5e7eb';
          e.currentTarget.style.transform = 'scale(1.02)';
        }
      }}
      onMouseLeave={(e) => {
        if (!isDragging) {
          e.currentTarget.style.backgroundColor = '';
          e.currentTarget.style.transform = '';
        }
      }}
      onClick={handleClick}
    >
      <div className="p-4">
        <div className="flex items-start justify-between mb-2">
          <div className="flex items-center space-x-2 flex-1 min-w-0">
            {IconComponent ? (
              <IconComponent 
                className="w-6 h-6 flex-shrink-0" 
                style={{ color: categoryColor || '#3B82F6' }}
              />
            ) : (
              <div 
                className="w-6 h-6 rounded flex-shrink-0" 
                style={{ backgroundColor: categoryColor || '#3B82F6' }}
              ></div>
            )}
            <h3 className="font-semibold text-gray-800 dark:text-gray-100 truncate">{note.title}</h3>
          </div>
        </div>

        {previewText && (
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-2 line-clamp-2">{previewText}</p>
        )}

        <div className="flex items-center justify-end mt-3">
          <div className="flex items-center space-x-1">
            <button
              onClick={handleFavorite}
              className={`p-1.5 transition-colors ${
                note.is_favorite === 1 || note.is_favorite === true
                  ? 'text-yellow-500 dark:text-yellow-400'
                  : 'text-gray-600 dark:text-gray-300 hover:text-yellow-600 dark:hover:text-yellow-400'
              }`}
              title={note.is_favorite === 1 || note.is_favorite === true ? 'Remove from favorites' : 'Add to favorites'}
              type="button"
            >
              {note.is_favorite === 1 || note.is_favorite === true ? (
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                </svg>
              ) : (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                </svg>
              )}
            </button>
            {hasAttachment && (
              <div
                className="p-1.5 text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                title="Has attachment"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                </svg>
              </div>
            )}
            <button
              onClick={handleShare}
              className="p-1.5 text-gray-600 dark:text-gray-300 hover:text-green-600 dark:hover:text-green-400 transition-colors"
              title="Share via Email"
              type="button"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
              </svg>
            </button>
            <button
              onClick={handleEdit}
              className="p-1.5 text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
              title="Edit"
              type="button"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            </button>
            <button
              onClick={handleDelete}
              className="p-1.5 text-gray-600 dark:text-gray-300 hover:text-red-600 dark:hover:text-red-400 transition-colors"
              title="Delete"
              type="button"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default NoteCard;

