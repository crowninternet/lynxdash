import express from 'express';
import { body, validationResult, param, query } from 'express-validator';
import Bookmark from '../models/Bookmark.js';
import { authenticateToken } from '../middleware/auth.js';
import { fetchFavicon } from '../utils/favicon.js';
import { csrfProtection } from '../middleware/csrf.js';
import { validateIdParam, validateQueryParams } from '../middleware/inputValidator.js';
import { sanitizeSearchQuery } from '../utils/sanitizer.js';

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);
// Apply CSRF protection to all state-changing routes
router.use(csrfProtection);

// Get all bookmarks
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
      const bookmarks = Bookmark.findAllByUserId(req.user.id, category_id || null, favoritesOnly);
      res.json(bookmarks);
    } catch (error) {
      console.error('Error fetching bookmarks:', error);
      res.status(500).json({ message: 'Error fetching bookmarks' });
    }
  }
]);

// Search bookmarks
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
      const bookmarks = Bookmark.search(req.user.id, sanitizedQuery);
      res.json(bookmarks);
    } catch (error) {
      console.error('Error searching bookmarks:', error);
      res.status(500).json({ message: 'Error searching bookmarks' });
    }
  }
]);

// Get single bookmark
router.get('/:id', [
  validateIdParam(),
  (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }
      
      const bookmark = Bookmark.findById(req.params.id, req.user.id);
      if (!bookmark) {
        return res.status(404).json({ message: 'Bookmark not found' });
      }
      res.json(bookmark);
    } catch (error) {
      console.error('Error fetching bookmark:', error);
      res.status(500).json({ message: 'Error fetching bookmark' });
    }
  }
]);

// Create bookmark
router.post('/', [
  body('title').trim().notEmpty().withMessage('Title is required'),
  body('url').isURL({ 
    require_protocol: false,
    require_valid_protocol: false 
  }).withMessage('Must be a valid URL'),
  body('description').optional().trim(),
  body('category_id').optional().custom((value) => {
    if (value === null || value === undefined || value === '') return true;
    return Number.isInteger(Number(value));
  }).withMessage('Category ID must be a number'),
  body('icon_url').optional().trim(),
  
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      console.error('Validation errors:', errors.array());
      console.error('Request body:', req.body);
      return res.status(400).json({ 
        message: 'Validation failed',
        errors: errors.array() 
      });
    }

    try {
      const { title, url, description, category_id, icon_url } = req.body;
      
      // Normalize URL - add https:// if no protocol
      let normalizedUrl = url.trim();
      if (!normalizedUrl.match(/^https?:\/\//i)) {
        normalizedUrl = 'https://' + normalizedUrl;
      }
      
      // Normalize category_id
      const normalizedCategoryId = category_id && category_id !== '' ? parseInt(category_id) : null;
      
      // Use provided icon_url (if it's a valid non-empty string), or try to fetch favicon if not provided
      let finalIconUrl = null;
      if (icon_url && icon_url.trim() !== '') {
        // User provided an icon (emoji or URL)
        finalIconUrl = icon_url.trim();
      } else {
        // No icon provided, try to fetch favicon
        try {
          finalIconUrl = await fetchFavicon(normalizedUrl);
        } catch (error) {
          console.log('Could not fetch favicon:', error.message);
          finalIconUrl = null;
        }
      }

      const bookmark = Bookmark.create(
        req.user.id,
        normalizedCategoryId,
        title,
        normalizedUrl,
        finalIconUrl,
        description || null
      );

      res.status(201).json(bookmark);
    } catch (error) {
      console.error('Error creating bookmark:', error);
      res.status(500).json({ message: 'Error creating bookmark' });
    }
  }
]);

// Update bookmark
router.put('/:id', [
  validateIdParam(),
  body('title').optional().trim().notEmpty(),
  body('url').optional().isURL({ 
    require_protocol: false,
    require_valid_protocol: false 
  }),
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
      const bookmark = Bookmark.findById(req.params.id, req.user.id);
      if (!bookmark) {
        return res.status(404).json({ message: 'Bookmark not found' });
      }

      const updates = {};
      if (req.body.title) updates.title = req.body.title;
      if (req.body.url) {
        // Normalize URL - add https:// if no protocol
        let normalizedUrl = req.body.url.trim();
        if (!normalizedUrl.match(/^https?:\/\//i)) {
          normalizedUrl = 'https://' + normalizedUrl;
        }
        updates.url = normalizedUrl;
        // Only fetch favicon if icon_url is not provided or is empty
        if (!req.body.icon_url || req.body.icon_url.trim() === '') {
          try {
            updates.icon_url = await fetchFavicon(normalizedUrl);
          } catch (error) {
            console.log('Could not fetch favicon:', error.message);
          }
        }
      }
      if (req.body.description !== undefined) updates.description = req.body.description || null;
      if (req.body.category_id !== undefined) {
        // Normalize category_id
        updates.category_id = req.body.category_id && req.body.category_id !== '' ? parseInt(req.body.category_id) : null;
      }
      if (req.body.order_index !== undefined) updates.order_index = req.body.order_index;
      if (req.body.is_favorite !== undefined) updates.is_favorite = req.body.is_favorite;
      if (req.body.icon_url !== undefined) {
        // Handle icon_url - if empty/null, try to fetch favicon from existing bookmark URL
        if (req.body.icon_url && req.body.icon_url.trim() !== '') {
          updates.icon_url = req.body.icon_url.trim();
        } else {
          // No icon provided, try to fetch favicon from bookmark URL
          const bookmarkUrl = updates.url || bookmark.url;
          if (bookmarkUrl) {
            let normalizedUrl = bookmarkUrl.trim();
            if (!normalizedUrl.match(/^https?:\/\//i)) {
              normalizedUrl = 'https://' + normalizedUrl;
            }
            try {
              updates.icon_url = await fetchFavicon(normalizedUrl);
            } catch (error) {
              console.log('Could not fetch favicon:', error.message);
              updates.icon_url = null;
            }
          } else {
            updates.icon_url = null;
          }
        }
      }

      const updated = Bookmark.update(req.params.id, req.user.id, updates);
      res.json(updated);
    } catch (error) {
      console.error('Error updating bookmark:', error);
      res.status(500).json({ message: 'Error updating bookmark' });
    }
  }
]);

// Delete bookmark
router.delete('/:id', [
  validateIdParam(),
  (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }
      
      const bookmark = Bookmark.findById(req.params.id, req.user.id);
      if (!bookmark) {
        return res.status(404).json({ message: 'Bookmark not found' });
      }
      Bookmark.delete(req.params.id, req.user.id);
      res.json({ message: 'Bookmark deleted successfully' });
    } catch (error) {
      console.error('Error deleting bookmark:', error);
      res.status(500).json({ message: 'Error deleting bookmark' });
    }
  }
]);

// Update bookmark order
router.post('/reorder', [
  body('bookmarks').isArray().withMessage('Bookmarks array is required'),
  
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { bookmarks } = req.body;
      // Verify all bookmarks belong to the user
      const userBookmarks = bookmarks.map(b => ({
        ...b,
        user_id: req.user.id
      }));
      
      Bookmark.updateOrder(userBookmarks);
      res.json({ message: 'Bookmark order updated successfully' });
    } catch (error) {
      console.error('Error updating bookmark order:', error);
      res.status(500).json({ message: 'Error updating bookmark order' });
    }
  }
]);

export default router;

