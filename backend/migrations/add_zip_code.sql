-- Add zip_code column to users table for weather location preference
ALTER TABLE users ADD COLUMN zip_code TEXT DEFAULT '85142';

