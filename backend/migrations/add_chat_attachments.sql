-- Create chat_attachments table for storing encrypted file attachments
CREATE TABLE IF NOT EXISTS chat_attachments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    chat_message_id INTEGER NOT NULL,
    chat_session_id INTEGER NOT NULL,
    sender_id INTEGER NOT NULL,
    filename TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    file_size INTEGER NOT NULL,
    encrypted_data BLOB NOT NULL,
    downloaded_by_recipient INTEGER DEFAULT 0,
    downloaded_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (chat_message_id) REFERENCES chat_messages(id) ON DELETE CASCADE,
    FOREIGN KEY (chat_session_id) REFERENCES chat_sessions(id) ON DELETE CASCADE,
    FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_chat_attachments_message ON chat_attachments(chat_message_id);
CREATE INDEX IF NOT EXISTS idx_chat_attachments_session ON chat_attachments(chat_session_id);
CREATE INDEX IF NOT EXISTS idx_chat_attachments_sender ON chat_attachments(sender_id);
CREATE INDEX IF NOT EXISTS idx_chat_attachments_downloaded ON chat_attachments(downloaded_by_recipient, downloaded_at);


