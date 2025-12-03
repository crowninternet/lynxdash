-- Add is_favorite field to bookmarks table
ALTER TABLE bookmarks ADD COLUMN is_favorite INTEGER DEFAULT 0;

-- Add is_favorite field to notes table
ALTER TABLE notes ADD COLUMN is_favorite INTEGER DEFAULT 0;

-- Create indexes for better performance when filtering favorites
CREATE INDEX IF NOT EXISTS idx_bookmarks_is_favorite ON bookmarks(user_id, is_favorite);
CREATE INDEX IF NOT EXISTS idx_notes_is_favorite ON notes(user_id, is_favorite);


