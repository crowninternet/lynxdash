-- Add zip_code column to users table for weather location preference
-- No default value - existing accounts keep NULL, new accounts will get default in User.create()
ALTER TABLE users ADD COLUMN zip_code TEXT;

