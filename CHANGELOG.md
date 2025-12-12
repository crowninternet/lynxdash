# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Security
- **Input Validation & Sanitization Implementation (Phase 5)**: Comprehensive input validation and sanitization for all API endpoints
  - Created input validation middleware (`backend/src/middleware/inputValidator.js`) with reusable validation functions:
    * `validateIdParam()` - Validates ID parameters (must be positive integer)
    * `validateQueryParams` - Validates common query parameters (category_id, favorites, search queries)
    * Sanitization helpers for strings, URLs, integers, search queries, and filenames
  - Created file validation utility (`backend/src/utils/fileValidator.js`) with comprehensive file security:
    * Magic byte validation to verify actual file type matches mimetype
    * File type restriction: Only PNG and JPG files allowed for background images
    * File size limit: Maximum 20MB
    * Image dimension validation: Maximum width of 1920 pixels
    * File extension validation
    * Image dimension extraction using sharp library
  - Created sanitization utility (`backend/src/utils/sanitizer.js`) with functions for:
    * String sanitization (removes null bytes, control characters)
    * URL sanitization and validation
    * Integer sanitization with min/max bounds
    * Search query sanitization (removes dangerous characters, limits length)
    * Filename sanitization (prevents path traversal)
  - Updated all route files with parameter and query validation:
    * `bookmarks.js` - Added ID parameter validation, query parameter validation, search query sanitization
    * `notes.js` - Added ID parameter validation, query parameter validation, search query sanitization
    * `categories.js` - Added ID parameter validation
    * `note-categories.js` - Added ID parameter validation
    * `admin.js` - Added comprehensive ID parameter validation for all admin endpoints
    * `user.js` - Enhanced file upload security with magic byte validation, PNG/JPG restriction, max 20MB, max width 1920px
    * `weather.js` - Added zip_code query parameter validation (5 digits)
  - Security improvements:
    * All URL parameters validated before use (prevents injection attacks)
    * All query parameters validated (category_id, favorites, search queries)
    * File uploads validated using magic bytes (prevents file type spoofing)
    * Search queries sanitized to prevent injection
    * Error messages standardized to prevent information disclosure
    * Invalid inputs properly rejected with clear error messages
- **Fix Information Disclosure**: Password reset token verification endpoint no longer exposes user email addresses
  - Removed email field from `/api/auth/verify-reset-token/:token` response
  - Updated frontend ResetPassword component to remove email display
  - Prevents email enumeration through token verification endpoint
  - Follows principle of least information disclosure
- **Logging Security Implementation (Phase 10)**: Sanitize sensitive data from logs to prevent data leakage
  - Created log sanitization utility (`backend/src/utils/logSanitizer.js`) with comprehensive sanitization functions:
    * `sanitizeToken()` - Masks tokens (shows first 8 chars + '...')
    * `sanitizeEmail()` - Masks email addresses (shows first 3 chars + '***')
    * `sanitizeUsername()` - Masks usernames (shows first 3 chars + '***')
    * `sanitizeVerificationCode()` - Masks verification codes (shows '******')
    * `sanitizeError()` - Removes sensitive fields from error objects
    * `sanitizeRequest()` - Sanitizes Express request objects
    * `safeLogger` - Safe logger wrapper that automatically sanitizes data
  - Updated all logging statements in authentication routes (`backend/src/routes/auth.js`):
    * Registration errors sanitized
    * Login errors sanitized
    * Token refresh errors sanitized
    * Password reset errors sanitized
    * Email verification errors sanitized
    * MFA verification errors sanitized
    * CSRF token generation errors sanitized
    * All error logs now exclude sensitive data (passwords, tokens, emails)
  - Updated all logging statements in user routes (`backend/src/routes/user.js`):
    * Profile update errors sanitized
    * Password update errors sanitized
    * Cipher key errors sanitized
    * MFA setup/verification errors sanitized
    * Account deletion errors sanitized
    * All error logs include user_id but exclude sensitive data
  - Updated all logging statements in email service (`backend/src/services/email.js`):
    * SendGrid initialization errors sanitized
    * Email sending errors sanitized
    * Email addresses masked in logs
    * API key errors sanitized
    * All email-related logs exclude sensitive data
  - Security improvements:
    * Tokens never logged in full (only first 8 characters)
    * Email addresses masked in logs
    * Passwords never logged
    * Verification codes never logged
    * API keys never logged
    * Error objects sanitized to remove sensitive fields
    * Stack traces only shown in development mode
- **Security Headers Implementation (Phase 4)**: Comprehensive security headers for enhanced protection
  - Content-Security-Policy (CSP): Restricts resource loading to prevent XSS attacks
    * Default source restricted to same-origin
    * Scripts allowed from same-origin with unsafe-inline/unsafe-eval (required for React/Vite)
    * Styles allowed from same-origin with unsafe-inline (required for Tailwind CSS)
    * Images allowed from same-origin, data URIs, and external HTTPS/HTTP sources
    * API connections restricted to same-origin and specific external APIs (Open-Meteo, Nominatim)
    * Frame ancestors set to 'none' (prevents embedding)
    * Upgrade insecure requests to HTTPS
  - Strict-Transport-Security (HSTS): Forces HTTPS connections for 1 year
    * Max-age: 31536000 seconds (1 year)
    * IncludeSubDomains enabled
    * Preload enabled
    * Only set when request is over HTTPS (prevents issues in development)
  - Permissions-Policy: Restricts browser features to prevent abuse
    * Disables unnecessary features (camera, microphone, geolocation, etc.)
    * Allows fullscreen for same-origin only
    * Prevents access to sensitive browser APIs
  - Additional security headers:
    * X-DNS-Prefetch-Control: off (disables DNS prefetching)
    * X-Download-Options: noopen (prevents IE from executing downloads)
  - Existing headers maintained:
    * X-Content-Type-Options: nosniff
    * X-Frame-Options: DENY
    * X-XSS-Protection: 1; mode=block
    * Referrer-Policy: strict-origin-when-cross-origin
- **CSRF Protection Implementation (Phase 3)**: Token-based CSRF protection for all state-changing requests
  - Created CSRF middleware (`backend/src/middleware/csrf.js`) with token generation and verification
  - CSRF tokens generated on login, refresh, and email verification
  - CSRF tokens stored in memory with 1-hour expiration
  - Automatic cleanup of expired tokens every 15 minutes
  - CSRF protection applied to all authenticated routes (POST, PUT, DELETE, PATCH)
  - CSRF token endpoint: `GET /api/auth/csrf-token` (requires authentication)
  - Frontend automatically includes CSRF tokens in all state-changing requests
  - CSRF tokens stored in localStorage and included in `X-CSRF-Token` header
  - Frontend automatically fetches CSRF token if missing
  - CSRF tokens cleared on logout
  - Auth endpoints (login, register) excluded from CSRF protection (as expected)
  - GET/HEAD/OPTIONS requests excluded from CSRF protection
  - User-specific token validation ensures tokens can't be reused across accounts
- **XSS Prevention Implementation (Phase 2)**: Comprehensive HTML sanitization to prevent cross-site scripting attacks
  - Installed DOMPurify library for HTML sanitization
  - Created sanitization utility (`frontend/src/utils/sanitize.js`) with three sanitization functions:
    * `sanitizeHtml()` - Sanitizes HTML content while preserving safe formatting tags
    * `sanitizeForText()` - Strips all HTML tags for plain text extraction
    * `sanitizeSvg()` - Sanitizes SVG content for safe icon rendering
  - Sanitized all HTML content before using `dangerouslySetInnerHTML`:
    * NoteViewModal - Sanitizes note content before rendering
    * PublicNoteView - Sanitizes shared note content before rendering
  - Sanitized HTML extraction in NoteCard component for preview text
  - Sanitized SVG strings in copy button icons (NoteViewModal, WysiwygEditor)
  - Configured DOMPurify to allow safe HTML formatting tags (p, h1-h6, ul, ol, li, a, code, pre, etc.)
  - Blocked dangerous tags (script, iframe, object, embed, form, input, button)
  - Removed event handlers and dangerous attributes (onerror, onload, onclick, etc.)
  - Maintains rich text formatting while preventing XSS attacks
- **Rate Limiting Implementation (Phase 1)**: Comprehensive rate limiting to protect against brute force and DoS attacks
  - Login endpoint: 5 attempts per 15 minutes per IP address
  - Registration endpoint: 3 attempts per hour per IP address
  - Password reset endpoint: 3 attempts per hour per IP address
  - MFA verification endpoint: 5 attempts per 15 minutes per IP address
  - General API endpoints: 100 requests per 15 minutes per IP address
  - Health check endpoint excluded from rate limiting
  - Proper IPv6 support using express-rate-limit's default keyGenerator
  - Proxy-aware IP detection for Cloudflare/nginx environments
  - Standard rate limit headers (RateLimit-*) included in responses
  - Consistent 429 status code responses with clear error messages
  - Login limiter skips successful requests (only counts failed attempts)
  - New middleware file: `backend/src/middleware/rateLimiter.js`
  - Express trust proxy configuration for accurate IP detection

### Added
- **Multi-Factor Authentication (MFA)**: TOTP-based authenticator app support for enhanced account security
  - Enable/disable MFA in User Settings → Security tab
  - QR code generation for easy setup with authenticator apps (Google Authenticator, Authy, etc.)
  - Manual secret key entry option for QR code scanning issues
  - 6-digit verification code entry with individual input boxes
  - Auto-submit when all 6 digits are entered
  - Paste support for 6-digit codes (auto-populates all fields)
  - Backup codes system (10 codes, 6 digits each) for account recovery
  - Backup codes displayed once after MFA setup or regeneration
  - Download backup codes as text file
  - Backup codes status display showing remaining count
  - MFA required during login when enabled
  - Password required to disable MFA or regenerate backup codes
  - Encrypted MFA secret storage in database
  - Hashed backup codes storage (one-time use)
  - Database migration adds `mfa_enabled`, `mfa_secret`, and `mfa_backup_codes` columns
  - Backend endpoints for MFA setup, verification, enable/disable, and backup code management
  - Frontend Security tab in User Settings with complete MFA management UI
  - Updated login flow to handle MFA verification step
  - Modern 6-box input design matching authenticator app UX patterns
- **Favorites Feature**: Star-based favoriting system for bookmarks and notes
  - Add star icon to bookmark and note cards for favoriting/unfavoriting
  - Star icon stays illuminated (filled yellow) when favorited
  - Favorites category appears only when favorited items exist
  - Favorites category shows all favorited items across all categories
  - Database migration adds `is_favorite` field to bookmarks and notes tables
  - API endpoints support toggling favorite status
  - Removed date/time display from note cards for cleaner UI

### Changed
- **Email Link Security**: All email links now use HTTPS protocol instead of HTTP
  - Password reset links automatically normalized to use `https://`
  - Shared note links automatically normalized to use `https://`
  - Handles both `FRONTEND_URL` environment variable and request protocol
  - Email service includes safeguards to ensure URLs always use HTTPS
  - Provides defense in depth with normalization at both route and service levels
  - Improves security and prevents mixed content warnings
- **Background Image Caching**: Fixed background image reloading when switching between Bookmarks and Notes dashboards
  - Use sessionStorage to cache image path and timestamp across dashboard switches
  - Only append cache-busting timestamp to URL when image was recently updated
  - Use plain path (without timestamp) when switching dashboards with same cached image
  - Browser cache works correctly since URL stays identical, preventing unnecessary reloads
  - Cache automatically clears when user uploads a new background image
  - Improved performance and smoother transitions when switching between dashboards
- **Background Image Positioning**: Changed background image position from `center center` to `top left` and attachment from `fixed` to `scroll`
  - Background images now anchor to the top-left of the dashboard content pane instead of the browser window
  - Images scroll with dashboard content rather than remaining fixed to viewport
  - Maintains `cover` size for full area coverage
- **Background Image Performance**: Optimized background image rendering to prevent reload on category switch
  - Memoized background image style using `useMemo` to prevent recalculation on every render
  - Uses stable timestamp state instead of `Date.now()` on each render
  - Background image URL only changes when image actually updates, not on category switch
  - Prevents unnecessary image reloads when switching between categories in Bookmarks and Notes dashboards
  - Improves performance and provides smoother category navigation experience
- **Login Network Error Handling**: Improved error handling and API URL detection for login
  - Enhanced API URL detection logic for localhost vs production domains
  - Increased auth API timeout from 10s to 30s for better reliability
  - Added detailed request/response logging for debugging network issues
  - Improved error messages distinguishing timeout vs connection errors
  - Better fallback handling for localhost connections

### Added
- **Shared Note Read Notifications**: Email notifications when shared notes are read
  - Automatic email notification sent to sender when recipient opens shared note for the first time
  - Notification includes note title, recipient email address, and read timestamp
  - Prevents duplicate notifications with read tracking system
  - Read tracking fields (`read_at`, `read_notification_sent`) added to shared_notes table
  - Comprehensive logging for debugging notification flow
  - Asynchronous email sending to avoid blocking note access
- **Notes Search Feature**: Comprehensive search functionality for notes
  - Search input field in Notes Dashboard header (desktop and mobile)
  - Searches across note titles, descriptions, and decrypted content
  - Case-insensitive search with instant results
  - Search results display like category view with same grid layout
  - Clear search button to return to category view
- **Disk Space Optimization**: Server optimization and cleanup
  - Automatic npm cache cleanup (freed ~274MB)
  - Optimized build script to remove dist artifacts after deployment
  - TypeScript cache cleanup (freed ~12MB)
  - PM2 log rotation configuration (max 10MB, retain 10 files, compressed)
  - Automatic cleanup of old log files (>30 days)

### Changed
- **WYSIWYG Editor Migration**: Replaced React Quill with Tiptap editor for better performance and no license requirements
- **Editor Features Enhanced**: Added HTML source editing, code blocks, link management, and copy-to-clipboard functionality
- **Notes Search Implementation**: Enhanced backend search to include decrypted content search
  - Fast SQL-based search for titles and descriptions
  - Comprehensive content search after decryption
  - Results combined and deduplicated for optimal performance
- **Build Process**: Optimized frontend build script to automatically clean dist directory
- **Log Management**: Configured PM2 for automatic log rotation and compression

### Removed
- **React Quill**: Removed Quill editor due to API key/license requirements and replaced with Tiptap
- **CKEditor**: Removed CKEditor after brief migration attempt due to license key requirements

### Technical Details
- **Editor**: Tiptap (@tiptap/react) with StarterKit, Placeholder, Underline, and Link extensions
- **Code Block Styling**: Dark theme (#1e293b background) with monospace fonts and proper spacing
- **Copy Functionality**: Uses Clipboard API with visual feedback (checkmark icon for 2 seconds)
- **Production Build**: Vite configured for production builds with cache busting (hashed filenames)
- **Nginx Configuration**: Static file serving with proper cache headers for assets
- **Search Implementation**: 
  - Backend: SQL LIKE queries with COLLATE NOCASE for case-insensitive matching
  - Content search: Decrypts notes and searches within content for comprehensive results
  - Frontend: API-based search with client-side fallback for error handling
- **PM2 Log Rotation**: Configured with max_size: 10M, retain: 10, compress: true

### Dependencies
- Removed: `react-quill`, `quill`, `@ckeditor/ckeditor5-react`, `@ckeditor/ckeditor5-build-classic`, `ckeditor5`
- Added: `@tiptap/react`, `@tiptap/starter-kit`, `@tiptap/extension-placeholder`, `@tiptap/extension-underline`, `@tiptap/extension-link`

## [2.0.0] - 2025-11-12

### Major Features Added

#### Notes System with Encryption at Rest
- **Complete Notes Dashboard**: New `/notes` route with full-featured notes management interface
- **WYSIWYG Editor**: Integrated React Quill for rich text editing of note content
- **Note Categories**: Separate category system for notes, independent from bookmark categories
- **Encryption at Rest**: All note content is encrypted using user-specific master cipher keys
- **User Master Cipher Key**: Each user has their own master encryption key stored securely in their profile
- **Key Management**: Users can set and update their cipher key in User Settings
- **Automatic Re-encryption**: When a user updates their cipher key, all existing notes are automatically re-encrypted
- **Icon Support**: Notes support icon selection from Heroicons library, similar to bookmarks
- **Read-Only View Modal**: Clicking a note card opens a read-only modal displaying formatted HTML content
- **Navigation Toggle**: Sidebar buttons to switch between Bookmarks and Notes dashboards

#### Timestamp Formatting System
- **Phoenix Timezone Display**: All timestamps throughout the application now display in America/Phoenix timezone
- **UTC to Phoenix Conversion**: Properly handles SQLite's UTC timestamps and converts them to Phoenix time
- **Consistent Formatting**: Unified date/time format (short date style, medium time style) across all components
- **Date Formatting Utility**: New `dateFormat.js` utility module for consistent timestamp handling

### Added

#### Backend
- `backend/src/models/Note.js` - Note model with encryption/decryption support
- `backend/src/models/NoteCategory.js` - Note category model
- `backend/src/routes/notes.js` - Notes API endpoints (CRUD operations, search)
- `backend/src/routes/note-categories.js` - Note categories API endpoints
- `backend/migrations/add_notes.sql` - Database migration for notes and note_categories tables
- `backend/migrations/add_notes_cipher_key.sql` - Migration to add notes_cipher_key column to users table
- `backend/migrations/add_notes_icon.sql` - Migration to add icon_url column to notes table
- `encryptNote()` and `decryptNote()` functions in `backend/src/utils/encryption.js` for user-specific encryption
- `User.setNotesCipherKey()` and `User.getNotesCipherKey()` methods for cipher key management
- `Note.reencryptAllNotes()` method for bulk re-encryption when cipher key changes
- `/api/user/notes-cipher-key` GET endpoint to check cipher key status
- `/api/user/notes-cipher-key` PUT endpoint to set/update cipher key with automatic re-encryption

#### Frontend
- `frontend/src/components/NotesDashboard.jsx` - Main notes dashboard component
- `frontend/src/components/NoteCard.jsx` - Individual note card component with drag & drop support
- `frontend/src/components/NoteForm.jsx` - Create/edit note form with WYSIWYG editor
- `frontend/src/components/NoteViewModal.jsx` - Read-only note view modal with HTML content display
- `frontend/src/components/NoteCategorySidebar.jsx` - Notes category sidebar with drag & drop reordering
- `frontend/src/components/WysiwygEditor.jsx` - React Quill WYSIWYG editor component with dark mode support
- `frontend/src/utils/dateFormat.js` - Date formatting utility for Phoenix timezone conversion
- `notesAPI` and `noteCategoriesAPI` in `frontend/src/services/api.js`
- Notes Cipher Key management tab in User Settings
- Cipher key status indicator in User Settings
- "Switch to Notes" button in Bookmarks category sidebar
- "Switch to Bookmarks" button in Notes category sidebar

### Changed

#### Backend
- Updated `backend/src/config/database.js` to run notes-related migrations
- Updated `backend/src/server.js` to register notes and note-categories routes
- Enhanced `backend/src/routes/user.js` with cipher key management endpoints
- Updated `backend/src/models/User.js` to include notes_cipher_key field and management methods

#### Frontend
- Updated `frontend/src/App.jsx` to include `/notes` route
- Updated `frontend/src/components/CategorySidebar.jsx` to include "Switch to Notes" button
- Updated `frontend/src/components/BookmarkForm.jsx` to add close "X" button
- Updated `frontend/src/components/UserSettings.jsx` with Notes Cipher Key tab
- Updated `frontend/src/components/UnsuspendRequests.jsx` to use Phoenix timezone formatting
- All timestamp displays now use `formatPhoenixDateSimple()` utility function
- Removed icon input field from category edit forms (both bookmarks and notes)

### Technical Details

#### Encryption Implementation
- Notes are encrypted using AES-256-GCM with user-specific master keys
- Master cipher keys are encrypted using system encryption before storage
- Each note uses a unique IV, salt, and authentication tag for security
- Key derivation uses PBKDF2 with 100,000 iterations

#### Database Schema
- New `notes` table with encrypted_content column
- New `note_categories` table mirroring bookmark categories structure
- New `notes_cipher_key` column in `users` table (encrypted)
- New `icon_url` column in `notes` table

#### Timestamp Handling
- SQLite's `CURRENT_TIMESTAMP` returns UTC time
- Frontend date formatting utility parses UTC timestamps and converts to Phoenix timezone
- All timestamps display in format: "MM/DD/YY, H:MM:SS AM/PM" (Phoenix time)
- Components updated: NoteViewModal, NoteCard, UnsuspendRequests, UserManagement

### Security
- User master cipher keys are encrypted at rest using system encryption
- Notes cannot be decrypted without the user's master cipher key
- Cipher key changes trigger automatic re-encryption of all user notes
- Old cipher key verification required when updating existing cipher key

### UI/UX Improvements
- Consistent modal design with close "X" buttons
- Read-only note view displays HTML content directly (not in editor)
- Scrollable content areas in modals
- Dark mode support for WYSIWYG editor
- Icon picker integration for notes
- Category management consistency between bookmarks and notes

### Dependencies
- Added `react-quill` package for WYSIWYG editing
- Added `quill` CSS imports for editor styling

## [1.0.0] - Previous Release

### Features
- User authentication with JWT
- Bookmark management
- Category organization
- Admin dashboard
- User suspension system
- Weather widget
- Custom background images
- Heroicons integration
- Email verification
- SendGrid integration


