import express from 'express';
import multer from 'multer';
import NoteAttachment from '../models/NoteAttachment.js';
import Note from '../models/Note.js';
import { authenticateToken } from '../middleware/auth.js';
import { scanFile } from '../utils/fileSecurity.js';
import { checkStorageAvailable } from '../utils/storage.js';

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

// Rate limiting is applied in server.js for POST /attachments routes

// Configure multer for memory storage (we'll encrypt and store in DB, not filesystem)
const storage = multer.memoryStorage();

// File validation
const allowedMimeTypes = [
  // Documents
  'application/pdf', // PDF
  'application/msword', // Word .doc
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // Word .docx
  'application/vnd.ms-excel', // Excel .xls
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // Excel .xlsx
  'application/vnd.ms-powerpoint', // PowerPoint .ppt
  'application/vnd.openxmlformats-officedocument.presentationml.presentation', // PowerPoint .pptx
  'text/csv', // CSV
  'application/csv', // CSV (alternative MIME type)
  'text/comma-separated-values', // CSV (alternative MIME type)
  'text/x-csv', // CSV (alternative MIME type)
  // Images
  'image/jpeg', 'image/png', 'image/gif', 'image/webp', // Images
  // Video
  'video/mp4', // MP4
  'video/x-msvideo', // AVI
  'video/quicktime', // MOV
  'video/x-matroska', // MKV
  'video/webm', // WebM
  // Audio
  'audio/mpeg', // MP3
  'audio/wav', // WAV
  'audio/x-wav', // WAV (alternative)
  'audio/ogg', // OGG
  'audio/webm', // WebM audio
  'audio/aac', // AAC
  'audio/flac', // FLAC
  // Archives
  'application/zip', // ZIP
  'application/x-rar-compressed', // RAR
  'application/x-7z-compressed', // 7Z
  'application/x-tar', // TAR
  'application/gzip', // GZIP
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
    const fileType = file.mimetype || 'unknown';
    cb(new Error(`File type rejected: "${fileType}" is not allowed. Supported types: PDF, Images (JPEG, PNG, GIF, WebP), Word, Excel, PowerPoint, CSV, Video (MP4, AVI, MOV, MKV, WebM), Audio (MP3, WAV, OGG, AAC, FLAC), Archives (ZIP, RAR, 7Z, TAR, GZIP)`), false);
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

// Error handling middleware for multer errors
const handleMulterError = (err, req, res, next) => {
  if (err) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        message: 'File size rejected: File exceeds 100MB limit. Maximum allowed size is 100MB.',
        reason: 'file_size_exceeded',
        maxSize: '100MB'
      });
    }
    if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      return res.status(400).json({
        message: 'File upload rejected: Unexpected file field. Please use the "file" field name.',
        reason: 'invalid_field_name'
      });
    }
    // Handle fileFilter errors (file type rejection)
    if (err.message && err.message.includes('File type rejected')) {
      return res.status(400).json({
        message: err.message,
        reason: 'file_type_rejected'
      });
    }
    // Handle other multer errors
    return res.status(400).json({
      message: err.message || 'File upload failed',
      reason: 'upload_error'
    });
  }
  next();
};

// Upload file attachment for a note
router.post('/:noteId/attachments', upload.single('file'), handleMulterError, async (req, res) => {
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

    // Check storage limit before upload
    const storageCheck = await checkStorageAvailable(userId, req.file.size);
    if (!storageCheck.canAdd) {
      return res.status(413).json({
        message: 'Storage limit exceeded. Please free up space by removing files, notes, or bookmarks before uploading.',
        storageUsed: storageCheck.totalUsed,
        storageLimit: storageCheck.maxStorage,
        fileSize: req.file.size,
        available: storageCheck.available
      });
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
      
      // Create detailed error message
      let errorMessage = 'File upload rejected: ';
      if (scanResult.issues.length > 0) {
        errorMessage += scanResult.issues.join('; ');
      } else {
        errorMessage += 'Security validation failed';
      }
      
      return res.status(400).json({
        message: errorMessage,
        issues: scanResult.issues,
        filename: req.file.originalname,
        reason: 'security_scan_failed'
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

