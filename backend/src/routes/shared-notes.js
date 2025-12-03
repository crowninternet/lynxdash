import express from 'express';
import { body, validationResult } from 'express-validator';
import SharedNote from '../models/SharedNote.js';
import Note from '../models/Note.js';
import User from '../models/User.js';
import { authenticateToken } from '../middleware/auth.js';
import emailService from '../services/email.js';

const router = express.Router();

// Get shared note content (public, no auth required) - must be before authenticated routes
router.get('/:token', async (req, res) => {
  try {
    const { token } = req.params;
    const result = SharedNote.getSharedNoteContent(token);

    if (!result) {
      return res.status(404).json({ message: 'Shared note not found' });
    }

    if (result.expired) {
      return res.status(410).json({ 
        message: 'This shared note link has expired',
        reason: result.reason === 'visit_limit' ? 'visit_limit' : 'time_limit'
      });
    }

    // If this is the first read, send notification to the sender
    if (result.sharedNote.is_first_read) {
      console.log('[SharedNote] First read detected, preparing notification:', {
        token: token.substring(0, 8) + '...',
        noteTitle: result.note.title,
        recipientEmail: result.sharedNote.recipient_email,
        readAt: result.sharedNote.read_at,
        userId: result.sharedNote.user_id
      });
      
      try {
        // Use user_id from the result (already fetched before incrementing visit count)
        const sender = User.findById(result.sharedNote.user_id);
        console.log('[SharedNote] Sender lookup:', {
          userId: result.sharedNote.user_id,
          senderFound: !!sender,
          email: sender?.email,
          hasEmail: !!sender?.email
        });
        
        if (sender && sender.email) {
          console.log('[SharedNote] Sending read notification email to:', sender.email);
          // Send notification email asynchronously (don't wait for it)
          emailService.sendSharedNoteReadNotification(
            sender.email,
            result.note.title,
            result.sharedNote.recipient_email,
            result.sharedNote.read_at
          ).then(() => {
            console.log('[SharedNote] Read notification email sent successfully');
            // Mark notification as sent
            SharedNote.markReadNotificationSent(token);
          }).catch((emailError) => {
            console.error('[SharedNote] Error sending read notification email:', emailError);
            // Don't fail the request if email fails
          });
        } else {
          console.warn('[SharedNote] Cannot send notification: sender not found or has no email', {
            userId: result.sharedNote.user_id,
            senderFound: !!sender
          });
        }
      } catch (notificationError) {
        console.error('[SharedNote] Error processing read notification:', notificationError);
        // Don't fail the request if notification fails
      }
    } else {
      console.log('[SharedNote] Not first read, skipping notification:', {
        token: token.substring(0, 8) + '...',
        isFirstRead: result.sharedNote.is_first_read,
        readAt: result.sharedNote.read_at
      });
    }

    res.json(result);
  } catch (error) {
    console.error('Error fetching shared note:', error);
    res.status(500).json({ message: 'Error fetching shared note' });
  }
});

// All routes below require authentication
router.use(authenticateToken);

// Create a shared note link and send email
router.post('/share', [
  body('note_id').isInt().withMessage('Note ID must be an integer'),
  body('recipient_email').isEmail().normalizeEmail().withMessage('Valid email address is required'),
  body('expires_after_visits').optional().isInt({ min: 1 }).withMessage('Visit limit must be a positive integer'),
  body('expires_after_time').optional().isInt({ min: 1 }).withMessage('Time limit must be a positive integer (in seconds)'),
  
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation failed',
        errors: errors.array() 
      });
    }

    try {
      const { note_id, recipient_email, expires_after_visits, expires_after_time } = req.body;

      // Verify note belongs to user
      const note = Note.findById(note_id, req.user.id);
      if (!note) {
        return res.status(404).json({ message: 'Note not found' });
      }

      // Create shared note
      const sharedNote = SharedNote.create(
        note_id,
        req.user.id,
        recipient_email,
        expires_after_visits || null,
        expires_after_time || null
      );

      // Generate share URL
      const shareUrl = `${req.protocol}://${req.get('host')}/shared-note/${sharedNote.share_token}`;

      // Get user info for email
      const user = await User.findById(req.user.id);
      const senderInfo = user 
        ? (user.first_name && user.last_name 
            ? `${user.first_name} ${user.last_name}` 
            : user.email || 'Someone')
        : 'Someone';

      // Send email
      try {
        await emailService.sendSharedNoteEmail(
          recipient_email,
          note.title,
          shareUrl,
          senderInfo,
          expires_after_visits,
          expires_after_time
        );
      } catch (emailError) {
        console.error('Error sending shared note email:', emailError);
        // Delete the shared note if email fails
        SharedNote.delete(sharedNote.share_token, req.user.id);
        return res.status(500).json({ 
          message: 'Error sending email. Please check SendGrid configuration.' 
        });
      }

      res.status(201).json({
        message: 'Note shared successfully',
        share_token: sharedNote.share_token,
        share_url: shareUrl
      });
    } catch (error) {
      console.error('Error sharing note:', error);
      res.status(500).json({ message: 'Error sharing note' });
    }
  }
]);

// Get all shared notes for current user
router.get('/', (req, res) => {
  try {
    const sharedNotes = SharedNote.findAllByUserId(req.user.id);
    res.json(sharedNotes);
  } catch (error) {
    console.error('Error fetching shared notes:', error);
    res.status(500).json({ message: 'Error fetching shared notes' });
  }
});

// Delete a shared note
router.delete('/:token', (req, res) => {
  try {
    const { token } = req.params;
    const deleted = SharedNote.delete(token, req.user.id);
    
    if (!deleted) {
      return res.status(404).json({ message: 'Shared note not found' });
    }

    res.json({ message: 'Shared note deleted successfully' });
  } catch (error) {
    console.error('Error deleting shared note:', error);
    res.status(500).json({ message: 'Error deleting shared note' });
  }
});

export default router;

