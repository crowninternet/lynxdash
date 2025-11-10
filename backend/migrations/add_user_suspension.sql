-- Add is_suspended column to users table
ALTER TABLE users ADD COLUMN is_suspended INTEGER DEFAULT 0;

-- Add unsuspend_requests table for tracking unsuspend requests from suspended users
CREATE TABLE IF NOT EXISTS unsuspend_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    requested_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    status TEXT DEFAULT 'pending', -- 'pending', 'approved', 'rejected'
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_unsuspend_requests_user_id ON unsuspend_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_unsuspend_requests_status ON unsuspend_requests(status);

