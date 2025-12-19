import React, { useState } from 'react';
import { useDrag, useDrop } from 'react-dnd';
import { Link } from 'react-router-dom';
import { categoriesAPI } from '../services/api';

function CategoryItem({ category, index, selectedCategory, onSelectCategory, onEdit, onDelete, onHover, onReorder }) {
  const ref = React.useRef(null);
  const isDraggingRef = React.useRef(false);
  const originalIndexRef = React.useRef(null);

  const [{ isDragging }, drag] = useDrag({
    type: 'category',
    item: () => {
      isDraggingRef.current = true;
      originalIndexRef.current = index;
      return { id: category.id, index, category };
    },
    end: () => {
      // Reset dragging flag after a short delay to allow drop to process
      setTimeout(() => {
        isDraggingRef.current = false;
        originalIndexRef.current = null;
      }, 100);
    },
    collect: (monitor) => ({
      isDragging: monitor.isDragging()
    })
  });

  const [{ isOver, canDrop }, drop] = useDrop({
    accept: 'category',
    canDrop: (draggedItem) => {
      return draggedItem.id !== category.id;
    },
    hover: (draggedItem) => {
      if (!ref.current) {
        return;
      }
      if (draggedItem.id === category.id) {
        return;
      }

      // Store original index on first hover if not already set
      if (draggedItem.originalIndex === undefined) {
        draggedItem.originalIndex = draggedItem.index;
      }

      // Update hover position for visual feedback
      if (draggedItem.index !== undefined && draggedItem.index !== index) {
        if (onHover) {
          onHover(index);
        }
        draggedItem.index = index;
      }
    },
    drop: async (draggedItem, monitor) => {
      if (draggedItem.id === category.id) {
        return;
      }
      
      const didDrop = monitor.didDrop();
      if (didDrop) {
        return; // Already handled by a nested drop target
      }

      // Use originalIndex if available, otherwise use current index
      const dragIndex = draggedItem.originalIndex !== undefined ? draggedItem.originalIndex : draggedItem.index;

      console.log('[CategoryItem] Drop triggered:', { 
        dragId: draggedItem.id, 
        dropId: category.id,
        originalDragIndex: dragIndex,
        currentDragIndex: draggedItem.index,
        dropIndex: index 
      });
      
      if (dragIndex !== undefined && dragIndex !== index) {
        await onReorder(dragIndex, index);
      }
    },
    collect: (monitor) => ({
      isOver: monitor.isOver(),
      canDrop: monitor.canDrop()
    })
  });

  drag(drop(ref));

  const handleClick = (e) => {
    // Prevent click if we just finished dragging
    if (isDraggingRef.current) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    onSelectCategory(category.id);
  };

  return (
    <div
      ref={ref}
      className={`group hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors cursor-move ${
        selectedCategory === category.id ? 'bg-blue-50 dark:bg-blue-900/30 border-r-2 border-blue-600 dark:border-blue-500' : ''
      } ${isDragging ? 'opacity-50' : ''} ${isOver && canDrop ? 'ring-2 ring-blue-500 bg-blue-50 dark:bg-blue-900/20' : ''}`}
    >
      <div className="flex items-center justify-between px-4 py-1.5">
        <button
          onClick={handleClick}
          onMouseDown={(e) => {
            // Allow dragging to start even if clicking on button
            // Don't prevent default - let drag handle it
          }}
          className="flex-1 text-left flex items-center space-x-2 min-w-0 pointer-events-auto"
        >
          <div
            className="w-4 h-4 rounded flex-shrink-0"
            style={{ backgroundColor: category.color }}
          ></div>
          <span className="font-medium text-gray-700 dark:text-gray-200 truncate">{category.name}</span>
        </button>
        <div className="flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0 ml-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onEdit(category);
            }}
            className="p-1 text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 rounded transition-colors"
            title="Edit category"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete(category.id);
            }}
            className="p-1 text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/30 rounded transition-colors"
            title="Delete category"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}

function CategorySidebar({
  categories,
  selectedCategory,
  onSelectCategory,
  onCategoryCreated,
  onCategoryUpdated,
  onCategoryDeleted,
  onCategoryReordered,
  hasFavorites = false
}) {
  const [showForm, setShowForm] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    color: '#3B82F6',
    icon: 'folder'
  });

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await categoriesAPI.create(formData);
      setShowForm(false);
      setFormData({ name: '', color: '#3B82F6', icon: 'folder' });
      onCategoryCreated();
    } catch (error) {
      console.error('Error creating category:', error);
      alert(error.response?.data?.message || 'Error creating category');
    }
  };

  const handleEdit = async (e) => {
    e.preventDefault();
    try {
      await categoriesAPI.update(editingCategory.id, formData);
      setShowForm(false);
      setEditingCategory(null);
      setFormData({ name: '', color: '#3B82F6', icon: 'folder' });
      onCategoryUpdated();
    } catch (error) {
      console.error('Error updating category:', error);
      alert(error.response?.data?.message || 'Error updating category');
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this category? Bookmarks in this category will be moved to uncategorized.')) {
      try {
        await categoriesAPI.delete(id);
        onCategoryDeleted();
      } catch (error) {
        console.error('Error deleting category:', error);
        alert(error.response?.data?.message || 'Error deleting category');
      }
    }
  };

  const startEdit = (category) => {
    setEditingCategory(category);
    setFormData({
      name: category.name,
      color: category.color,
      icon: category.icon || 'folder'
    });
    setShowForm(true);
  };

  const handleReorder = async (dragIndex, hoverIndex) => {
    if (dragIndex === hoverIndex) return;

    // Sort categories by order_index first, then by name for consistent ordering
    const sortedCategories = [...categories].sort((a, b) => {
      const aOrder = a.order_index != null ? a.order_index : Infinity;
      const bOrder = b.order_index != null ? b.order_index : Infinity;
      if (aOrder !== bOrder) {
        return aOrder - bOrder;
      }
      return (a.name || '').localeCompare(b.name || '');
    });

    const draggedCategory = sortedCategories[dragIndex];
    
    // Remove dragged item
    sortedCategories.splice(dragIndex, 1);
    // Insert at new position
    sortedCategories.splice(hoverIndex, 0, draggedCategory);

    // Update order_index for ALL categories (not just reordered ones)
    // This ensures the order is consistent across all categories
    const reorderedCategories = sortedCategories.map((category, index) => ({
      id: category.id,
      order_index: index
      // user_id will be set by backend from req.user.id
    }));

    try {
      console.log('[CategorySidebar] Reordering categories:', reorderedCategories);
      const response = await categoriesAPI.reorder(reorderedCategories);
      console.log('[CategorySidebar] Reorder response:', response);
      // Reload data to get updated order from backend
      if (onCategoryReordered) {
        onCategoryReordered();
      }
    } catch (error) {
      console.error('[CategorySidebar] Error reordering categories:', error);
      console.error('[CategorySidebar] Error details:', error.response?.data);
      alert(error.response?.data?.message || 'Error reordering categories');
    }
  };

  const handleHover = (hoverIndex) => {
    // Visual feedback handled by react-dnd
  };

  return (
    <div className="w-64 h-full bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 flex flex-col">
      <div className="p-4 border-b border-gray-200 dark:border-gray-700 space-y-2">
        <button
          onClick={() => {
            if (typeof window !== 'undefined') {
              window.location.href = '/notes';
            }
          }}
          className="w-full px-4 py-2 bg-green-600 dark:bg-green-700 text-white rounded-lg hover:bg-green-700 dark:hover:bg-green-600 transition-colors text-sm"
        >
          Switch to Notes
        </button>
        <button
          onClick={() => {
            setEditingCategory(null);
            setFormData({ name: '', color: '#3B82F6', icon: 'folder' });
            setShowForm(true);
          }}
          className="w-full px-4 py-2 bg-blue-600 dark:bg-blue-700 text-white rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors text-sm"
        >
          + New Category
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        <button
          onClick={() => onSelectCategory(null)}
          className={`w-full text-left px-4 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors ${
            selectedCategory === null ? 'bg-blue-50 dark:bg-blue-900/30 border-r-2 border-blue-600 dark:border-blue-500' : ''
          }`}
        >
          <span className="font-medium text-gray-700 dark:text-gray-200">All Bookmarks</span>
        </button>

        {categories.map((category, index) => (
          <CategoryItem
            key={category.id}
            category={category}
            index={index}
            selectedCategory={selectedCategory}
            onSelectCategory={onSelectCategory}
            onEdit={startEdit}
            onDelete={handleDelete}
            onHover={handleHover}
            onReorder={handleReorder}
          />
        ))}
        
        {hasFavorites && (
          <div className={`group hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors relative ${
            selectedCategory === 'favorites' ? 'bg-blue-50 dark:bg-blue-900/30 border-r-2 border-blue-600 dark:border-blue-500' : ''
          }`}>
            <div className="flex items-center justify-between px-4 py-1.5">
              <button
                onClick={() => onSelectCategory('favorites')}
                className="flex-1 text-left flex items-center space-x-2 min-w-0 pointer-events-auto"
              >
                <div className="w-4 h-4 rounded flex-shrink-0 flex items-center justify-center">
                  <svg className="w-4 h-4 text-yellow-500" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                  </svg>
                </div>
                <span className="font-medium text-gray-700 dark:text-gray-200 truncate">
                  Favorites
                </span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Footer Links */}
      <div className="p-4 border-t border-gray-200 dark:border-gray-700">
        <div className="flex flex-wrap justify-center items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
          <Link 
            to="/privacy-policy" 
            className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
          >
            Privacy Policy
          </Link>
          <span className="text-gray-400 dark:text-gray-600">•</span>
          <Link 
            to="/terms-of-use" 
            className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
          >
            Terms of Use
          </Link>
        </div>
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 dark:bg-opacity-70 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-full max-w-md mx-5 sm:mx-0">
            <h3 className="text-lg font-semibold mb-4 text-gray-800 dark:text-gray-100">
              {editingCategory ? 'Edit Category' : 'New Category'}
            </h3>
            <form onSubmit={editingCategory ? handleEdit : handleCreate} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Name
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Color
                </label>
                <input
                  type="color"
                  value={formData.color}
                  onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                  className="w-full h-10 border border-gray-300 dark:border-gray-600 rounded-lg"
                />
              </div>
              <div className="flex space-x-2">
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-blue-600 dark:bg-blue-700 text-white rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors"
                >
                  {editingCategory ? 'Update' : 'Create'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setEditingCategory(null);
                    setFormData({ name: '', color: '#3B82F6', icon: 'folder' });
                  }}
                  className="flex-1 px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default CategorySidebar;

