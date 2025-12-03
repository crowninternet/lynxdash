-- Create shared_notes table for note sharing functionality
CREATE TABLE IF NOT EXISTS shared_notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  note_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  share_token TEXT NOT NULL UNIQUE,
  recipient_email TEXT NOT NULL,
  expires_after_visits INTEGER NULL, -- NULL means no visit limit
  expires_after_time INTEGER NULL, -- NULL means no time limit (stored as seconds)
  expires_at TIMESTAMP NULL, -- Calculated expiration timestamp
  visit_count INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (note_id) REFERENCES notes(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_shared_notes_token ON shared_notes(share_token);
CREATE INDEX IF NOT EXISTS idx_shared_notes_note_id ON shared_notes(note_id);
CREATE INDEX IF NOT EXISTS idx_shared_notes_user_id ON shared_notes(user_id);


