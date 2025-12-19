-- Add include_attachment column to shared_notes table
ALTER TABLE shared_notes ADD COLUMN include_attachment INTEGER DEFAULT 0;

