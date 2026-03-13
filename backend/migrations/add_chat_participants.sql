-- Create chat_participants table
CREATE TABLE IF NOT EXISTS chat_participants (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    chat_session_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    cipher_key_encrypted TEXT NOT NULL,
    joined_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    cipher_key_acknowledged INTEGER DEFAULT 0,
    last_read_at DATETIME,
    FOREIGN KEY (chat_session_id) REFERENCES chat_sessions(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE(chat_session_id, user_id)
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_chat_participants_session ON chat_participants(chat_session_id, user_id);
CREATE INDEX IF NOT EXISTS idx_chat_participants_user ON chat_participants(user_id);


