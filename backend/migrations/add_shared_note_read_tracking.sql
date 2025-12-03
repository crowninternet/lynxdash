-- Add read tracking fields to shared_notes table
ALTER TABLE shared_notes ADD COLUMN read_at TIMESTAMP NULL;
ALTER TABLE shared_notes ADD COLUMN read_notification_sent INTEGER DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_shared_notes_read_at ON shared_notes(read_at);
CREATE INDEX IF NOT EXISTS idx_shared_notes_read_notification ON shared_notes(read_notification_sent, read_at);


