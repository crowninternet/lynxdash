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

// Run zip_code migration if column doesn't exist
try {
  const zipCodeMigrationPath = join(__dirname, '../../migrations/add_zip_code.sql');
  const zipCodeMigrationSQL = readFileSync(zipCodeMigrationPath, 'utf8');
  db.exec(zipCodeMigrationSQL);
} catch (error) {
  // Column might already exist, ignore error
  if (!error.message.includes('duplicate column')) {
    console.warn('Zip code migration warning:', error.message);
  }
}

// Run is_admin migration if column doesn't exist
try {
  const isAdminMigrationPath = join(__dirname, '../../migrations/add_is_admin.sql');
  const isAdminMigrationSQL = readFileSync(isAdminMigrationPath, 'utf8');
  db.exec(isAdminMigrationSQL);
} catch (error) {
  // Column might already exist, ignore error
  if (!error.message.includes('duplicate column')) {
    console.warn('Is admin migration warning:', error.message);
  }
}

// Run user suspension migration if column doesn't exist
try {
  const suspensionMigrationPath = join(__dirname, '../../migrations/add_user_suspension.sql');
  const suspensionMigrationSQL = readFileSync(suspensionMigrationPath, 'utf8');
  db.exec(suspensionMigrationSQL);
} catch (error) {
  // Column might already exist, ignore error
  if (!error.message.includes('duplicate column') && !error.message.includes('already exists')) {
    console.warn('User suspension migration warning:', error.message);
  }
}

// Run email verification migration if columns don't exist
try {
  const emailVerificationMigrationPath = join(__dirname, '../../migrations/add_email_verification.sql');
  const emailVerificationMigrationSQL = readFileSync(emailVerificationMigrationPath, 'utf8');
  db.exec(emailVerificationMigrationSQL);
} catch (error) {
  // Columns might already exist, ignore error
  if (!error.message.includes('duplicate column')) {
    console.warn('Email verification migration warning:', error.message);
  }
}

// Run last login migration if column doesn't exist
try {
  const lastLoginMigrationPath = join(__dirname, '../../migrations/add_last_login.sql');
  const lastLoginMigrationSQL = readFileSync(lastLoginMigrationPath, 'utf8');
  db.exec(lastLoginMigrationSQL);
} catch (error) {
  // Column might already exist, ignore error
  if (!error.message.includes('duplicate column')) {
    console.warn('Last login migration warning:', error.message);
  }
}

// Verify all existing users who were created before email verification was implemented
// Users without a verification_code are considered pre-existing and should be auto-verified
try {
  const verifyExistingUsersPath = join(__dirname, '../../migrations/verify_existing_users.sql');
  const verifyExistingUsersSQL = readFileSync(verifyExistingUsersPath, 'utf8');
  db.exec(verifyExistingUsersSQL);
  console.log('Existing users verified successfully');
} catch (error) {
  // Migration might have already run, ignore error
  if (!error.message.includes('no such file')) {
    console.warn('Verify existing users migration warning:', error.message);
  }
}

// Run notes cipher key migration if column doesn't exist
try {
  const notesCipherKeyMigrationPath = join(__dirname, '../../migrations/add_notes_cipher_key.sql');
  const notesCipherKeyMigrationSQL = readFileSync(notesCipherKeyMigrationPath, 'utf8');
  db.exec(notesCipherKeyMigrationSQL);
} catch (error) {
  // Column might already exist, ignore error
  if (!error.message.includes('duplicate column')) {
    console.warn('Notes cipher key migration warning:', error.message);
  }
}

// Run notes migration if tables don't exist
try {
  const notesMigrationPath = join(__dirname, '../../migrations/add_notes.sql');
  const notesMigrationSQL = readFileSync(notesMigrationPath, 'utf8');
  db.exec(notesMigrationSQL);
} catch (error) {
  // Tables might already exist, ignore error
  if (!error.message.includes('already exists')) {
    console.warn('Notes migration warning:', error.message);
  }
}

// Run notes icon migration if column doesn't exist
try {
  const notesIconMigrationPath = join(__dirname, '../../migrations/add_notes_icon.sql');
  const notesIconMigrationSQL = readFileSync(notesIconMigrationPath, 'utf8');
  db.exec(notesIconMigrationSQL);
} catch (error) {
  // Column might already exist, ignore error
  if (!error.message.includes('duplicate column')) {
    console.warn('Notes icon migration warning:', error.message);
  }
}

// Run note attachments migration if table doesn't exist
try {
  const noteAttachmentsMigrationPath = join(__dirname, '../../migrations/add_note_attachments.sql');
  const noteAttachmentsMigrationSQL = readFileSync(noteAttachmentsMigrationPath, 'utf8');
  db.exec(noteAttachmentsMigrationSQL);
} catch (error) {
  // Table might already exist, ignore error
  if (!error.message.includes('already exists')) {
    console.warn('Note attachments migration warning:', error.message);
  }
}

// Run shared note include attachment migration if column doesn't exist
try {
  const sharedNoteIncludeAttachmentMigrationPath = join(__dirname, '../../migrations/add_shared_note_include_attachment.sql');
  const sharedNoteIncludeAttachmentMigrationSQL = readFileSync(sharedNoteIncludeAttachmentMigrationPath, 'utf8');
  db.exec(sharedNoteIncludeAttachmentMigrationSQL);
} catch (error) {
  // Column might already exist, ignore error
  if (!error.message.includes('duplicate column')) {
    console.warn('Shared note include attachment migration warning:', error.message);
  }
}

// Run shared notes migration if table doesn't exist
try {
  const sharedNotesMigrationPath = join(__dirname, '../../migrations/add_shared_notes.sql');
  const sharedNotesMigrationSQL = readFileSync(sharedNotesMigrationPath, 'utf8');
  db.exec(sharedNotesMigrationSQL);
} catch (error) {
  // Table might already exist, ignore error
  if (!error.message.includes('already exists')) {
    console.warn('Shared notes migration warning:', error.message);
  }
}

// Run user first/last name migration if columns don't exist
try {
  const userFirstLastMigrationPath = join(__dirname, '../../migrations/add_user_first_last_name.sql');
  const userFirstLastMigrationSQL = readFileSync(userFirstLastMigrationPath, 'utf8');
  db.exec(userFirstLastMigrationSQL);
} catch (error) {
  // Columns might already exist, ignore error
  if (!error.message.includes('duplicate column')) {
    console.warn('User first/last name migration warning:', error.message);
  }
}

// Run pending email migration if column doesn't exist
try {
  const pendingEmailMigrationPath = join(__dirname, '../../migrations/add_pending_email.sql');
  const pendingEmailMigrationSQL = readFileSync(pendingEmailMigrationPath, 'utf8');
  db.exec(pendingEmailMigrationSQL);
} catch (error) {
  // Column might already exist, ignore error
  if (!error.message.includes('duplicate column')) {
    console.warn('Pending email migration warning:', error.message);
  }
}

// Run shared note read tracking migration if columns don't exist
try {
  const sharedNoteReadTrackingPath = join(__dirname, '../../migrations/add_shared_note_read_tracking.sql');
  const sharedNoteReadTrackingSQL = readFileSync(sharedNoteReadTrackingPath, 'utf8');
  db.exec(sharedNoteReadTrackingSQL);
} catch (error) {
  // Columns might already exist, ignore error
  if (!error.message.includes('duplicate column') && !error.message.includes('already exists')) {
    console.warn('Shared note read tracking migration warning:', error.message);
  }
}

// Run favorites migration if columns don't exist
try {
  const favoritesMigrationPath = join(__dirname, '../../migrations/add_favorites.sql');
  const favoritesMigrationSQL = readFileSync(favoritesMigrationPath, 'utf8');
  db.exec(favoritesMigrationSQL);
} catch (error) {
  // Columns might already exist, ignore error
  if (!error.message.includes('duplicate column') && !error.message.includes('already exists')) {
    console.warn('Favorites migration warning:', error.message);
  }
}

// Run MFA migration if columns don't exist
try {
  const mfaMigrationPath = join(__dirname, '../../migrations/add_mfa.sql');
  const mfaMigrationSQL = readFileSync(mfaMigrationPath, 'utf8');
  db.exec(mfaMigrationSQL);
} catch (error) {
  // Columns might already exist, ignore error
  if (!error.message.includes('duplicate column') && !error.message.includes('already exists')) {
    console.warn('MFA migration warning:', error.message);
  }
}

// Run chat sessions migration if table doesn't exist
try {
  const chatSessionsMigrationPath = join(__dirname, '../../migrations/add_chat_sessions.sql');
  const chatSessionsMigrationSQL = readFileSync(chatSessionsMigrationPath, 'utf8');
  db.exec(chatSessionsMigrationSQL);
} catch (error) {
  // Table might already exist, ignore error
  if (!error.message.includes('already exists')) {
    console.warn('Chat sessions migration warning:', error.message);
  }
}

// Run chat participants migration if table doesn't exist
try {
  const chatParticipantsMigrationPath = join(__dirname, '../../migrations/add_chat_participants.sql');
  const chatParticipantsMigrationSQL = readFileSync(chatParticipantsMigrationPath, 'utf8');
  db.exec(chatParticipantsMigrationSQL);
} catch (error) {
  // Table might already exist, ignore error
  if (!error.message.includes('already exists')) {
    console.warn('Chat participants migration warning:', error.message);
  }
}

// Run chat messages migration if table doesn't exist
try {
  const chatMessagesMigrationPath = join(__dirname, '../../migrations/add_chat_messages.sql');
  const chatMessagesMigrationSQL = readFileSync(chatMessagesMigrationPath, 'utf8');
  db.exec(chatMessagesMigrationSQL);
} catch (error) {
  // Table might already exist, ignore error
  if (!error.message.includes('already exists')) {
    console.warn('Chat messages migration warning:', error.message);
  }
}

// Run chat invite visibility migration if column doesn't exist
try {
  const chatInviteVisibilityMigrationPath = join(__dirname, '../../migrations/add_chat_invite_visibility.sql');
  const chatInviteVisibilityMigrationSQL = readFileSync(chatInviteVisibilityMigrationPath, 'utf8');
  db.exec(chatInviteVisibilityMigrationSQL);
} catch (error) {
  // Column might already exist, ignore error
  if (!error.message.includes('duplicate column')) {
    console.warn('Chat invite visibility migration warning:', error.message);
  }
}

// Run chat attachments migration if table doesn't exist
try {
  const chatAttachmentsMigrationPath = join(__dirname, '../../migrations/add_chat_attachments.sql');
  const chatAttachmentsMigrationSQL = readFileSync(chatAttachmentsMigrationPath, 'utf8');
  db.exec(chatAttachmentsMigrationSQL);
} catch (error) {
  // Table might already exist, ignore error
  if (!error.message.includes('already exists')) {
    console.warn('Chat attachments migration warning:', error.message);
  }
}

console.log('Database initialized successfully');

export default db;

