import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import dotenv from 'dotenv';
import crypto from 'crypto';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const DB_PATH = process.env.DB_PATH || join(__dirname, '../data/dashy.db');

// Generate a secure random password
const generatePassword = () => {
  // Generate a password that meets requirements:
  // - At least 8 characters
  // - One uppercase letter
  // - One lowercase letter
  // - One number
  // - One special character
  const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const lowercase = 'abcdefghijklmnopqrstuvwxyz';
  const numbers = '0123456789';
  const special = '!@#$%^&*()_+-=[]{}|;:,.<>?';
  
  // Ensure at least one of each required character type
  let password = '';
  password += uppercase[Math.floor(Math.random() * uppercase.length)];
  password += lowercase[Math.floor(Math.random() * lowercase.length)];
  password += numbers[Math.floor(Math.random() * numbers.length)];
  password += special[Math.floor(Math.random() * special.length)];
  
  // Add random characters to reach at least 16 characters
  const allChars = uppercase + lowercase + numbers + special;
  for (let i = password.length; i < 16; i++) {
    password += allChars[Math.floor(Math.random() * allChars.length)];
  }
  
  // Shuffle the password
  return password.split('').sort(() => Math.random() - 0.5).join('');
};

const password = generatePassword();
const username = 'admin';
const email = 'admin@dashy.local';

// Check if admin user already exists
const db = new Database(DB_PATH);
const existingUser = db.prepare('SELECT id FROM users WHERE username = ? OR email = ?').get(username, email);

if (existingUser) {
  console.log('Admin user already exists!');
  console.log('Username:', username);
  console.log('Email:', email);
  console.log('To reset the password, update the user in the admin dashboard or database.');
  process.exit(0);
}

// Hash password
const BCRYPT_ROUNDS = 12;
const passwordHash = bcrypt.hashSync(password, BCRYPT_ROUNDS);

// Create admin user
// Default values for new users
const defaultBackgroundImage = '/uploads/images/bg_5_1766357566580_lynx_bkgrnd.jpg';
const defaultBackgroundOpacity = 50; // 50% opacity
const defaultDarkMode = 1; // Dark mode enabled by default
const defaultZipCode = '10036'; // Default zip code for weather

const stmt = db.prepare('INSERT INTO users (username, email, password_hash, is_admin, is_verified, dark_mode, background_image, background_opacity, zip_code) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
const result = stmt.run(username, email, passwordHash, 1, 1, defaultDarkMode, defaultBackgroundImage, defaultBackgroundOpacity, defaultZipCode);

console.log('✅ Admin user created successfully!');
console.log('');
console.log('Username:', username);
console.log('Email:', email);
console.log('Password:', password);
console.log('');
console.log('⚠️  IMPORTANT: Save this password securely!');
console.log('You can change it after logging in through the admin dashboard.');

db.close();

