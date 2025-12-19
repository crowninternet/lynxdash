# Dashy - Modern Dashboard Application

A beautiful, modern dashboard application for organizing and accessing frequently visited URLs. Built with Node.js, React, and SQLite.

## Features

- **User Authentication**: Secure JWT-based authentication system with refresh tokens
- **Multi-Factor Authentication (MFA)**: TOTP-based authenticator app support with QR code setup and backup codes
  - Available for both regular users and admin accounts
  - Admin Security tab in Admin Dashboard for MFA management
- **File Upload Security**: Comprehensive security scanning for all file uploads
  - Magic bytes validation (file signature verification)
  - Malicious pattern detection (script injection, shell commands, SQL injection)
  - Image validation with decompression bomb protection
  - Optional ClamAV virus scanning integration
  - Rate limiting (10 uploads per 15 minutes per IP)
  - See [SECURITY.md](SECURITY.md) for detailed documentation
- **Admin Dashboard**: Super user account system with comprehensive user management
- **Secure Email Links**: All email links (password reset, shared notes) automatically use HTTPS protocol
- **User Suspension System**: Suspend/unsuspend users with request workflow and email notifications
- **Bookmark Management**: Add, edit, delete, and organize bookmarks
- **Notes System**: Rich text notes with encryption at rest using user-specific cipher keys
- **WYSIWYG Editor**: Tiptap editor integration with rich text editing, HTML source editing, code blocks, and copy-to-clipboard functionality
- **Note Attachments**: Attach files to notes with support for multiple file types
  - **Documents**: PDF, Word (DOC, DOCX), Excel (XLS, XLSX), PowerPoint (PPT, PPTX), CSV
  - **Images**: JPEG, PNG, GIF, WebP
  - **Video**: MP4, AVI, MOV, MKV, WebM
  - **Audio**: MP3, WAV, OGG, AAC, FLAC
  - **Archives**: ZIP, RAR, 7Z, TAR, GZIP
  - Files are encrypted and stored securely in the database
- **Note Categories**: Separate category system for organizing notes independently from bookmarks
- **Encryption at Rest**: All note content and attachments encrypted with user master cipher keys
- **Categories**: Organize bookmarks into custom categories with colors and icons
- **Search**: Comprehensive search functionality for notes
  - Search across note titles, descriptions, and content
  - Case-insensitive search with instant results
  - Search results display in category-style grid layout
  - Clear search button to return to category view
- **Drag & Drop**: Reorder bookmarks/notes and move them between categories
- **Favicon Fetching**: Automatic icon retrieval from URLs with HTML parsing support
- **Heroicons Library**: Full Heroicons icon library integration with categorized icon picker
- **Category-Colored Icons**: Bookmark and note icons automatically match their category colors
- **Custom Background Images**: Upload custom background images for the bookmarks pane with opacity control
- **Weather Widget**: Real-time weather display using Open-Meteo API with user-defined zip code preference
- **Location Name Display**: Real-time location lookup and display in profile settings when entering zip code
- **Phoenix Timezone**: All timestamps displayed in America/Phoenix timezone (UTC-7, no DST)
- **Hover Effects**: Interactive bookmark/note cards with 2% scale transform and theme-aware background colors
- **Responsive Design**: Modern, mobile-friendly UI built with Tailwind CSS with swipeable category drawer
- **Performance Optimized**: Client-side filtering, progressive loading, and optimized API calls

## Tech Stack

- **Backend**: Node.js with Express.js
- **Frontend**: React with Vite
- **Database**: SQLite with better-sqlite3
- **Authentication**: JWT (jsonwebtoken) with refresh tokens
- **MFA**: TOTP (speakeasy) with QR code generation (qrcode)
- **Process Manager**: PM2
- **Web Server**: Nginx (reverse proxy and static file serving)
- **Styling**: Tailwind CSS
- **Icons**: Heroicons (@heroicons/react)
- **Weather API**: Open-Meteo

## Prerequisites

- Node.js (v18 or higher)
- npm or yarn
- PM2 (for production)

## Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd dashy
```

2. Install dependencies:
```bash
npm run install:all
```

Or install manually:
```bash
cd backend && npm install
cd ../frontend && npm install
```

3. Set up environment variables:
```bash
cd backend
cp .env.example .env
```

Edit `.env` and set your configuration:
```
PORT=3001
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
DB_PATH=./data/dashy.db
NODE_ENV=development
```

4. Initialize the database:
```bash
cd backend
npm run init-db
```

## Development

### Start Backend Server
```bash
npm run dev:backend
# or
cd backend && npm run dev
```

The backend will run on `http://localhost:3001`

### Start Frontend Development Server
```bash
npm run dev:frontend
# or
cd frontend && npm start
```

The frontend will run on `http://localhost:5173` (Vite default port)

**Note**: The frontend connects directly to the backend using `VITE_API_URL` environment variable. No proxy is required.

## Production Deployment

### With PM2 and Nginx

1. Build the frontend:
```bash
cd frontend
npm run build
cp -r dist/* /var/www/dashy/
```

2. Configure Nginx (see `/etc/nginx/sites-available/dashy`):
   - Serves static files from `/var/www/dashy`
   - Proxies `/api` and `/uploads` to backend on port 3001
   - Handles SPA routing for React Router

3. Start the backend with PM2:
```bash
pm2 start ecosystem.config.js
```

4. View PM2 status:
```bash
pm2 status
```

5. View logs:
```bash
pm2 logs dashy-backend
```

### Log Rotation

The application includes an automated log rotation system that runs every 15 days:

- **Rotation Script**: `/root/dashy/scripts/rotate-logs.sh` - Rotates and compresses all log files
- **Wrapper Script**: `/root/dashy/scripts/rotate-logs-wrapper.sh` - Tracks rotation dates and ensures 15-day intervals
- **Cron Job**: Runs daily at 2:00 AM, but only performs rotation when 15 days have passed
- **Rotated Logs**: All log files are compressed with gzip and given timestamp suffixes
- **Retention**: Rotated logs are deleted immediately after rotation (zero retention period)
- **Log Files Rotated**:
  - `backend.log`
  - `frontend.log`
  - `pm2-error.log`
  - `pm2-out.log`

The rotation system stores the last rotation timestamp in `/root/dashy/.last-log-rotation` to track when the next rotation should occur. Rotation logs are written to `/root/dashy/logs/log-rotation.log`.

To manually trigger log rotation:
```bash
/root/dashy/scripts/rotate-logs-wrapper.sh
```

6. Stop the application:
```bash
pm2 stop dashy-backend
```

7. Restart the application:
```bash
pm2 restart dashy-backend
```

8. Save PM2 configuration:
```bash
pm2 save
pm2 startup
```

### Performance Optimizations

- **Client-side filtering**: Category switching is instant with client-side filtering
- **Progressive loading**: Bookmarks and categories load in parallel
- **Optimized authentication**: Separate auth API instance with faster timeouts
- **Reduced bcrypt rounds**: Faster password hashing (10 rounds vs 12)
- **Direct backend connection**: No Vite proxy overhead in production
- **Nginx reverse proxy**: Efficient static file serving and API proxying

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register a new user
- `POST /api/auth/login` - Login user

### Bookmarks
- `GET /api/bookmarks` - Get all bookmarks (optional query: `category_id`)
- `GET /api/bookmarks/search?q=query` - Search bookmarks
- `GET /api/bookmarks/:id` - Get single bookmark
- `POST /api/bookmarks` - Create bookmark
- `PUT /api/bookmarks/:id` - Update bookmark
- `DELETE /api/bookmarks/:id` - Delete bookmark
- `POST /api/bookmarks/reorder` - Reorder bookmarks

### Categories
- `GET /api/categories` - Get all categories
- `GET /api/categories/:id` - Get single category
- `POST /api/categories` - Create category
- `PUT /api/categories/:id` - Update category
- `DELETE /api/categories/:id` - Delete category
- `POST /api/categories/reorder` - Reorder categories

### Notes
- `GET /api/notes` - Get all notes (optional query: `category_id`)
- `GET /api/notes/search?q=query` - Search notes
- `GET /api/notes/:id` - Get single note (decrypted)
- `POST /api/notes` - Create note (content is encrypted)
- `PUT /api/notes/:id` - Update note (content is re-encrypted)
- `DELETE /api/notes/:id` - Delete note
- `POST /api/notes/reorder` - Reorder notes

### Note Attachments
- `GET /api/notes/:noteId/attachments` - Get attachment metadata for a note
- `POST /api/notes/:noteId/attachments` - Upload file attachment (multipart/form-data, max 100MB)
- `GET /api/notes/:noteId/attachments/:attachmentId/download` - Download attachment (decrypted)
- `DELETE /api/notes/:noteId/attachments/:attachmentId` - Delete attachment
- Supported file types: PDF, Images (JPEG, PNG, GIF, WebP), Word, Excel, PowerPoint, CSV, Video (MP4, AVI, MOV, MKV, WebM), Audio (MP3, WAV, OGG, AAC, FLAC), Archives (ZIP, RAR, 7Z, TAR, GZIP)

### Note Categories
- `GET /api/note-categories` - Get all note categories
- `GET /api/note-categories/:id` - Get single note category
- `POST /api/note-categories` - Create note category
- `PUT /api/note-categories/:id` - Update note category
- `DELETE /api/note-categories/:id` - Delete note category
- `POST /api/note-categories/reorder` - Reorder note categories

### User Profile
- `GET /api/user/profile` - Get user profile (includes zip_code)
- `PUT /api/user/profile` - Update user profile (supports zip_code field)
- `POST /api/user/upload-background-image` - Upload background image (multipart/form-data, max 20MB)
- `DELETE /api/user/remove-background-image` - Remove background image
- `GET /api/user/notes-cipher-key` - Get cipher key status (does not return the key)
- `PUT /api/user/notes-cipher-key` - Set or update notes cipher key (requires old key if updating)

### Weather
- `GET /api/weather/weather?zip_code=12345` - Get current weather and forecast for specified zip code (cached for 10 minutes per zip code)
- `GET /api/weather/settings?zip_code=12345` - Get location name and coordinates for zip code (geocoded via Nominatim)

### Admin (Requires Admin Authentication)
- `GET /api/admin/users` - Get all users (admin only)
- `GET /api/admin/users/:id` - Get single user (admin only)
- `POST /api/admin/users` - Create new user (admin only)
- `PUT /api/admin/users/:id` - Update user (admin only)
- `DELETE /api/admin/users/:id` - Delete user (admin only)
- `POST /api/admin/users/:id/suspend` - Suspend a user (admin only)
- `POST /api/admin/users/:id/unsuspend` - Unsuspend a user (admin only)
- `GET /api/admin/unsuspend-requests` - Get all pending unsuspend requests (admin only)
- `POST /api/admin/unsuspend-requests/:id/approve` - Approve unsuspend request (admin only)
- `POST /api/admin/unsuspend-requests/:id/reject` - Reject unsuspend request (admin only)
- `GET /api/admin/sendgrid-config` - Get SendGrid configuration (admin only)
- `POST /api/admin/configure-sendgrid` - Configure SendGrid settings (admin only)
- `POST /api/admin/test-sendgrid` - Send test email via SendGrid (admin only)

### Suspended User Actions
- `POST /api/auth/suspended-user-action` - Handle suspended user actions (delete account or request unsuspension)

All endpoints except `/api/auth/*` require authentication via JWT token in the Authorization header:
```
Authorization: Bearer <token>
```

Admin endpoints require both authentication and admin privileges (`is_admin = 1`).

## Project Structure

```
dashy/
├── backend/
│   ├── src/
│   │   ├── config/       # Database configuration
│   │   ├── models/       # Data models (User, Category, Bookmark)
│   │   ├── routes/       # API routes
│   │   ├── middleware/   # Authentication middleware
│   │   ├── utils/        # Utility functions (favicon fetching)
│   │   └── server.js     # Express server
│   ├── migrations/       # Database migrations
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/   # React components
│   │   ├── services/     # API service layer
│   │   ├── App.jsx       # Main app component
│   │   └── index.jsx     # Entry point
│   └── package.json
├── ecosystem.config.js   # PM2 configuration
└── README.md
```

## Usage

### Regular Users

1. Start the application (see Development section above)
2. Navigate to `http://localhost:5173` (development) or your production domain
3. Register a new account or login
4. Create categories to organize your bookmarks
5. Add bookmarks with URLs, titles, and descriptions
6. Choose icons from the Heroicons library or use automatic favicon fetching
7. Icons will automatically match their category colors
8. Use the search bar to find bookmarks quickly
9. Drag and drop bookmarks to reorder or move between categories
10. Customize your dashboard by uploading a background image in User Settings
11. Adjust background opacity to blend your image with the theme
12. Set your zip code in User Settings → Profile to customize weather location
13. Verify your location by checking the town/city name displayed below the zip code input

### Admin Users

1. Create the first admin user:
   ```bash
   cd backend
   node scripts/create-admin.js
   ```
   This will create an admin user with username `admin` and email `admin@dashy.local` with a randomly generated password.

2. Login with admin credentials - you will be automatically redirected to the Admin Dashboard

3. Admin Dashboard Features:
   - **User Management**: View, create, edit, suspend, unsuspend, and delete users
   - **User Sorting**: Sort users by username, role, or status (alphabetical by default)
   - **Last Login Tracking**: View last login timestamp for each user in Arizona time (UTC-7)
   - **Unsuspend Requests**: View and manage pending unsuspend requests from suspended users
   - **Email Settings**: Configure SendGrid API key and sender email for system-wide email notifications
   - **Dark Mode Toggle**: Switch between light and dark themes
   - **Statistics**: View total users, admin users, and regular users

4. User Suspension:
   - Suspend users to prevent login access while preserving their data
   - Suspended users can request unsuspension or delete their account
   - Approve/reject unsuspend requests with email notifications
   - User table automatically refreshes when requests are approved

5. Admin Protection:
   - Admins cannot suspend or delete themselves
   - Admin actions are hidden for the currently logged-in admin user

## UI/UX Features

### Icon System
- **Heroicons Library**: Full access to all Heroicons with categorized picker
- **Backward Compatibility**: Supports emojis and favicons
- **Dynamic Rendering**: Icons are rendered as React components for better performance
- **Category Color Matching**: Bookmark icons automatically match their category colors for visual consistency

### Bookmark Cards
- **Hover Effects**: 2% scale transform with theme-aware background color changes
- **Dark Mode**: `#2a3240` background on hover in dark mode
- **Light Mode**: `gray-200` background on hover in light mode
- **Smooth Transitions**: 0.2s ease transitions for all hover effects

### Mobile Optimization
- **Swipeable Drawer**: Category sidebar can be opened/closed with swipe gestures
- **Responsive Layout**: Truncated category column on smaller screens
- **Touch-Friendly**: Larger touch targets and optimized spacing

### Background Customization
- **Custom Images**: Upload images up to 20MB
- **Opacity Control**: Adjust opacity from 10% to 100%
- **Full Coverage**: Background spans full scrollable content area
- **Dynamic Overlay**: Overlay height automatically matches content height

### Weather Customization
- **User-Defined Location**: Each user can set their own zip code for personalized weather
- **Location Verification**: Real-time location name display when entering zip code in profile settings
- **Automatic Geocoding**: Zip codes are automatically converted to coordinates using Nominatim (OpenStreetMap)
- **Per-User Caching**: Weather data is cached per zip code for optimal performance
- **Location Display**: Town/city name appears below zip code input for verification

### Admin Dashboard
- **User Management**: Complete CRUD operations for user accounts
- **User Suspension**: Suspend users to prevent login while preserving data
- **Unsuspend Requests**: Manage requests from suspended users to restore access
- **Email Notifications**: Automatic email notifications when accounts are unsuspended
- **SendGrid Integration**: System-wide email configuration for notifications
- **Real-Time Updates**: User table automatically refreshes when actions are performed
- **Sorting & Filtering**: Sort users by username, role, or status with visual indicators
- **Icon-Based Actions**: Modern icon-based action buttons for better UX
- **Dark Mode**: Toggle between light and dark themes
- **Self-Protection**: Admins cannot suspend or delete themselves

### Email Verification
- **New User Registration**: Requires email verification with 6-digit code
- **10-Minute Expiration**: Unverified accounts are automatically deleted after 10 minutes
- **Pre-existing Users**: Users created before email verification are automatically verified
- **Admin Exemption**: Admin accounts are automatically verified and exempt from verification requirement
- **Auto-Verification**: Pre-existing users (without verification_code) are auto-verified on login

### Notes System
- **Rich Text Editing**: Full WYSIWYG editor powered by Tiptap (replaced Quill)
- **Editor Features**:
  - **Formatting**: Bold, italic, underline, strikethrough
  - **Lists**: Bullet lists and numbered lists
  - **Headings**: H1, H2, H3 heading support
  - **Links**: Add and edit hyperlinks with visual feedback
  - **Code Blocks**: Formatted code blocks with syntax highlighting appearance
  - **HTML Source Editing**: Toggle between visual and HTML source editing modes
  - **Copy to Clipboard**: One-click copy button for code blocks in read-only view
  - **Keyboard Shortcuts**: Shift+Enter for line breaks, Enter for paragraphs
- **Encryption at Rest**: All note content encrypted using AES-256-GCM with user-specific master keys
- **Master Cipher Key**: Each user has their own encryption key stored securely in their profile
- **Key Management**: Set and update cipher keys in User Settings → Notes Cipher Key tab
- **Automatic Re-encryption**: Updating cipher key automatically re-encrypts all existing notes
- **Note Categories**: Separate category system independent from bookmarks
- **Icon Support**: Choose icons from Heroicons library for notes
- **Read-Only View**: Click note cards to view formatted HTML content in read-only modal with styled code blocks
- **Search**: Full-text search across note titles, descriptions, and content
- **Drag & Drop**: Reorder notes and move between categories

### Timestamp Formatting
- **Phoenix Timezone**: All timestamps displayed in America/Phoenix timezone (UTC-7, no DST)
- **UTC Conversion**: SQLite stores timestamps in UTC; frontend converts to Phoenix time
- **Consistent Format**: Unified date/time format (MM/DD/YY, H:MM:SS AM/PM) across all components
- **Components**: NoteViewModal, NoteCard, UnsuspendRequests, UserManagement all use Phoenix timezone

### Last Login Tracking
- **Last Login Column**: Admin datatable displays last login timestamp for all users
- **Arizona Timezone**: All timestamps displayed in Arizona time (UTC-7, America/Phoenix)
- **Automatic Updates**: Last login time is updated on successful login and email verification
- **Never Logged In**: Displays "Never" for users who have never logged in

### User Suspension System
- **Suspension Workflow**: Admins can suspend users with a single click
- **Suspended User Login**: Suspended users see a special interface with options to:
  - Request account unsuspension (requires password verification)
  - Delete their account permanently (requires password verification)
- **Unsuspend Requests**: Requests are queued for admin review
- **Email Notifications**: Users receive email when their account is unsuspended
- **Status Tracking**: User status is clearly displayed in the admin user table
- **Automatic Refresh**: User table updates immediately when requests are approved

## Environment Variables

### Backend (.env)
- `PORT` - Server port (default: 3001)
- `JWT_SECRET` - Secret key for JWT tokens (change in production!)
- `DB_PATH` - Path to SQLite database file
- `NODE_ENV` - Environment (development/production)

### Frontend (.env)
- `VITE_API_URL` - Backend API URL (optional)
  - **Production**: Leave empty or unset to use relative URLs automatically (recommended)
  - **Local development**: Set to `http://localhost:3001` if needed for local testing
  - The app automatically detects hostname and uses relative URLs for production domains
  - When accessing via domain name, relative URLs are used by default (no configuration needed)

## Security

This application implements comprehensive security measures for file uploads and user data protection. For detailed information about security features, see [SECURITY.md](SECURITY.md).

### Key Security Features

- **File Upload Scanning**: All uploaded files are scanned for malware, malicious patterns, and file type validation
- **Rate Limiting**: Upload endpoints are rate-limited to prevent abuse
- **Encryption**: Note content is encrypted at rest using AES-256-GCM
- **MFA Support**: Multi-factor authentication available for all users
- **Security Headers**: HTTP security headers configured for protection against common attacks

## License

MIT

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.


