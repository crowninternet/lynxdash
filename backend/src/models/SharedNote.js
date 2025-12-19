import db from '../config/database.js';
import crypto from 'crypto';
import Note from './Note.js';
import NoteAttachment from './NoteAttachment.js';
import { decryptNote } from '../utils/encryption.js';

class SharedNote {
  /**
   * Generate a unique share token
   */
  static generateShareToken() {
    return crypto.randomBytes(32).toString('hex');
  }

  /**
   * Create a shared note link
   */
  static create(noteId, userId, recipientEmail, expiresAfterVisits = null, expiresAfterTime = null, includeAttachment = false) {
    const shareToken = this.generateShareToken();
    
    // Calculate expiration timestamp if expiresAfterTime is provided (in seconds)
    let expiresAt = null;
    if (expiresAfterTime) {
      const expiresDate = new Date();
      expiresDate.setSeconds(expiresDate.getSeconds() + expiresAfterTime);
      expiresAt = expiresDate.toISOString();
    }

    const stmt = db.prepare(`
      INSERT INTO shared_notes (note_id, user_id, share_token, recipient_email, expires_after_visits, expires_after_time, expires_at, visit_count, include_attachment)
      VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
    `);
    
    const result = stmt.run(noteId, userId, shareToken, recipientEmail, expiresAfterVisits, expiresAfterTime, expiresAt, includeAttachment ? 1 : 0);
    
    return {
      id: result.lastInsertRowid,
      share_token: shareToken,
      note_id: noteId,
      user_id: userId,
      recipient_email: recipientEmail,
      expires_after_visits: expiresAfterVisits,
      expires_after_time: expiresAfterTime,
      expires_at: expiresAt,
      visit_count: 0,
      include_attachment: includeAttachment,
      created_at: new Date().toISOString()
    };
  }

  /**
   * Find shared note by token and check if it's still valid
   */
  static findByToken(shareToken) {
    const stmt = db.prepare(`
      SELECT id, note_id, user_id, share_token, recipient_email, expires_after_visits, expires_after_time, expires_at, visit_count, read_at, read_notification_sent, include_attachment, created_at
      FROM shared_notes
      WHERE share_token = ?
    `);
    
    const sharedNote = stmt.get(shareToken);
    
    if (!sharedNote) {
      return null;
    }

    // Check if expired by visits
    if (sharedNote.expires_after_visits !== null && sharedNote.visit_count >= sharedNote.expires_after_visits) {
      return { ...sharedNote, expired: true, reason: 'visit_limit' };
    }

    // Check if expired by time
    if (sharedNote.expires_at) {
      const expiresDate = new Date(sharedNote.expires_at);
      if (Date.now() > expiresDate.getTime()) {
        return { ...sharedNote, expired: true, reason: 'time_limit' };
      }
    }

    return { ...sharedNote, expired: false };
  }

  /**
   * Increment visit count for a shared note and update read timestamp
   * Returns current read time for notification purposes
   */
  static incrementVisitCount(shareToken) {
    // Get current state
    const checkStmt = db.prepare(`
      SELECT read_at, visit_count FROM shared_notes WHERE share_token = ?
    `);
    const current = checkStmt.get(shareToken);
    
    // Always update read_at to current time on each access
    const readAt = new Date().toISOString();
    const isFirstRead = !current.read_at;
    
    const stmt = db.prepare(`
      UPDATE shared_notes
      SET visit_count = visit_count + 1,
          read_at = ?
      WHERE share_token = ?
    `);
    stmt.run(readAt, shareToken);
    
    return { isFirstRead, readAt };
  }

  /**
   * Get shared note with decrypted content
   */
  static getSharedNoteContent(shareToken) {
    const sharedNote = this.findByToken(shareToken);
    
    if (!sharedNote) {
      return null;
    }

    if (sharedNote.expired) {
      return { expired: true, reason: sharedNote.reason };
    }

    // Get the note and decrypt it
    const note = Note.findById(sharedNote.note_id, sharedNote.user_id);
    if (!note) {
      return null;
    }

    // Decrypt the note content
    const masterKey = Note.getUserMasterKey(sharedNote.user_id);
    if (!masterKey) {
      return null;
    }

    try {
      const decryptedContent = decryptNote(note.encrypted_content, masterKey);
      
      // Increment visit count and mark as read if first visit
      const { isFirstRead, readAt } = this.incrementVisitCount(shareToken);
      
      // Get attachment info if include_attachment is true
      let attachment = null;
      if (sharedNote.include_attachment) {
        try {
          const attachmentMetadata = NoteAttachment.findByNoteId(sharedNote.note_id, sharedNote.user_id);
          if (attachmentMetadata) {
            attachment = {
              id: attachmentMetadata.id,
              filename: attachmentMetadata.filename,
              mime_type: attachmentMetadata.mime_type,
              file_size: attachmentMetadata.file_size,
              created_at: attachmentMetadata.created_at
            };
          }
        } catch (attachmentError) {
          console.error('[SharedNote.getSharedNoteContent] Error fetching attachment:', attachmentError);
          // Don't fail if attachment fetch fails, just continue without it
        }
      }
      
      return {
        expired: false,
        note: {
          id: note.id,
          title: note.title,
          description: note.description,
          content: decryptedContent,
          icon_url: note.icon_url,
          created_at: note.created_at,
          updated_at: note.updated_at
        },
        sharedNote: {
          user_id: sharedNote.user_id, // Include user_id for notification
          recipient_email: sharedNote.recipient_email,
          visit_count: sharedNote.visit_count + 1, // Already incremented
          expires_after_visits: sharedNote.expires_after_visits,
          expires_at: sharedNote.expires_at,
          read_at: readAt || sharedNote.read_at,
          is_first_read: isFirstRead,
          include_attachment: sharedNote.include_attachment === 1 || sharedNote.include_attachment === true
        },
        attachment: attachment
      };
    } catch (error) {
      console.error('[SharedNote.getSharedNoteContent] Error decrypting note:', error);
      return null;
    }
  }

  /**
   * Get all shared notes for a user
   */
  static findAllByUserId(userId) {
    const stmt = db.prepare(`
      SELECT id, note_id, user_id, share_token, recipient_email, expires_after_visits, expires_after_time, expires_at, visit_count, read_at, read_notification_sent, include_attachment, created_at
      FROM shared_notes
      WHERE user_id = ?
      ORDER BY created_at DESC
    `);
    return stmt.all(userId);
  }

  /**
   * Mark read notification as sent for a shared note
   */
  static markReadNotificationSent(shareToken) {
    const stmt = db.prepare(`
      UPDATE shared_notes
      SET read_notification_sent = 1
      WHERE share_token = ?
    `);
    stmt.run(shareToken);
  }

  /**
   * Get all shared notes that have been read but notification not yet sent
   */
  static findReadNotesPendingNotification() {
    const stmt = db.prepare(`
      SELECT id, note_id, user_id, share_token, recipient_email, read_at, created_at
      FROM shared_notes
      WHERE read_at IS NOT NULL
        AND read_notification_sent = 0
      ORDER BY read_at ASC
    `);
    return stmt.all();
  }

  /**
   * Delete a shared note
   */
  static delete(shareToken, userId) {
    const stmt = db.prepare(`
      DELETE FROM shared_notes
      WHERE share_token = ? AND user_id = ?
    `);
    const result = stmt.run(shareToken, userId);
    return result.changes > 0;
  }
}

export default SharedNote;

