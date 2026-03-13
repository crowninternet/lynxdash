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

console.log(`Found ${users.length} users with background images:\n`);

for (const user of users) {
  console.log(`User: ${user.username} (ID: ${user.id})`);
  console.log(`  Background image path in DB: ${user.background_image}`);
  
  if (user.background_image) {
    // Extract filename from path
    const filename = user.background_image.split('/').pop();
    const filePath = join(uploadsDir, filename);
    
    console.log(`  Expected file path: ${filePath}`);
    console.log(`  File exists: ${fs.existsSync(filePath) ? 'YES' : 'NO'}`);
    
    if (fs.existsSync(filePath)) {
      const stats = fs.statSync(filePath);
      console.log(`  File size: ${stats.size} bytes`);
    }
  }
  console.log('');
}

db.close();


