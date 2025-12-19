import express from 'express';
import { body, validationResult } from 'express-validator';
import SharedNote from '../models/SharedNote.js';
import Note from '../models/Note.js';
import NoteAttachment from '../models/NoteAttachment.js';
import User from '../models/User.js';
import { authenticateToken } from '../middleware/auth.js';
import emailService from '../services/email.js';

const router = express.Router();

// Download attachment from shared note (public, no auth required)
// This route must come before /:token to avoid route conflicts
router.get('/attachment/:token/:attachmentId/download', async (req, res) => {
  try {
    const { token, attachmentId } = req.params;
    console.log('[SharedNote] Download attachment request:', { token: token.substring(0, 8) + '...', attachmentId });
    
    // Verify shared note exists and is valid
    const sharedNote = SharedNote.findByToken(token);
    if (!sharedNote) {
      console.log('[SharedNote] Shared note not found for token:', token.substring(0, 8) + '...');
      return res.status(404).json({ message: 'Shared note not found' });
    }
    
    // Verify include_attachment is true
    if (!sharedNote.include_attachment) {
      console.log('[SharedNote] Attachment not included in shared note');
      return res.status(403).json({ message: 'Attachment not included in this shared note' });
    }
    
    // Allow attachment download even if note view has expired
    // The attachment was included when shared, so it should remain accessible
    // Only check for time-based expiration (not visit-based, since download doesn't count as a view)
    if (sharedNote.expired && sharedNote.reason === 'time_limit') {
      console.log('[SharedNote] Shared note expired due to time limit');
      return res.status(410).json({ 
        message: 'This shared note link has expired due to time limit',
        reason: 'time_limit'
      });
    }
    
    // Get and decrypt attachment
    const attachment = NoteAttachment.findByIdDecrypted(parseInt(attachmentId), sharedNote.user_id);
    
    if (!attachment || attachment.note_id !== sharedNote.note_id) {
      console.log('[SharedNote] Attachment not found or mismatch:', { attachmentId, noteId: attachment?.note_id, sharedNoteId: sharedNote.note_id });
      return res.status(404).json({ message: 'Attachment not found or does not belong to this note' });
    }
    
    console.log('[SharedNote] Sending attachment:', { filename: attachment.filename, size: attachment.file_size, mimeType: attachment.mime_type });
    
    // Set headers for file download
    res.setHeader('Content-Type', attachment.mime_type);
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(attachment.filename)}"`);
    res.setHeader('Content-Length', attachment.file_size);
    res.setHeader('Cache-Control', 'no-cache');
    
    res.send(attachment.data); // Send the decrypted binary data
  } catch (error) {
    console.error('[SharedNote] Error downloading shared note attachment:', error);
    if (error.message.includes('cipher key')) {
      return res.status(400).json({ message: error.message });
    }
    res.status(500).json({ message: 'Failed to download attachment' });
  }
});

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

    // Send notification to sender every time the note is viewed
    console.log('[SharedNote] Note viewed, preparing notification:', {
      token: token.substring(0, 8) + '...',
      noteTitle: result.note.title,
      recipientEmail: result.sharedNote.recipient_email,
      readAt: result.sharedNote.read_at,
      visitCount: result.sharedNote.visit_count,
      userId: result.sharedNote.user_id,
      isFirstRead: result.sharedNote.is_first_read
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
        console.log('[SharedNote] Sending read notification email to:', sender.email, 'for visit #', result.sharedNote.visit_count);
        // Send notification email asynchronously (don't wait for it)
        emailService.sendSharedNoteReadNotification(
          sender.email,
          result.note.title,
          result.sharedNote.recipient_email,
          result.sharedNote.read_at,
          result.sharedNote.visit_count
        ).then(() => {
          console.log('[SharedNote] Read notification email sent successfully for visit #', result.sharedNote.visit_count);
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
  body('include_attachment').optional().isBoolean().withMessage('include_attachment must be a boolean'),
  
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        message: 'Validation failed',
        errors: errors.array() 
      });
    }

    try {
      const { note_id, recipient_email, expires_after_visits, expires_after_time, include_attachment } = req.body;

      // Verify note belongs to user
      const note = Note.findById(note_id, req.user.id);
      if (!note) {
        return res.status(404).json({ message: 'Note not found' });
      }

      // Verify note has attachment if include_attachment is true
      if (include_attachment) {
        const attachment = NoteAttachment.findByNoteId(note_id, req.user.id);
        if (!attachment) {
          return res.status(400).json({ message: 'Note does not have an attachment to include' });
        }
      }

      // Create shared note
      const sharedNote = SharedNote.create(
        note_id,
        req.user.id,
        recipient_email,
        expires_after_visits || null,
        expires_after_time || null,
        include_attachment || false
      );

      // Generate share URL (ensure https://)
      const host = req.get('host');
      const shareUrl = `https://${host}/shared-note/${sharedNote.share_token}`;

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

