# Changelog

All notable changes to the Dashy project will be documented in this file.

## [Unreleased]

### Added
- **Chat File Attachments**: Users can now send encrypted files (up to 10MB) through chat sessions
  - Files are encrypted using the chat session's disposable cipher key
  - Files are automatically deleted from the server after recipient downloads
  - Sender sees attachment indicator (without download button)
  - Recipient sees download button with deletion notice
- **Chat Notification Sound**: Sound alert plays when a recipient receives a chat invitation on the dashboard
  - Uses Web Audio API for cross-browser compatibility
  - Two-tone chime notification sound
- **Automatic Chat Session Cleanup**: 
  - Sessions terminate automatically after 5 minutes of inactivity
  - All sessions without active WebSocket connections are terminated on server startup
  - Sessions are automatically terminated when users log out
- **Landing Page Updates**:
  - Updated tagline to include chat features
  - Changed "Privacy Controls" feature card to "Encrypted Files" with file icon
  - Updated description to highlight encrypted file sharing capabilities

### Fixed
- **Zip Code Default Behavior**: Fixed issue where users' dashboards defaulted to New York zip code after server restart
  - Removed hardcoded '10036' fallbacks in backend routes (admin.js, weather.js)
  - Weather API now only uses DEFAULT_ZIP when zip_code is truly not provided (not when it's null)
  - Frontend always sends zip_code parameter (even if null) to backend
  - Users who have set a zip code will now see their own weather, not New York
  - New users still get '10036' as default in database, but existing users are not affected
- **Chat Attachment Display**: Fixed sender's attachment view to match recipient's view
  - Sender now sees filename, file size, and warning note (without download button)
  - Both sender and recipient see identical attachment information
  - White text properly visible on sender's blue message bubble
- **Chat Session Persistence**: Fixed issue where inactive chat sessions persisted after server restart
  - Sessions without active connections are now terminated on server startup
  - Sessions are terminated on user logout
  - 5-minute inactivity timeout properly enforced

### Changed
- **Landing Page**: Updated hero section tagline to include chat and communications features
- **Weather Widget**: Improved zip code handling to respect user preferences
- **Chat System**: Enhanced session management with automatic cleanup and termination

## Previous Changes

See [CHANGELOG_ZIP_CODE_FIX.md](./CHANGELOG_ZIP_CODE_FIX.md) for details on the zip code default fix.
