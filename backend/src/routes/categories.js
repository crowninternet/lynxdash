import express from 'express';
import { body, validationResult, param } from 'express-validator';
import Category from '../models/Category.js';
import { authenticateToken } from '../middleware/auth.js';
import { csrfProtection } from '../middleware/csrf.js';
import { validateIdParam } from '../middleware/inputValidator.js';

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);
// Apply CSRF protection to all state-changing routes
router.use(csrfProtection);

// Get all categories
router.get('/', (req, res) => {
  try {
    const categories = Category.findAllByUserId(req.user.id);
    res.json(categories);
  } catch (error) {
    console.error('Error fetching categories:', error);
    res.status(500).json({ message: 'Error fetching categories' });
  }
});

// Get single category
router.get('/:id', [
  validateIdParam(),
  (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }
      
      const category = Category.findById(req.params.id, req.user.id);
      if (!category) {
        return res.status(404).json({ message: 'Category not found' });
      }
      res.json(category);
    } catch (error) {
      console.error('Error fetching category:', error);
      res.status(500).json({ message: 'Error fetching category' });
    }
  }
]);

// Create category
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
      const category = Category.create(
        req.user.id,
        name,
        color || '#3B82F6',
        icon || 'folder'
      );
      res.status(201).json(category);
    } catch (error) {
      console.error('Error creating category:', error);
      res.status(500).json({ message: 'Error creating category' });
    }
  }
]);

// Update category
router.put('/:id', [
  validateIdParam(),
  body('name').optional().trim().notEmpty(),
  body('color').optional().matches(/^#[0-9A-F]{6}$/i),
  body('icon').optional().trim(),
  
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const category = Category.findById(req.params.id, req.user.id);
      if (!category) {
        return res.status(404).json({ message: 'Category not found' });
      }

      const updates = {};
      if (req.body.name) updates.name = req.body.name;
      if (req.body.color) updates.color = req.body.color;
      if (req.body.icon !== undefined) updates.icon = req.body.icon;
      if (req.body.order_index !== undefined) updates.order_index = req.body.order_index;

      const updated = Category.update(req.params.id, req.user.id, updates);
      res.json(updated);
    } catch (error) {
      console.error('Error updating category:', error);
      res.status(500).json({ message: 'Error updating category' });
    }
  }
]);

// Delete category
router.delete('/:id', [
  validateIdParam(),
  (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }
      
      const category = Category.findById(req.params.id, req.user.id);
      if (!category) {
        return res.status(404).json({ message: 'Category not found' });
      }
      Category.delete(req.params.id, req.user.id);
      res.json({ message: 'Category deleted successfully' });
    } catch (error) {
      console.error('Error deleting category:', error);
      res.status(500).json({ message: 'Error deleting category' });
    }
  }
]);

// Update category order
router.post('/reorder', [
  body('categories').isArray().withMessage('Categories array is required'),
  
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { categories } = req.body;
      console.log('[Categories] Reorder request received:', { 
        count: categories?.length, 
        userId: req.user.id,
        categories: categories?.map(c => ({ id: c.id, order_index: c.order_index }))
      });
      
      // Verify all categories belong to the user
      const userCategories = categories.map(c => ({
        ...c,
        user_id: req.user.id
      }));
      
      Category.updateOrder(userCategories);
      console.log('[Categories] Order updated successfully');
      res.json({ message: 'Category order updated successfully' });
    } catch (error) {
      console.error('Error updating category order:', error);
      res.status(500).json({ message: 'Error updating category order' });
    }
  }
]);

export default router;


