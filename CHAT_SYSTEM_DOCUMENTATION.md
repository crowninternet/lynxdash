# Secure Ephemeral Chat System Documentation

## Date: 2025-01-21

## Overview
A complete end-to-end encrypted, ephemeral chat system that allows users to have secure, temporary conversations. Messages are automatically disposed of after being read, and each chat session uses disposable cipher keys for encryption.

## Features

### Core Features
- **End-to-End Encryption (E2EE)**: All messages encrypted with disposable cipher keys
- **Disposable Cipher Keys**: Unique encryption key for each chat session, can be reset during chat
- **Ephemeral Messages**: Messages are redacted and automatically deleted after being read
- **One-Line-at-a-Time Reading**: Messages are displayed one line at a time, with unread lines redacted
- **Real-Time Communication**: WebSocket-based instant messaging
- **Chat Session Management**: Create, join, and terminate chat sessions
- **User Privacy Controls**: Users can hide/show themselves from chat invitations
- **Email Notifications**: Hidden users receive email notifications for chat invites
- **In-App Notifications**: Real-time on-screen alerts for logged-in users

### Security Features
- **Session-Based Encryption**: Each chat session generates its own cipher key
- **Key Reset Capability**: Users can reset the cipher key during a chat, clearing previous messages
- **Permanent Deletion**: Terminated chats are completely removed from the system
- **Message Disposal**: Messages are automatically deleted after 4 additional messages are received
- **Navigation Guards**: Browser warnings when attempting to leave an active chat
- **Session Termination**: Both participants are notified and data is permanently deleted

## Architecture

### Database Schema

#### `chat_sessions` Table
Stores active chat sessions with encrypted cipher keys.
- `id`: Unique session identifier
- `initiator_id`: User who started the chat
- `cipher_key_encrypted`: System-encrypted cipher key for the session
- `status`: Session status ('active', 'closed')
- `created_at`, `updated_at`: Timestamps

#### `chat_participants` Table
Tracks participants and their encrypted session keys.
- `chat_session_id`: Foreign key to chat_sessions
- `user_id`: Participant user ID
- `cipher_key_encrypted`: User's master-key-encrypted session cipher key
- `cipher_key_acknowledged`: Flag for cipher key reset acknowledgment
- `joined_at`, `last_read_at`: Timestamps

#### `chat_messages` Table
Stores encrypted messages with read status.
- `id`: Unique message identifier
- `chat_session_id`: Foreign key to chat_sessions
- `sender_id`: User who sent the message
- `message_encrypted`: Encrypted message content
- `message_order`: Sequential order for message deletion logic
- `is_read`, `read_at`: Read tracking
- `created_at`: Timestamp

### Backend Components

#### Models

**ChatSession** (`backend/src/models/ChatSession.js`)
- `create()`: Creates new chat session with generated cipher key
- `findById()`: Retrieves session details
- `findByUserId()`: Gets all active sessions for a user
- `getCipherKeyForUser()`: Decrypts session cipher key for a user
- `resetCipherKey()`: Generates new cipher key and notifies participants
- `acknowledgeCipherKeyReset()`: Marks cipher reset as acknowledged
- `close()`: Permanently deletes session and all associated data
- `getUnreadMessageCount()`: Returns unread message count

**ChatMessage** (`backend/src/models/ChatMessage.js`)
- `create()`: Encrypts and stores a new message
- `findByIdAndDecrypt()`: Retrieves and decrypts a message
- `getAllMessages()`: Gets all messages for a session (decrypted)
- `deleteOldMessages()`: Deletes messages after 4 additional messages

**User** (`backend/src/models/User.js`)
- Added `chat_invite_visible` field for privacy control
- Added `getUserMasterKey()` to retrieve user's master encryption key

#### Services

**Chat Encryption** (`backend/src/services/chatEncryption.js`)
- `generateChatCipherKey()`: Generates 256-bit random cipher key
- `encryptChatMessage()`: Encrypts message with session cipher key
- `decryptChatMessage()`: Decrypts message with session cipher key
- `encryptChatCipherKeyWithUserKey()`: Encrypts session key with user's master key
- `decryptChatCipherKeyWithUserKey()`: Decrypts session key with user's master key

**WebSocket Server** (`backend/src/utils/websocket.js`)
- Real-time message broadcasting
- Session join/leave handling
- Cipher key reset notifications
- Message read confirmations
- Chat termination notifications
- User connection management

**Email Service** (`backend/src/services/email.js`)
- `sendChatInviteEmail()`: Sends invitation emails to hidden users

#### API Routes

**Chat Routes** (`backend/src/routes/chats.js`)
- `POST /api/chats/invite`: Create chat session and send invitation
- `GET /api/chats/sessions`: Get all active sessions for user
- `GET /api/chats/:sessionId`: Get session details and decrypted cipher key
- `POST /api/chats/:sessionId/join`: Mark user as joined
- `POST /api/chats/:sessionId/reset-cipher`: Reset session cipher key
- `POST /api/chats/:sessionId/acknowledge-cipher`: Acknowledge cipher reset
- `GET /api/chats/:sessionId/messages`: Get all messages (decrypted)
- `POST /api/chats/:sessionId/messages/:messageId/read`: Mark message as read
- `POST /api/chats/:sessionId/close`: Terminate and delete chat session

### Frontend Components

#### Core Components

**ChatInviteModal** (`frontend/src/components/ChatInviteModal.jsx`)
- Modal for initiating new chat sessions
- Search by username or email
- Handles user visibility preferences

**ChatSessionList** (`frontend/src/components/ChatSessionList.jsx`)
- Displays all active chat sessions
- Shows unread message counts
- Navigation to specific chats
- Auto-refresh every 2 seconds
- Dashboard navigation button

**ChatWindow** (`frontend/src/components/ChatWindow.jsx`)
- Main chat interface
- One-line-at-a-time message display
- Redacted unread lines
- Cipher key reset UI
- Message deletion after 4 messages
- Navigation guards (browser warnings)
- Real-time WebSocket updates
- Polling fallback for reliability
- Optimistic UI updates
- Username display in timestamps

**ChatNotification** (`frontend/src/components/ChatNotification.jsx`)
- Individual notification component
- Dismissible alerts
- Dynamic positioning

**ChatNotificationManager** (`frontend/src/components/ChatNotificationManager.jsx`)
- Global notification manager
- Handles WebSocket notifications
- Displays chat invitations

#### Services

**Chat WebSocket Client** (`frontend/src/services/chatWebSocket.js`)
- WebSocket connection management
- Auto-reconnection logic
- Message sending/receiving
- Session join/leave
- Cipher key reset handling

**API Client** (`frontend/src/services/api.js`)
- `chatsAPI` object with all chat-related API methods
- RESTful API calls for chat operations

#### Integration Points

**Dashboard** (`frontend/src/components/Dashboard.jsx`)
- "Start Chat" button in header
- Chat invite modal integration
- Real-time notification display

**NotesDashboard** (`frontend/src/components/NotesDashboard.jsx`)
- "Start Chat" button in header
- Chat invite modal integration
- Real-time notification display

**UserSettings** (`frontend/src/components/UserSettings.jsx`)
- Chat visibility toggle in preferences
- Privacy control for chat invitations

**App.jsx** (`frontend/src/App.jsx`)
- Chat routes (`/chat`, `/chat/:sessionId`)
- Global ChatNotificationManager component

## User Flow

### Initiating a Chat
1. User clicks "Start Chat" button in dashboard
2. Modal opens for entering username/email
3. System checks if recipient is visible or requires email
4. Chat session created with generated cipher key
5. Recipient notified (email if hidden/offline, in-app if online)
6. Initiator redirected to chat window

### Joining a Chat
1. User receives notification (email or in-app)
2. User clicks link/notification to join
3. System decrypts session cipher key for user
4. User can now read and send messages

### Sending Messages
1. User types message in input field
2. Message encrypted with session cipher key
3. Optimistically displayed in sender's UI
4. Sent via WebSocket to server
5. Server broadcasts to recipient
6. Message stored in database
7. Old messages deleted (after 4 additional messages)

### Reading Messages
1. Messages arrive via WebSocket or polling
2. Only first unread line is visible
3. Other lines are redacted with dots
4. User clicks line to mark as read
5. Next line becomes visible
6. Process repeats until all lines read

### Cipher Key Reset
1. User clicks "Reset Cipher" button
2. Confirmation dialog warns about message loss
3. New cipher key generated
4. All participants notified
5. Previous messages cleared
6. Both users must acknowledge reset
7. Chat continues with new cipher key

### Terminating a Chat
1. User clicks "Terminate Chat" button
2. Confirmation dialog appears
3. Browser warnings if navigating away
4. Session permanently deleted
5. All messages deleted
6. All participants notified
7. Session removed from session list

## Security Considerations

### Encryption
- **AES-256-GCM**: Industry-standard encryption algorithm
- **Unique IVs**: Each message uses a unique initialization vector
- **Authentication Tags**: GCM provides authenticated encryption
- **Key Management**: Session keys encrypted with user master keys

### Message Disposal
- Messages automatically deleted after 4 additional messages
- Deletion is permanent (no recovery)
- Both participants see identical message lists
- Deletion based on message order, not sender

### Session Termination
- Complete data removal from database
- Cascading deletes ensure no orphaned data
- Both participants notified in real-time
- Session ID becomes invalid immediately

### Privacy Controls
- Users can hide from public chat invitations
- Hidden users can still be invited via email/username
- Email notifications for hidden users
- Online users receive instant notifications

## Technical Details

### WebSocket Events

**Client → Server:**
- `join_session`: Join a chat session
- `send_message`: Send an encrypted message
- `message_read`: Mark message as read
- `reset_cipher`: Request cipher key reset
- `acknowledge_cipher`: Acknowledge cipher reset

**Server → Client:**
- `connected`: Connection established
- `new_message`: New message received
- `messages_deleted`: Messages have been deleted
- `cipher_reset`: Cipher key has been reset
- `cipher_acknowledged`: Cipher reset acknowledged
- `chat_terminated`: Chat session terminated
- `notification`: Generic notification (chat invites)

### Message Deletion Logic
- Messages are kept visible until 4 additional messages arrive
- Deletion is based on `message_order` field
- Formula: Delete message with `order = currentOrder - 4`
- Ensures both participants see identical message lists
- Prevents premature deletion of current message

### Polling Fallback
- If WebSocket fails, polling mechanism activates
- Polls every 2 seconds for new messages
- Replaces local state completely with server state
- Ensures perfect synchronization between clients

### Navigation Guards
- `beforeunload`: Warns when closing/refreshing browser
- `popstate`: Warns when using browser back/forward buttons
- Custom navigation wrapper for in-app navigation
- Prevents accidental data loss

## Configuration

### User Settings
- `chat_invite_visible`: Boolean flag for visibility in chat invitations
- Default: `true` (visible)
- Can be toggled in user preferences

### Default Values
- New accounts: `chat_invite_visible = true`
- Session status: `'active'` by default
- Cipher key acknowledgment: `false` by default

## Files Created

### Backend
- `backend/migrations/add_chat_sessions.sql`
- `backend/migrations/add_chat_participants.sql`
- `backend/migrations/add_chat_messages.sql`
- `backend/migrations/add_chat_invite_visibility.sql`
- `backend/src/models/ChatSession.js`
- `backend/src/models/ChatMessage.js`
- `backend/src/routes/chats.js`
- `backend/src/services/chatEncryption.js`
- `backend/src/utils/websocket.js`

### Frontend
- `frontend/src/components/ChatInviteModal.jsx`
- `frontend/src/components/ChatSessionList.jsx`
- `frontend/src/components/ChatWindow.jsx`
- `frontend/src/components/ChatNotification.jsx`
- `frontend/src/components/ChatNotificationManager.jsx`
- `frontend/src/services/chatWebSocket.js`

### Modified Files
- `backend/src/models/User.js` - Added chat visibility and master key retrieval
- `backend/src/routes/user.js` - Chat visibility update endpoint
- `backend/src/services/email.js` - Chat invitation emails
- `backend/src/server.js` - WebSocket server initialization
- `backend/src/config/database.js` - Chat migration execution
- `backend/package.json` - Added `ws` package
- `frontend/src/components/Dashboard.jsx` - Chat button and modal
- `frontend/src/components/NotesDashboard.jsx` - Chat button and modal
- `frontend/src/components/UserSettings.jsx` - Chat visibility toggle
- `frontend/src/App.jsx` - Chat routes and notification manager
- `frontend/src/services/api.js` - Chat API methods

## Testing Checklist

### Basic Functionality
- [x] Create new chat session
- [x] Join existing chat session
- [x] Send and receive messages
- [x] Real-time message delivery
- [x] Message encryption/decryption
- [x] One-line-at-a-time reading
- [x] Message disposal after 4 messages
- [x] Cipher key reset
- [x] Cipher reset acknowledgment
- [x] Terminate chat session
- [x] Navigation guards
- [x] User visibility controls
- [x] Email notifications
- [x] In-app notifications

### Edge Cases
- [x] WebSocket reconnection
- [x] Polling fallback
- [x] Simultaneous message sends
- [x] Cipher reset during active chat
- [x] Terminate while other user is typing
- [x] Navigate away from active chat
- [x] Multiple browser tabs
- [x] Session cleanup for closed chats

## Known Limitations

1. **Message History**: Messages are permanently deleted - no recovery
2. **Cipher Reset**: Previous messages are lost when cipher is reset
3. **Session Termination**: Cannot be undone
4. **Offline Messages**: Messages only delivered when recipient is online (email notification sent)
5. **Browser Requirements**: Requires WebSocket support (all modern browsers)

## Future Enhancements (Potential)

1. **File Sharing**: Encrypted file attachments
2. **Group Chats**: Multiple participants per session
3. **Message Search**: Search within active chat sessions
4. **Chat History Export**: Before termination
5. **Typing Indicators**: Real-time typing status
6. **Read Receipts**: Individual message read confirmations
7. **Message Reactions**: Quick emoji reactions
8. **Voice/Video**: Real-time audio/video calls

## Support

For issues or questions about the chat system:
1. Check console logs for WebSocket connection status
2. Verify user has chat permissions enabled
3. Check database for active sessions
4. Review WebSocket server logs
5. Ensure email service is configured for invitations

