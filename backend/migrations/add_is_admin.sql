-- Add is_admin column to users table for admin/super user functionality
ALTER TABLE users ADD COLUMN is_admin INTEGER DEFAULT 0;

