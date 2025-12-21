import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import lynxLogo from '../lynx.svg';
import lynxLogoWhite from '../lynx-white.svg';

function PrivacyPolicy() {
  // Scroll to anchor if hash is present in URL
  useEffect(() => {
    const hash = window.location.hash;
    if (hash) {
      // Wait for content to render, then scroll
      setTimeout(() => {
        const element = document.querySelector(hash);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'start' });
          // Add a small offset for sticky header
          window.scrollBy(0, -20);
        }
      }, 100);
    }
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 md:p-8">
          <div className="flex justify-center mb-6">
            <img src={lynxLogo} alt="Lynx" className="h-16 w-auto dark:hidden" />
            <img src={lynxLogoWhite} alt="Lynx" className="h-16 w-auto hidden dark:block" />
          </div>
          <h1 className="text-3xl font-bold text-gray-800 dark:text-gray-100 mb-6 text-center">
            Privacy Policy
          </h1>
          
          <div className="prose prose-lg dark:prose-invert max-w-none text-gray-700 dark:text-gray-300">
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
              Last Updated: {new Date().toLocaleDateString()}
            </p>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-800 dark:text-gray-100 mb-4">
                1. Information We Collect
              </h2>
              <p className="mb-4">
                Lynx collects the following types of information:
              </p>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li><strong>Account Information:</strong> Username, email address, first name, last name (optional), and password (hashed)</li>
                <li><strong>User Preferences:</strong> Dark mode preference, background image, background opacity, zip code for weather</li>
                <li><strong>Content Data:</strong> Bookmarks, notes, categories, and associated metadata</li>
                <li><strong>File Attachments:</strong> Files attached to notes (documents, images, videos, audio files, archives) are stored as encrypted binary data</li>
                <li><strong>Chat Data:</strong> Chat session information, encrypted chat messages, chat participant data, and chat visibility preferences</li>
                <li><strong>Usage Data:</strong> Last login timestamps, account creation dates</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-800 dark:text-gray-100 mb-4">
                2. Data Storage and Security
              </h2>
              <h3 className="text-xl font-semibold text-gray-800 dark:text-gray-100 mb-3 mt-4">
                2.1 Database Storage
              </h3>
              <p className="mb-4">
                All data is stored locally on our server using SQLite database. The database file is stored securely and is not accessible to external parties.
              </p>
              
              <h3 id="cipher-keys" className="text-xl font-semibold text-gray-800 dark:text-gray-100 mb-3 mt-4">
                2.2 Note Encryption and Cipher Keys
              </h3>
              
              <h4 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-3 mt-4">
                What is a Cipher Key?
              </h4>
              <p className="mb-4">
                A cipher key is a secret password-like string that acts as the master key for encrypting and decrypting your notes. Think of it like a physical key to a safe: without the key, the safe cannot be opened, and only someone with the exact key can access its contents. In cryptographic terms, your cipher key is used with the AES-256-GCM (Advanced Encryption Standard with 256-bit keys and Galois/Counter Mode) algorithm to transform your readable note content into encrypted ciphertext that appears as random, unintelligible data.
              </p>
              
              <h4 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-3 mt-4">
                Why Do We Need Cipher Keys?
              </h4>
              <p className="mb-4">
                Cipher keys provide <strong>end-to-end encryption</strong> for your notes, ensuring that your private information remains confidential even if our database is compromised. Unlike your account password (which we hash and store), your cipher key is never stored on our servers in any form that would allow us to decrypt your notes. This means:
              </p>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li><strong>Zero-Knowledge Architecture:</strong> We have zero knowledge of your note contents. Even if our servers are breached, attackers cannot read your notes without your cipher key.</li>
                <li><strong>Protection from Insider Threats:</strong> Our administrators, developers, and support staff cannot access your notes, even with full database access.</li>
                <li><strong>Legal Protection:</strong> Since we cannot decrypt your notes, we cannot be compelled to provide readable note content in legal proceedings.</li>
                <li><strong>Privacy by Design:</strong> Your notes are protected by design, not by policy. The encryption is mathematically enforced.</li>
              </ul>
              
              <h4 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-3 mt-4">
                How Cipher Keys Work
              </h4>
              <p className="mb-4">
                When you create or edit a note, here's what happens behind the scenes:
              </p>
              <ol className="list-decimal pl-6 mb-4 space-y-2">
                <li><strong>Encryption Process:</strong> Your cipher key is combined with your note content using AES-256-GCM encryption. This algorithm uses your key to scramble the data mathematically, producing encrypted ciphertext. The encryption process also generates an authentication tag that ensures data integrity.</li>
                <li><strong>Storage:</strong> Only the encrypted ciphertext is stored in our database. Your original note content never touches our servers in readable form.</li>
                <li><strong>Decryption Process:</strong> When you view a note, your cipher key (entered in your browser) is used to decrypt the ciphertext back into readable content. This decryption happens entirely in your web browser using JavaScript, meaning your cipher key never leaves your device.</li>
                <li><strong>Key Management:</strong> Your cipher key is stored only in your browser's memory during your session. It is never sent to our servers, never stored in our database, and never logged in any form.</li>
              </ol>
              
              <h4 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-3 mt-4">
                What We Cannot See or Do
              </h4>
              <p className="mb-4">
                <strong>Critical Privacy Guarantee:</strong> We want to be absolutely clear about what we cannot access:
              </p>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li><strong>We cannot see your cipher key:</strong> Your cipher key is never transmitted to our servers. It exists only in your browser's memory when you're actively using notes, and is never stored, logged, or transmitted.</li>
                <li><strong>We cannot decrypt your notes:</strong> Without your cipher key, your encrypted notes are mathematically impossible for us to decrypt. Even with full access to our database, servers, and code, we cannot read your note contents.</li>
                <li><strong>We cannot recover your notes if you lose your cipher key:</strong> If you forget your cipher key, we cannot help you recover your notes. This is by design—it ensures that only you can access your data.</li>
                <li><strong>We cannot see note content in transit:</strong> When you save or load notes, only encrypted ciphertext is transmitted over HTTPS. Your readable content never leaves your device unencrypted.</li>
                <li><strong>We cannot access notes for support:</strong> If you need help with a note, we cannot view its contents to assist you, as we don't have access to your cipher key.</li>
              </ul>
              
              <h4 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-3 mt-4">
                Your Cipher Key: Your Only Access Point
              </h4>
              <p className="mb-4">
                Your cipher key is the <strong>only</strong> way to encrypt and decrypt your notes. This means:
              </p>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li><strong>You must set a cipher key</strong> before you can create any notes. This ensures all your notes are protected from the moment they're created.</li>
                <li><strong>You must remember your cipher key</strong> to access your notes. We recommend storing it securely in a password manager or another secure location.</li>
                <li><strong>Changing your cipher key</strong> requires re-encrypting all your notes with the new key. You must provide your current cipher key to change it, ensuring only you can modify your encryption.</li>
                <li><strong>Your cipher key must be different from your account password</strong> for security reasons. This ensures that even if your account password is compromised, your notes remain protected.</li>
                <li><strong>Cipher key requirements:</strong> Your cipher key must meet the same strength requirements as your password (minimum 12 characters, including uppercase, lowercase, numbers, and special characters) to ensure cryptographic security.</li>
              </ul>
              
              <div className="bg-blue-50 dark:bg-blue-900/20 border-l-4 border-blue-500 p-4 my-4">
                <p className="text-sm text-blue-800 dark:text-blue-200">
                  <strong>Important Security Reminder:</strong> Keep your cipher key in a safe place externally. We will never display your cipher key on any screen, and you will need your current cipher key to change it in the future. If you lose your cipher key, your notes cannot be recovered.
                </p>
              </div>
              
              <h4 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-3 mt-4">
                Technical Implementation Details
              </h4>
              <p className="mb-4">
                For those interested in the technical specifics:
              </p>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li><strong>Encryption Algorithm:</strong> AES-256-GCM (Advanced Encryption Standard with 256-bit keys in Galois/Counter Mode)</li>
                <li><strong>Key Derivation:</strong> Your cipher key is used directly with AES-256-GCM. The key must be at least 32 bytes (256 bits) when processed, which is ensured by our password strength requirements.</li>
                <li><strong>Initialization Vector (IV):</strong> A unique, random IV is generated for each note encryption operation, ensuring that identical note content produces different ciphertext each time.</li>
                <li><strong>Authentication Tag:</strong> GCM mode provides built-in authentication, ensuring that any tampering with encrypted data is detected during decryption.</li>
                <li><strong>Client-Side Processing:</strong> All encryption and decryption operations occur in your web browser using the Web Crypto API, ensuring your cipher key never leaves your device.</li>
                <li><strong>Database Storage:</strong> Only encrypted ciphertext, IVs, and authentication tags are stored in our database. No key material is ever stored.</li>
              </ul>
              
              <h3 id="file-attachments" className="text-xl font-semibold text-gray-800 dark:text-gray-100 mb-3 mt-4">
                2.3 File Attachment Encryption and Storage
              </h3>
              
              <h4 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-3 mt-4">
                How File Attachments Are Encrypted
              </h4>
              <p className="mb-4">
                File attachments to notes (including documents, images, videos, audio files, and archives) are protected with the same level of encryption as your note content:
              </p>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li><strong>Same Cipher Key:</strong> File attachments use your master cipher key (the same key used for note encryption) to encrypt the binary file data</li>
                <li><strong>Binary Encryption:</strong> Files are encrypted as raw binary data using AES-256-GCM encryption, ensuring the entire file content is protected</li>
                <li><strong>Metadata Encryption:</strong> File names and MIME types are also encrypted using your cipher key, so even file identifiers remain private</li>
                <li><strong>Zero-Knowledge Storage:</strong> We cannot see file names, file types, or file contents - everything is encrypted before storage</li>
              </ul>
              
              <h4 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-3 mt-4">
                How Files Are Stored at Rest
              </h4>
              <p className="mb-4">
                Encrypted file attachments are stored directly in our database:
              </p>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li><strong>Database Storage:</strong> Files are stored as encrypted BLOBs (Binary Large Objects) in the database - no separate file system storage is used</li>
                <li><strong>Encrypted Format:</strong> The encrypted file data is stored as a hexadecimal string containing the initialization vector (IV), salt, authentication tag, and encrypted binary data</li>
                <li><strong>One File Per Note:</strong> Each note can have one file attachment (uploading a new file replaces any existing attachment)</li>
                <li><strong>Size Limits:</strong> File attachments are limited to 100MB per file to ensure system performance</li>
                <li><strong>Supported Formats:</strong> Documents (PDF, Word .doc/.docx, Excel .xls/.xlsx, PowerPoint .ppt/.pptx, CSV), Images (JPEG, PNG, GIF, WebP), Video (MP4, AVI, MOV, MKV, WebM), Audio (MP3, WAV, OGG, AAC, FLAC), Archives (ZIP, RAR, 7Z, TAR, GZIP)</li>
              </ul>
              
              <h4 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-3 mt-4">
                File Decryption and Access
              </h4>
              <p className="mb-4">
                When you download a file attachment:
              </p>
              <ol className="list-decimal pl-6 mb-4 space-y-2">
                <li><strong>Retrieval:</strong> The encrypted file data is retrieved from the database</li>
                <li><strong>Decryption:</strong> Your cipher key is used to decrypt the file data using AES-256-GCM</li>
                <li><strong>Client-Side Processing:</strong> Decryption happens entirely in your web browser - your cipher key never leaves your device</li>
                <li><strong>Download:</strong> The decrypted file is provided to your browser for download</li>
                <li><strong>No Temporary Storage:</strong> Decrypted files are never stored on our servers - they exist only in your browser's memory during the download process</li>
              </ol>
              
              <h4 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-3 mt-4">
                File Attachments in Shared Notes
              </h4>
              <p className="mb-4">
                When you share a note via email, you have the option to include file attachments:
              </p>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li><strong>Optional Inclusion:</strong> You can choose whether to include file attachments when sharing a note - this is an explicit opt-in choice</li>
                <li><strong>Secure Access:</strong> If included, recipients can download the file through the secure shared note link</li>
                <li><strong>Same Encryption:</strong> Shared file attachments remain encrypted with your cipher key until the recipient accesses them</li>
                <li><strong>Decryption on Access:</strong> Files are decrypted server-side when the recipient downloads them (using your cipher key stored in our encrypted database)</li>
                <li><strong>Access Control:</strong> File downloads from shared notes respect the same expiration rules as the note itself (visit limits or time limits)</li>
                <li><strong>No Email Attachment:</strong> Files are never sent as email attachments - recipients access them through the secure link</li>
              </ul>
              
              <div className="bg-blue-50 dark:bg-blue-900/20 border-l-4 border-blue-500 p-4 my-4">
                <p className="text-sm text-blue-800 dark:text-blue-200">
                  <strong>Important:</strong> When you include a file attachment in a shared note, the recipient will be able to download the file through the secure link. The file is decrypted using your cipher key when accessed. The recipient never sees or knows what your cipher is. The secure link is tied to your account and therefore uses your cipher to decode the file without the recipient ever having access to your cipher.
                </p>
              </div>
              
              <p className="mb-4">
                <strong>Password Security:</strong> User passwords are hashed using bcrypt with secure rounds before storage. Passwords are never stored in plain text and cannot be recovered by administrators.
              </p>
              <p className="mb-4">
                <strong>Sensitive Configuration:</strong> System-level sensitive data (such as SendGrid API keys) are encrypted before storage in the database.
              </p>
              
              <h3 id="chat-encryption" className="text-xl font-semibold text-gray-800 dark:text-gray-100 mb-3 mt-4">
                2.4 Chat Encryption and Security
              </h3>
              
              <h4 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-3 mt-4">
                Chat Session Encryption
              </h4>
              <p className="mb-4">
                Chat messages are protected with end-to-end encryption using disposable cipher keys:
              </p>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li><strong>Disposable Cipher Keys:</strong> Each chat session uses a unique, randomly generated 256-bit cipher key that is used only for that specific chat session</li>
                <li><strong>AES-256-GCM Encryption:</strong> All chat messages are encrypted using the same AES-256-GCM algorithm used for notes, ensuring military-grade security</li>
                <li><strong>Session-Based Keys:</strong> Each chat session has its own independent cipher key - keys are never reused across different chat sessions</li>
                <li><strong>Key Reset Capability:</strong> Chat participants can reset the cipher key during an active chat session, which generates a new key and clears all previous messages</li>
                <li><strong>Key Storage:</strong> Session cipher keys are encrypted with each participant's master cipher key before storage, ensuring only authorized participants can decrypt messages</li>
              </ul>
              
              <h4 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-3 mt-4">
                Chat Message Disposal
              </h4>
              <p className="mb-4">
                Chat messages are disposed during chat sessions for security and privacy:
              </p>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li><strong>Automatic Disposal:</strong> Messages are automatically deleted after a certain number of additional messages are received, ensuring old messages don't accumulate</li>
                <li><strong>Permanent Deletion:</strong> Once messages are disposed, they are permanently removed from the database and cannot be recovered</li>
                <li><strong>Session Termination:</strong> When a chat session is terminated, all messages, session data, and cipher keys are permanently deleted from the system</li>
                <li><strong>No Message History:</strong> Chat messages are not retained after disposal or session termination - there is no recoverable chat history</li>
                <li><strong>Ephemeral by Design:</strong> The chat system is designed to be ephemeral - messages exist only during active chat sessions</li>
              </ul>
              
              <h4 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-3 mt-4">
                Chat Privacy Controls
              </h4>
              <p className="mb-4">
                Users have control over their chat visibility and participation:
              </p>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li><strong>Visibility Settings:</strong> Users can choose to be visible or hidden from public chat invitations in their user preferences</li>
                <li><strong>Hidden Users:</strong> Hidden users can still be invited to chats if the initiator knows their username or email address</li>
                <li><strong>Email Notifications:</strong> Hidden users receive email notifications when invited to a chat session</li>
                <li><strong>In-App Notifications:</strong> Online users receive real-time in-app notifications for chat invitations</li>
                <li><strong>Session Access:</strong> Only chat participants can access and decrypt messages for their active chat sessions</li>
              </ul>
              
              <h4 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-3 mt-4">
                What We Cannot See in Chats
              </h4>
              <p className="mb-4">
                <strong>Critical Privacy Guarantee for Chats:</strong> Similar to notes, we want to be clear about chat message privacy:
              </p>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li><strong>We cannot see chat message content:</strong> All chat messages are encrypted with session-specific cipher keys that we cannot decrypt</li>
                <li><strong>We cannot see session cipher keys:</strong> Session cipher keys are encrypted with each participant's master cipher key, which we cannot access</li>
                <li><strong>We cannot decrypt chat messages:</strong> Without the session cipher key (which requires a participant's master cipher key), chat messages are mathematically impossible to decrypt</li>
                <li><strong>We cannot recover terminated chats:</strong> Once a chat session is terminated, all data is permanently deleted and cannot be recovered</li>
                <li><strong>We cannot access chat history:</strong> There is no chat history stored - messages are disposed during active sessions</li>
              </ul>
              
              <div className="bg-blue-50 dark:bg-blue-900/20 border-l-4 border-blue-500 p-4 my-4">
                <p className="text-sm text-blue-800 dark:text-blue-200">
                  <strong>Important Chat Security Reminder:</strong> Chat sessions use disposable cipher keys that are unique to each session. If you reset the cipher key during a chat, all previous messages in that session will be permanently cleared. Once a chat session is terminated, all data is permanently deleted and cannot be recovered.
                </p>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-800 dark:text-gray-100 mb-4">
                3. Authentication and Sessions
              </h2>
              <h3 className="text-xl font-semibold text-gray-800 dark:text-gray-100 mb-3 mt-4">
                3.1 JWT Tokens
              </h3>
              <p className="mb-4">
                Lynx uses JSON Web Tokens (JWT) for authentication:
              </p>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li><strong>Access Tokens:</strong> Short-lived tokens used for API authentication</li>
                <li><strong>Refresh Tokens:</strong> Longer-lived tokens used to obtain new access tokens</li>
                <li>Tokens are stored in browser localStorage (not cookies)</li>
                <li>Tokens contain user ID and expiration information</li>
                <li>Tokens are automatically refreshed before expiration</li>
              </ul>
              
              <h3 className="text-xl font-semibold text-gray-800 dark:text-gray-100 mb-3 mt-4">
                3.2 Local Storage
              </h3>
              <p className="mb-4">
                The application uses browser localStorage to store:
              </p>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li>Access and refresh tokens for session management</li>
                <li>User profile information (excluding sensitive data like background images)</li>
                <li>Dark mode preference for immediate UI rendering</li>
              </ul>
              <p className="mb-4">
                <strong>Note:</strong> We do not use HTTP cookies for session management. All session data is stored in localStorage, which is managed by your browser.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-800 dark:text-gray-100 mb-4">
                4. Data Sharing and Disclosure
              </h2>
              <p className="mb-4">
                <strong>Note Sharing:</strong> When you share a note via email:
              </p>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li>A unique, secure share token is generated</li>
                <li>The recipient receives an email with a link to view the note</li>
                <li>Shared notes can have expiration limits (by visits or time)</li>
                <li>You can delete shared note links at any time</li>
                <li>Shared notes are decrypted only when accessed via the share link</li>
                <li>You can optionally include file attachments in shared notes - if included, recipients can download the file through the secure link</li>
                <li>File attachments in shared notes are decrypted server-side when downloaded by the recipient (using your stored cipher key)</li>
                <li>File downloads from shared notes respect the same expiration rules as the note view</li>
              </ul>
              <p className="mb-4">
                <strong>Third-Party Services:</strong> We use SendGrid for email delivery. Email addresses and note titles are transmitted to SendGrid only for the purpose of sending shared note notifications. SendGrid's privacy policy applies to their handling of this data.
              </p>
              <p className="mb-4">
                <strong>Weather Data:</strong> Weather information is fetched from Open-Meteo API using your zip code. Your zip code is sent to Open-Meteo for weather data retrieval.
              </p>
              <p className="mb-4">
                <strong>Chat Invitations:</strong> When you invite someone to a chat, their email address (if they are hidden) or username is used to send the invitation. Chat invitations are sent via email for hidden users or displayed as in-app notifications for online users. The chat session is created only when the recipient joins the chat.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-800 dark:text-gray-100 mb-4">
                5. Your Rights and Control
              </h2>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li><strong>Access:</strong> You can access all your data through the application interface</li>
                <li><strong>Modification:</strong> You can update your profile information, bookmarks, and notes at any time</li>
                <li><strong>Deletion:</strong> You can delete your account, bookmarks, notes, categories, and chat sessions at any time</li>
                <li><strong>Encryption:</strong> You control your note encryption key and can change it at any time</li>
                <li><strong>Chat Control:</strong> You can terminate chat sessions at any time, which permanently deletes all chat data for all participants</li>
                <li><strong>Chat Visibility:</strong> You can control your visibility for chat invitations in your user preferences</li>
                <li><strong>Data Export:</strong> You can view and export your data through the application interface</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-800 dark:text-gray-100 mb-4">
                6. Data Retention
              </h2>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li>Account data is retained until you delete your account</li>
                <li>Deleted accounts and associated data are permanently removed from the database</li>
                <li>Shared note links expire based on the limits you set, or can be manually deleted</li>
                <li>Chat messages are disposed during active chat sessions and are not retained after disposal</li>
                <li>Terminated chat sessions are permanently deleted immediately - no chat history is retained</li>
                <li>Log files are automatically rotated and compressed every 15 days, with rotated logs deleted immediately (zero retention)</li>
              </ul>
              
              <h3 className="text-xl font-semibold text-gray-800 dark:text-gray-100 mb-3 mt-4">
                6.1 Log File Management
              </h3>
              <p className="mb-4">
                To ensure system performance and maintain security, Lynx implements automated log rotation:
              </p>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li><strong>Automatic Rotation:</strong> All application log files are automatically rotated every 15 days</li>
                <li><strong>Compression:</strong> Rotated log files are compressed using gzip to save storage space</li>
                <li><strong>Timestamped Archives:</strong> Each rotated log file is given a timestamp suffix (e.g., backend.log.20251219_104156.gz) for easy identification</li>
                <li><strong>Retention Period:</strong> Rotated log files are deleted immediately after rotation (zero retention period)</li>
                <li><strong>Log Files Managed:</strong> The system rotates backend.log, frontend.log, pm2-error.log, and pm2-out.log</li>
                <li><strong>No Manual Intervention Required:</strong> The rotation process runs automatically via scheduled tasks and requires no user action</li>
              </ul>
              <p className="mb-4">
                This automated log management ensures that log files do not consume excessive disk space. Once logs are rotated, they are immediately deleted and there is no further reference to them on the server.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-800 dark:text-gray-100 mb-4">
                7. Security Measures
              </h2>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li>All data transmission uses HTTPS encryption</li>
                <li>Note content is encrypted at rest with AES-256-GCM</li>
                <li>Chat messages are encrypted end-to-end with AES-256-GCM using disposable session cipher keys</li>
                <li>Chat session cipher keys are encrypted with each participant's master cipher key</li>
                <li>File attachments are encrypted at rest with AES-256-GCM using the same cipher key as notes</li>
                <li>File attachments are stored as encrypted BLOBs in the database (no file system storage)</li>
                <li>Passwords are hashed with bcrypt</li>
                <li>JWT tokens are signed and validated on every request</li>
                <li>WebSocket connections for chat are authenticated using JWT tokens</li>
                <li>SQL injection protection through parameterized queries</li>
                <li>Regular security updates and monitoring</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-800 dark:text-gray-100 mb-4">
                8. Contact Information
              </h2>
              <p className="mb-4">
                If you have questions about this Privacy Policy or how your data is handled, please contact the administrator of this Lynx instance.
              </p>
            </section>

            <div className="mt-8 pt-6 border-t border-gray-200 dark:border-gray-700">
              <Link 
                to="/" 
                className="text-blue-600 dark:text-blue-400 hover:underline"
              >
                ← Back to Home
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default PrivacyPolicy;


