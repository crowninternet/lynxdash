import db from '../config/database.js';
import User from '../models/User.js';
import { promises as fsPromises } from 'fs';
import fs from 'fs';
import { join, basename } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const MAX_STORAGE = 500 * 1024 * 1024; // 500MB
const uploadsDir = join(__dirname, '../../uploads/images');

/**
 * Calculate current storage usage for a user
 * @param {number} userId - User ID
 * @returns {Promise<Object>} Storage usage information
 */
export async function calculateStorageUsage(userId) {
  let totalUsed = 0;
  const breakdown = {
    notes: 0,
    attachments: 0,
    backgroundImage: 0,
    bookmarks: 0
  };
  
  // Notes storage (encrypted_content BLOB size)
  const notesStmt = db.prepare('SELECT SUM(LENGTH(encrypted_content)) as total_size FROM notes WHERE user_id = ?');
  const notesResult = notesStmt.get(userId);
  breakdown.notes = notesResult?.total_size || 0;
  totalUsed += breakdown.notes;
  
  // Attachments storage (encrypted_data BLOB size)
  const attachmentsStmt = db.prepare('SELECT SUM(LENGTH(encrypted_data)) as total_size FROM note_attachments WHERE user_id = ?');
  const attachmentsResult = attachmentsStmt.get(userId);
  breakdown.attachments = attachmentsResult?.total_size || 0;
  totalUsed += breakdown.attachments;
  
  // Background image storage (file size on disk)
  const user = await User.findById(userId);
  if (user && user.background_image) {
    const imagePath = join(uploadsDir, basename(user.background_image));
    if (fs.existsSync(imagePath)) {
      try {
        const stats = await fsPromises.stat(imagePath);
        breakdown.backgroundImage = stats.size;
        totalUsed += breakdown.backgroundImage;
      } catch (err) {
        console.error('Error getting background image size:', err);
      }
    }
  }
  
  // Bookmarks are just metadata (minimal size, estimate ~500 bytes per bookmark)
  const bookmarksStmt = db.prepare('SELECT COUNT(*) as count FROM bookmarks WHERE user_id = ?');
  const bookmarksResult = bookmarksStmt.get(userId);
  breakdown.bookmarks = (bookmarksResult?.count || 0) * 500; // Estimate
  totalUsed += breakdown.bookmarks;
  
  const percentageUsed = (totalUsed / MAX_STORAGE) * 100;
  const remaining = MAX_STORAGE - totalUsed;
  
  return {
    totalUsed,
    maxStorage: MAX_STORAGE,
    remaining,
    percentageUsed: Math.min(100, Math.max(0, percentageUsed)),
    breakdown,
    atLimit: totalUsed >= MAX_STORAGE
  };
}

/**
 * Check if user has enough storage for additional data
 * @param {number} userId - User ID
 * @param {number} additionalBytes - Additional bytes needed
 * @returns {Promise<Object>} Check result with available space
 */
export async function checkStorageAvailable(userId, additionalBytes) {
  const storageInfo = await calculateStorageUsage(userId);
  const available = storageInfo.maxStorage - storageInfo.totalUsed;
  const hasSpace = available >= additionalBytes;
  
  return {
    ...storageInfo,
    available,
    hasSpace,
    canAdd: hasSpace
  };
}

