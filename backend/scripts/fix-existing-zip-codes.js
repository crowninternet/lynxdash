import db from '../src/config/database.js';

// This script clears zip_code for existing users who shouldn't have the default
// Only new accounts should have zip_code set to '10036'
// Existing accounts that haven't explicitly set their zip code should have NULL

console.log('Fixing zip codes for existing accounts...\n');

// Get all users with zip_code = '10036' (the default that was incorrectly applied)
const stmt = db.prepare('SELECT id, username, zip_code, created_at FROM users WHERE zip_code = ?');
const usersWithDefault = stmt.all('10036');

console.log(`Found ${usersWithDefault.length} users with default zip code '10036'`);

// Clear zip_code for existing users (set to NULL)
// This allows them to set their own zip code in preferences
// New accounts will still get '10036' as default from User.create()
const updateStmt = db.prepare('UPDATE users SET zip_code = NULL WHERE zip_code = ?');
const result = updateStmt.run('10036');

console.log(`\nCleared zip_code for ${result.changes} existing user(s)`);
console.log('Existing users can now set their zip code in user preferences.');
console.log('New accounts will still get zip_code = "10036" as default.\n');

db.close();


