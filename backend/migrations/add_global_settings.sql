-- Create global_settings table for storing application-wide settings
CREATE TABLE IF NOT EXISTS global_settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    key TEXT UNIQUE NOT NULL,
    value TEXT,
    encrypted INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_global_settings_key ON global_settings(key);

-- Insert initial AmbientWeather API keys
INSERT OR IGNORE INTO global_settings (key, value, encrypted) VALUES 
    ('ambient_api_key', '5f330743134b4c4aa38e7c98dd98c3f7f75dfe5912e8447089acc7c780f649e1', 0),
    ('ambient_app_key', '0f6e52a372084f6a9b92673d2d32a2d1a54372ace9b3440dae3b44e72c48a44a', 0),
    ('ambient_device_name', 'SolarShed73', 0);


