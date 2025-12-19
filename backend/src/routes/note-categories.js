import express from 'express';
import { body, validationResult } from 'express-validator';
import NoteCategory from '../models/NoteCategory.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

// Get all note categories
router.get('/', (req, res) => {
  try {
    const categories = NoteCategory.findAllByUserId(req.user.id);
    res.json(categories);
  } catch (error) {
    console.error('Error fetching note categories:', error);
    res.status(500).json({ message: 'Error fetching note categories' });
  }
});

// Get single note category
router.get('/:id', (req, res) => {
  try {
    const category = NoteCategory.findById(parseInt(req.params.id), req.user.id);
    if (!category) {
      return res.status(404).json({ message: 'Note category not found' });
    }
    res.json(category);
  } catch (error) {
    console.error('Error fetching note category:', error);
    res.status(500).json({ message: 'Error fetching note category' });
  }
});

// Create note category
router.post('/', [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('color').optional().matches(/^#[0-9A-F]{6}$/i).withMessage('Color must be a valid hex color'),
  body('icon').optional().trim(),
  
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { name, color, icon } = req.body;
      
      // Prevent creating a category named "Favorites" or "Files" (case-insensitive)
      const normalizedName = name.trim().toLowerCase();
      if (normalizedName === 'favorites') {
        return res.status(400).json({ 
          message: 'Cannot create a category named "Favorites". The Favorites category is automatically created when you favorite items.' 
        });
      }
      if (normalizedName === 'files') {
        return res.status(400).json({ 
          message: 'Cannot create a category named "Files". The Files category is automatically created when you attach files to notes.' 
        });
      }
      
      const category = NoteCategory.create(
        req.user.id,
        name,
        color || '#3B82F6',
        icon || 'folder'
      );
      res.status(201).json(category);
    } catch (error) {
      console.error('Error creating note category:', error);
      res.status(500).json({ message: 'Error creating note category' });
    }
  }
]);

// Update note category
router.put('/:id', [
  body('name').optional().trim().notEmpty(),
  body('color').optional().matches(/^#[0-9A-F]{6}$/i),
  body('icon').optional().trim(),
  
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const category = NoteCategory.findById(parseInt(req.params.id), req.user.id);
      if (!category) {
        return res.status(404).json({ message: 'Note category not found' });
      }

      // Prevent renaming a category to "Favorites" or "Files" (case-insensitive)
      if (req.body.name) {
        const normalizedName = req.body.name.trim().toLowerCase();
        if (normalizedName === 'favorites') {
          return res.status(400).json({ 
            message: 'Cannot rename a category to "Favorites". The Favorites category is automatically created when you favorite items.' 
          });
        }
        if (normalizedName === 'files') {
          return res.status(400).json({ 
            message: 'Cannot rename a category to "Files". The Files category is automatically created when you attach files to notes.' 
          });
        }
      }

      const updates = {};
      if (req.body.name) updates.name = req.body.name;
      if (req.body.color) updates.color = req.body.color;
      if (req.body.icon !== undefined) updates.icon = req.body.icon;
      if (req.body.order_index !== undefined) updates.order_index = req.body.order_index;

      const updated = NoteCategory.update(parseInt(req.params.id), req.user.id, updates);
      res.json(updated);
    } catch (error) {
      console.error('Error updating note category:', error);
      res.status(500).json({ message: 'Error updating note category' });
    }
  }
]);

// Delete note category
router.delete('/:id', (req, res) => {
  try {
    const category = NoteCategory.findById(parseInt(req.params.id), req.user.id);
    if (!category) {
      return res.status(404).json({ message: 'Note category not found' });
    }

    NoteCategory.delete(parseInt(req.params.id), req.user.id);
    res.json({ message: 'Note category deleted successfully' });
  } catch (error) {
    console.error('Error deleting note category:', error);
    res.status(500).json({ message: 'Error deleting note category' });
  }
});

// Update note category order
router.post('/reorder', [
  body('categories').isArray().withMessage('Categories array is required'),
  
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { categories } = req.body;
      // Verify all categories belong to the user
      const userCategories = categories.map(c => ({
        ...c,
        user_id: req.user.id
      }));
      
      NoteCategory.updateOrder(userCategories);
      res.json({ message: 'Note category order updated successfully' });
    } catch (error) {
      console.error('Error updating note category order:', error);
      res.status(500).json({ message: 'Error updating note category order' });
    }
  }
]);

export default router;






