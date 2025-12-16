import Database from 'better-sqlite3';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const DB_PATH = process.env.DB_PATH || join(__dirname, '../../data/dashy.db');

const db = new Database(DB_PATH);

const username = process.argv[2];

if (!username) {
  console.error('Usage: node remove-cipher-key.js <username>');
  process.exit(1);
}

try {
  // Find user
  const findStmt = db.prepare('SELECT id, username, email FROM users WHERE username = ?');
  const user = findStmt.get(username);
  
  if (!user) {
    console.error(`User "${username}" not found.`);
    process.exit(1);
  }
  
  console.log(`Found user: ${user.username} (ID: ${user.id}, Email: ${user.email})`);
  
  // Remove cipher key
  const updateStmt = db.prepare('UPDATE users SET notes_cipher_key = NULL WHERE id = ?');
  const result = updateStmt.run(user.id);
  
  if (result.changes > 0) {
    console.log(`Successfully removed cipher key for user "${username}".`);
    console.log(`The user will no longer be able to decrypt their notes.`);
  } else {
    console.log(`No cipher key was set for user "${username}" (or it was already NULL).`);
  }
  
  db.close();
} catch (error) {
  console.error('Error:', error.message);
  db.close();
  process.exit(1);
}

