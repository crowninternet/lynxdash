-- Add chat_invite_visible column to users table
ALTER TABLE users ADD COLUMN chat_invite_visible INTEGER DEFAULT 1;

-- Create index for better performance
CREATE INDEX IF NOT EXISTS idx_users_chat_invite_visible ON users(chat_invite_visible);


