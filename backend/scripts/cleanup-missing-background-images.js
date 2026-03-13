import db from '../src/config/database.js';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const uploadsDir = join(__dirname, '../uploads/images');

// Get all users with background images
const stmt = db.prepare('SELECT id, username, background_image FROM users WHERE background_image IS NOT NULL');
const users = stmt.all();

console.log(`Checking ${users.length} users with background images...\n`);

let cleanedCount = 0;

for (const user of users) {
  if (user.background_image) {
    // Extract filename from path
    const filename = user.background_image.split('/').pop();
    const filePath = join(uploadsDir, filename);
    
    if (!fs.existsSync(filePath)) {
      console.log(`Missing file for user ${user.username} (ID: ${user.id}): ${user.background_image}`);
      console.log(`  Expected file: ${filePath}`);
      
      // Clear the background_image reference in the database
      const updateStmt = db.prepare('UPDATE users SET background_image = NULL WHERE id = ?');
      updateStmt.run(user.id);
      cleanedCount++;
      console.log(`  ✓ Cleared background_image reference from database\n`);
    }
  }
}

console.log(`\nCleaned up ${cleanedCount} invalid background image reference(s)`);
db.close();


