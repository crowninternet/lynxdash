import express from 'express';
import multer from 'multer';
import NoteAttachment from '../models/NoteAttachment.js';
import Note from '../models/Note.js';
import { authenticateToken } from '../middleware/auth.js';
import { scanFile } from '../utils/fileSecurity.js';

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

// Rate limiting is applied in server.js for POST /attachments routes

// Configure multer for memory storage (we'll encrypt and store in DB, not filesystem)
const storage = multer.memoryStorage();

// File validation
const allowedMimeTypes = [
  'application/pdf', // PDF
  'image/jpeg', 'image/png', 'image/gif', 'image/webp', // Images
  'application/msword', // Word .doc
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // Word .docx
  'application/vnd.ms-excel', // Excel .xls
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // Excel .xlsx
  'text/csv', // CSV
  'application/csv', // CSV (alternative MIME type)
  'text/comma-separated-values', // CSV (alternative MIME type)
  'text/x-csv', // CSV (alternative MIME type)
  'application/vnd.ms-excel' // Some systems report CSV as Excel MIME type
];

const fileFilter = (req, file, cb) => {
  // Normalize MIME type for comparison (lowercase)
  const normalizedMimeType = file.mimetype ? file.mimetype.toLowerCase() : '';
  
  // Check if MIME type is in allowed list (case-insensitive)
  const isAllowed = allowedMimeTypes.some(type => type.toLowerCase() === normalizedMimeType);
  
  // Also check file extension as fallback for CSV files (browsers sometimes send different MIME types)
  const fileExtension = file.originalname ? file.originalname.toLowerCase().split('.').pop() : '';
  const isCsvByExtension = fileExtension === 'csv';
  
  // Log for debugging
  console.log('[FileUpload] File validation:', {
    filename: file.originalname,
    mimetype: file.mimetype,
    normalizedMimeType: normalizedMimeType,
    extension: fileExtension,
    isAllowed: isAllowed,
    isCsvByExtension: isCsvByExtension
  });
  
  if (isAllowed || isCsvByExtension) {
    cb(null, true);
  } else {
    console.log('[FileUpload] File rejected:', {
      filename: file.originalname,
      mimetype: file.mimetype,
      allowedTypes: allowedMimeTypes
    });
    cb(new Error(`File type not allowed. Allowed types: PDF, Images (JPEG, PNG, GIF, WebP), Word, Excel, CSV. Received: ${file.mimetype || 'unknown'}`), false);
  }
};

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 100 * 1024 * 1024 // 100MB limit
  },
  fileFilter: fileFilter
});

// Get attachment metadata for a note
router.get('/:noteId/attachments', (req, res) => {
  try {
    const noteId = parseInt(req.params.noteId);
    const userId = req.user.id;

    // Verify user owns the note
    const note = Note.findById(noteId, userId);
    if (!note) {
      return res.status(404).json({ message: 'Note not found' });
    }

    const attachment = NoteAttachment.findByNoteId(noteId, userId);
    if (!attachment) {
      return res.status(404).json({ message: 'No attachment found for this note' });
    }

    res.json(attachment);
  } catch (error) {
    console.error('Error fetching attachment:', error);
    if (error.message.includes('cipher key')) {
      return res.status(400).json({ message: error.message });
    }
    res.status(500).json({ message: 'Error fetching attachment' });
  }
});

// Upload file attachment for a note
router.post('/:noteId/attachments', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file provided' });
    }

    const noteId = parseInt(req.params.noteId);
    const userId = req.user.id;

    // Verify user owns the note
    const note = Note.findById(noteId, userId);
    if (!note) {
      return res.status(404).json({ message: 'Note not found' });
    }

    // Convert file buffer to Buffer if needed
    const fileBuffer = Buffer.isBuffer(req.file.buffer) ? req.file.buffer : Buffer.from(req.file.buffer);

    // Security scan
    const scanResult = await scanFile(
      fileBuffer,
      req.file.originalname,
      req.file.mimetype,
      {
        enableVirusScan: process.env.ENABLE_VIRUS_SCAN === 'true',
        strictMode: true,
      }
    );

    if (!scanResult.safe) {
      console.error('[FileUpload] Security scan failed:', {
        filename: req.file.originalname,
        issues: scanResult.issues,
        warnings: scanResult.warnings,
      });
      return res.status(400).json({
        message: 'File failed security scan',
        issues: scanResult.issues,
      });
    }

    if (scanResult.warnings.length > 0) {
      console.warn('[FileUpload] Security warnings:', {
        filename: req.file.originalname,
        warnings: scanResult.warnings,
      });
    }

    // Check if note already has an attachment (only one file per note)
    const existingAttachment = NoteAttachment.findByNoteId(noteId, userId);
    if (existingAttachment) {
      // Delete existing attachment
      NoteAttachment.delete(existingAttachment.id, userId);
    }

    // Create attachment
    const attachment = NoteAttachment.create(
      noteId,
      userId,
      req.file.originalname,
      req.file.mimetype,
      req.file.size,
      fileBuffer
    );

    res.status(201).json(attachment);
  } catch (error) {
    console.error('Error uploading attachment:', error);
    if (error.message.includes('cipher key')) {
      return res.status(400).json({ message: error.message });
    }
    if (error.message.includes('File type not allowed')) {
      return res.status(400).json({ message: error.message });
    }
    res.status(500).json({ message: 'Error uploading attachment' });
  }
});

// Download file attachment
router.get('/:noteId/attachments/:attachmentId/download', (req, res) => {
  try {
    const noteId = parseInt(req.params.noteId);
    const attachmentId = parseInt(req.params.attachmentId);
    const userId = req.user.id;

    // Verify user owns the note
    const note = Note.findById(noteId, userId);
    if (!note) {
      return res.status(404).json({ message: 'Note not found' });
    }

    // Get attachment with decrypted data
    const attachment = NoteAttachment.findByIdDecrypted(attachmentId, userId);
    if (!attachment || attachment.note_id !== noteId) {
      return res.status(404).json({ message: 'Attachment not found' });
    }

    // Set headers for file download
    res.setHeader('Content-Type', attachment.mime_type);
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(attachment.filename)}"`);
    res.setHeader('Content-Length', attachment.file_size);

    // Send decrypted binary data
    res.send(attachment.data);
  } catch (error) {
    console.error('Error downloading attachment:', error);
    if (error.message.includes('cipher key')) {
      return res.status(400).json({ message: error.message });
    }
    res.status(500).json({ message: 'Error downloading attachment' });
  }
});

// Delete attachment
router.delete('/:noteId/attachments/:attachmentId', (req, res) => {
  try {
    const noteId = parseInt(req.params.noteId);
    const attachmentId = parseInt(req.params.attachmentId);
    const userId = req.user.id;

    // Verify user owns the note
    const note = Note.findById(noteId, userId);
    if (!note) {
      return res.status(404).json({ message: 'Note not found' });
    }

    const deleted = NoteAttachment.delete(attachmentId, userId);
    if (!deleted) {
      return res.status(404).json({ message: 'Attachment not found' });
    }

    res.json({ message: 'Attachment deleted successfully' });
  } catch (error) {
    console.error('Error deleting attachment:', error);
    res.status(500).json({ message: 'Error deleting attachment' });
  }
});

export default router;

