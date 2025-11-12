import React, { useRef } from 'react';
import { useDrag, useDrop } from 'react-dnd';
import * as HeroIcons from '@heroicons/react/24/outline';
import { formatPhoenixDateSimple } from '../utils/dateFormat';

function NoteCard({ note, index, onView, onEdit, onDelete, onDragStart, onHover, categoryColor }) {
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

        <div className="flex items-center justify-between mt-3">
          <span className="text-xs text-gray-500 dark:text-gray-400">
            {formatPhoenixDateSimple(note.updated_at || note.created_at)}
          </span>
          <div className="flex space-x-1 ml-2">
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

export default NoteCard;

