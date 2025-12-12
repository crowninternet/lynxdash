import express from 'express';
import { body, validationResult, param, query } from 'express-validator';
import Note from '../models/Note.js';
import User from '../models/User.js';
import { authenticateToken } from '../middleware/auth.js';
import { csrfProtection } from '../middleware/csrf.js';
import { validateIdParam, validateQueryParams } from '../middleware/inputValidator.js';
import { sanitizeSearchQuery } from '../utils/sanitizer.js';

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);
// Apply CSRF protection to all state-changing routes
router.use(csrfProtection);

// Get all notes
router.get('/', [
  validateQueryParams.categoryId(),
  validateQueryParams.favorites(),
  (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }
      
      const { category_id, favorites } = req.query;
      const favoritesOnly = favorites === 'true' || favorites === '1';
      const notes = Note.findAllByUserId(req.user.id, category_id || null, favoritesOnly);
      res.json(notes);
    } catch (error) {
      console.error('Error fetching notes:', error);
      res.status(500).json({ message: 'Error fetching notes' });
    }
  }
]);

// Search notes
router.get('/search', [
  validateQueryParams.searchQuery(),
  (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }
      
      const { q } = req.query;
      if (!q) {
        return res.status(400).json({ message: 'Search query is required' });
      }
      
      // Sanitize search query
      const sanitizedQuery = sanitizeSearchQuery(q);
      const notes = Note.search(req.user.id, sanitizedQuery);
      res.json(notes);
    } catch (error) {
      console.error('Error searching notes:', error);
      res.status(500).json({ message: 'Error searching notes' });
    }
  }
]);

// Get single note (decrypted)
router.get('/:id', [
  validateIdParam(),
  (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }
      
      const note = Note.findByIdDecrypted(req.params.id, req.user.id);
      if (!note) {
        return res.status(404).json({ message: 'Note not found' });
      }
      res.json(note);
    } catch (error) {
      console.error('Error fetching note:', error);
      if (error.message && error.message.includes('cipher key')) {
        return res.status(400).json({ message: error.message });
      }
      res.status(500).json({ message: 'Error fetching note' });
    }
  }
]);

// Create note
router.post('/', [
  body('title').trim().notEmpty().withMessage('Title is required'),
  body('content').notEmpty().withMessage('Content is required'),
  body('description').optional().trim(),
  body('category_id').optional().custom((value) => {
    if (value === null || value === undefined || value === '') return true;
    return Number.isInteger(Number(value));
  }).withMessage('Category ID must be a number'),
  body('icon_url').optional().trim(),
  
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation failed',
        errors: errors.array() 
      });
    }

    try {
      // Check if user has a cipher key set
      const cipherKey = User.getNotesCipherKey(req.user.id);
      if (!cipherKey) {
        return res.status(400).json({ 
          message: 'Notes cipher key is required. Please set a cipher key in your profile settings before creating notes.',
          code: 'CIPHER_KEY_REQUIRED'
        });
      }
      
      const { title, content, description, category_id, icon_url } = req.body;
      
      // Normalize category_id
      const normalizedCategoryId = category_id && category_id !== '' ? parseInt(category_id) : null;
      
      // Normalize icon_url - use provided icon_url or null
      const normalizedIconUrl = icon_url && icon_url.trim() !== '' ? icon_url.trim() : null;
      
      const note = Note.create(
        req.user.id,
        normalizedCategoryId,
        title,
        content,
        description || null,
        normalizedIconUrl
      );

      res.status(201).json(note);
    } catch (error) {
      console.error('Error creating note:', error);
      if (error.message.includes('cipher key')) {
        return res.status(400).json({ message: error.message });
      }
      res.status(500).json({ message: 'Error creating note' });
    }
  }
]);

// Update note
router.put('/:id', [
  validateIdParam(),
  body('title').optional().trim().notEmpty(),
  body('content').optional().notEmpty(),
  body('description').optional().trim(),
  body('category_id').optional().custom((value) => {
    if (value === null || value === undefined || value === '') return true;
    return Number.isInteger(Number(value));
  }).withMessage('Category ID must be a number'),
  body('icon_url').optional().trim(),
  
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation failed',
        errors: errors.array() 
      });
    }

    try {
      const note = Note.findById(req.params.id, req.user.id);
      if (!note) {
        return res.status(404).json({ message: 'Note not found' });
      }

      const updates = {};
      if (req.body.title) updates.title = req.body.title;
      if (req.body.content !== undefined) updates.content = req.body.content;
      if (req.body.description !== undefined) updates.description = req.body.description || null;
      if (req.body.category_id !== undefined) {
        updates.category_id = req.body.category_id && req.body.category_id !== '' ? parseInt(req.body.category_id) : null;
      }
      if (req.body.order_index !== undefined) updates.order_index = req.body.order_index;
      if (req.body.is_favorite !== undefined) updates.is_favorite = req.body.is_favorite;
      if (req.body.icon_url !== undefined) {
        updates.icon_url = req.body.icon_url && req.body.icon_url.trim() !== '' ? req.body.icon_url.trim() : null;
      }

      const updated = Note.update(req.params.id, req.user.id, updates);
      res.json(updated);
    } catch (error) {
      console.error('Error updating note:', error);
      if (error.message.includes('cipher key')) {
        return res.status(400).json({ message: error.message });
      }
      res.status(500).json({ message: 'Error updating note' });
    }
  }
]);

// Delete note
router.delete('/:id', [
  validateIdParam(),
  (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }
      
      const note = Note.findById(req.params.id, req.user.id);
      if (!note) {
        return res.status(404).json({ message: 'Note not found' });
      }
      Note.delete(req.params.id, req.user.id);
      res.json({ message: 'Note deleted successfully' });
    } catch (error) {
      console.error('Error deleting note:', error);
      res.status(500).json({ message: 'Error deleting note' });
    }
  }
]);

// Update note order
router.post('/reorder', [
  body('notes').isArray().withMessage('Notes array is required'),
  
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { notes } = req.body;
      // Verify all notes belong to the user
      const userNotes = notes.map(n => ({
        ...n,
        user_id: req.user.id
      }));
      
      Note.updateOrder(userNotes);
      res.json({ message: 'Note order updated successfully' });
    } catch (error) {
      console.error('Error updating note order:', error);
      res.status(500).json({ message: 'Error updating note order' });
    }
  }
]);

export default router;

