-- Add master cipher key column to users table
-- This key is used to encrypt/decrypt all notes for the user
ALTER TABLE users ADD COLUMN notes_cipher_key TEXT;






