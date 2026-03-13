-- Create chat_messages table
CREATE TABLE IF NOT EXISTS chat_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    chat_session_id INTEGER NOT NULL,
    sender_id INTEGER NOT NULL,
    message_encrypted TEXT NOT NULL,
    message_order INTEGER NOT NULL,
    is_read INTEGER DEFAULT 0,
    read_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (chat_session_id) REFERENCES chat_sessions(id) ON DELETE CASCADE,
    FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_chat_messages_session ON chat_messages(chat_session_id, is_read, created_at);
CREATE INDEX IF NOT EXISTS idx_chat_messages_order ON chat_messages(chat_session_id, message_order);
CREATE INDEX IF NOT EXISTS idx_chat_messages_sender ON chat_messages(sender_id);


