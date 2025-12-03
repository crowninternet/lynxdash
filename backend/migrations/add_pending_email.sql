-- Add pending_email column to users table for email change verification
ALTER TABLE users ADD COLUMN pending_email TEXT;


