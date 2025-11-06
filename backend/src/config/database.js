import Database from 'better-sqlite3';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import dotenv from 'dotenv';
import { existsSync, mkdirSync } from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config();

const DB_PATH = process.env.DB_PATH || join(__dirname, '../../data/dashy.db');
const DB_DIR = join(__dirname, '../../data');

// Ensure data directory exists
if (!existsSync(DB_DIR)) {
  mkdirSync(DB_DIR, { recursive: true });
}

const db = new Database(DB_PATH);

// Enable foreign keys
db.pragma('foreign_keys = ON');

// Read and execute migration
const migrationPath = join(__dirname, '../../migrations/init.sql');
const migrationSQL = readFileSync(migrationPath, 'utf8');

db.exec(migrationSQL);

// Run dark mode migration if column doesn't exist
try {
  const darkModeMigrationPath = join(__dirname, '../../migrations/add_dark_mode.sql');
  const darkModeMigrationSQL = readFileSync(darkModeMigrationPath, 'utf8');
  db.exec(darkModeMigrationSQL);
} catch (error) {
  // Column might already exist, ignore error
  if (!error.message.includes('duplicate column')) {
    console.warn('Dark mode migration warning:', error.message);
  }
}

// Run password reset migration if tables don't exist
try {
  const passwordResetMigrationPath = join(__dirname, '../../migrations/add_password_reset.sql');
  const passwordResetMigrationSQL = readFileSync(passwordResetMigrationPath, 'utf8');
  db.exec(passwordResetMigrationSQL);
} catch (error) {
  // Tables might already exist, ignore error
  if (!error.message.includes('already exists')) {
    console.warn('Password reset migration warning:', error.message);
  }
}

// Run background image migration if columns don't exist
try {
  const backgroundImageMigrationPath = join(__dirname, '../../migrations/add_background_image.sql');
  const backgroundImageMigrationSQL = readFileSync(backgroundImageMigrationPath, 'utf8');
  db.exec(backgroundImageMigrationSQL);
} catch (error) {
  // Columns might already exist, ignore error
  if (!error.message.includes('duplicate column')) {
    console.warn('Background image migration warning:', error.message);
  }
}

// Run global settings migration if table doesn't exist
try {
  const globalSettingsMigrationPath = join(__dirname, '../../migrations/add_global_settings.sql');
  const globalSettingsMigrationSQL = readFileSync(globalSettingsMigrationPath, 'utf8');
  db.exec(globalSettingsMigrationSQL);
} catch (error) {
  // Table might already exist, ignore error
  if (!error.message.includes('already exists')) {
    console.warn('Global settings migration warning:', error.message);
  }
}

console.log('Database initialized successfully');

export default db;

