import React from 'react';
import { Link } from 'react-router-dom';
import lynxLogo from '../lynx.svg';
import lynxLogoWhite from '../lynx-white.svg';

function TermsOfUse() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 md:p-8">
          <div className="flex justify-center mb-6">
            <img src={lynxLogo} alt="Lynx" className="h-16 w-auto dark:hidden" />
            <img src={lynxLogoWhite} alt="Lynx" className="h-16 w-auto hidden dark:block" />
          </div>
          <h1 className="text-3xl font-bold text-gray-800 dark:text-gray-100 mb-6 text-center">
            Terms of Use
          </h1>
          
          <div className="prose prose-lg dark:prose-invert max-w-none text-gray-700 dark:text-gray-300">
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
              Last Updated: {new Date().toLocaleDateString()}
            </p>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-800 dark:text-gray-100 mb-4">
                1. Acceptance of Terms
              </h2>
              <p className="mb-4">
                By accessing and using Lynx, you accept and agree to be bound by these Terms of Use. If you do not agree to these terms, please do not use the service.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-800 dark:text-gray-100 mb-4">
                2. Account Registration and Security
              </h2>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li>You must provide accurate and complete information when creating an account</li>
                <li>You are responsible for maintaining the confidentiality of your account credentials</li>
                <li>You are responsible for all activities that occur under your account</li>
                <li>You must notify administrators immediately of any unauthorized use of your account</li>
                <li>Email verification is required to activate your account</li>
                <li>Accounts that are not verified within 10 minutes may be automatically deleted</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-800 dark:text-gray-100 mb-4">
                3. User Responsibilities
              </h2>
              <h3 className="text-xl font-semibold text-gray-800 dark:text-gray-100 mb-3 mt-4">
                3.1 Acceptable Use
              </h3>
              <p className="mb-4">You agree to use Lynx only for lawful purposes and in accordance with these Terms. You agree NOT to:</p>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li>Use the service to transmit any malicious code, viruses, or harmful content</li>
                <li>Attempt to gain unauthorized access to other users' accounts or data</li>
                <li>Interfere with or disrupt the service or servers</li>
                <li>Use automated systems to access the service without permission</li>
                <li>Share content that violates any laws or infringes on others' rights</li>
                <li>Impersonate any person or entity</li>
              </ul>

              <h3 className="text-xl font-semibold text-gray-800 dark:text-gray-100 mb-3 mt-4">
                3.2 Content Responsibility
              </h3>
              <p className="mb-4">
                You are solely responsible for all content you create, upload, or share through Lynx. You retain ownership of your content but grant Lynx the necessary rights to store, encrypt, and display your content as part of the service.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-800 dark:text-gray-100 mb-4">
                4. Chat System Usage
              </h2>
              <h3 className="text-xl font-semibold text-gray-800 dark:text-gray-100 mb-3 mt-4">
                4.1 Chat Session Rules
              </h3>
              <p className="mb-4">When using the chat system, you agree to:</p>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li>Use chat sessions only for lawful and appropriate communication</li>
                <li>Respect the privacy and security of chat participants</li>
                <li>Not attempt to intercept, decrypt, or access chat messages from sessions you are not a participant in</li>
                <li>Not share chat session links or cipher keys with unauthorized parties</li>
                <li>Understand that chat messages are disposed during chat sessions and cannot be recovered</li>
                <li>Accept that terminated chat sessions permanently delete all data for all participants</li>
              </ul>
              
              <h3 className="text-xl font-semibold text-gray-800 dark:text-gray-100 mb-3 mt-4">
                4.2 Chat Security Responsibilities
              </h3>
              <p className="mb-4">
                You are responsible for:
              </p>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li>Maintaining the security of your master cipher key, which is required to decrypt chat session cipher keys</li>
                <li>Understanding that if you lose your master cipher key, you cannot access any chat sessions (past or present)</li>
                <li>Being aware that cipher key resets during a chat session will permanently clear all previous messages in that session</li>
                <li>Understanding that chat messages are ephemeral and are disposed during active sessions</li>
                <li>Recognizing that once a chat session is terminated, all data is permanently deleted and cannot be recovered</li>
                <li>Not sharing sensitive information in chats if you require long-term retention of that information</li>
              </ul>
              
              <h3 className="text-xl font-semibold text-gray-800 dark:text-gray-100 mb-3 mt-4">
                4.3 Chat Content Responsibility
              </h3>
              <p className="mb-4">
                You are solely responsible for all content you send in chat sessions:
              </p>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li>You must not send illegal, harmful, or inappropriate content through chat</li>
                <li>You must not use chat to harass, threaten, or harm other users</li>
                <li>You are responsible for ensuring you have permission to communicate with chat recipients</li>
                <li>Lynx cannot access or monitor chat message content due to end-to-end encryption</li>
                <li>Lynx is not responsible for content exchanged in chat sessions</li>
                <li>You understand that chat messages cannot be recovered once disposed or when a session is terminated</li>
              </ul>
              
              <h3 className="text-xl font-semibold text-gray-800 dark:text-gray-100 mb-3 mt-4">
                4.4 Chat Invitations and Privacy
              </h3>
              <p className="mb-4">
                Regarding chat invitations:
              </p>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li>You can control your visibility for chat invitations in your user preferences</li>
                <li>Hidden users can still be invited if the initiator knows their username or email</li>
                <li>You should only invite users who have consented to receive chat invitations</li>
                <li>You are responsible for ensuring you have the correct username or email before sending an invitation</li>
                <li>Chat invitations sent to hidden users will result in an email notification being sent</li>
                <li>You can terminate a chat session at any time, which will notify all participants and permanently delete all data</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-800 dark:text-gray-100 mb-4">
                5. Note Sharing and Privacy
              </h2>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li>When you share a note via email, you are responsible for ensuring the recipient is authorized to receive the content</li>
                <li>Shared note links can be set to expire after a certain number of visits or time period</li>
                <li>You can revoke shared note access at any time by deleting the share link</li>
                <li>Shared notes are accessible to anyone with the share link - use caution when sharing sensitive information</li>
                <li>You can optionally include file attachments when sharing notes - if included, recipients can download files through the secure link</li>
                <li>File attachments in shared notes are decrypted when accessed by recipients - ensure you trust recipients before including attachments</li>
                <li>Lynx is not responsible for content shared outside the platform</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-800 dark:text-gray-100 mb-4">
                6. Data Security and Encryption
              </h2>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li>Note content is encrypted at rest using AES-256-GCM encryption</li>
                <li>File attachments are encrypted at rest using AES-256-GCM encryption with the same master cipher key as notes</li>
                <li>File attachments are stored as encrypted binary data (BLOBs) in the database - no separate file system storage is used</li>
                <li>File names and file types are also encrypted to protect metadata</li>
                <li>You are responsible for maintaining the security of your master cipher key</li>
                <li>If you lose your cipher key, encrypted note content and file attachments cannot be recovered</li>
                <li>You can change your cipher key at any time, which will automatically re-encrypt all your notes and file attachments</li>
                <li>File attachments are limited to 100MB per file and support Documents (PDF, Word, Excel, PowerPoint, CSV), Images (JPEG, PNG, GIF, WebP), Video (MP4, AVI, MOV, MKV, WebM), Audio (MP3, WAV, OGG, AAC, FLAC), and Archives (ZIP, RAR, 7Z, TAR, GZIP)</li>
                <li>Chat messages are encrypted end-to-end using AES-256-GCM encryption with disposable session cipher keys</li>
                <li>Each chat session uses a unique, randomly generated 256-bit cipher key that is used only for that specific session</li>
                <li>Chat session cipher keys are encrypted with each participant's master cipher key before storage</li>
                <li>Chat messages are disposed during active chat sessions and are not retained after disposal</li>
                <li>Terminated chat sessions result in permanent deletion of all messages, session data, and cipher keys</li>
                <li>Passwords are hashed and cannot be recovered if forgotten - use password reset functionality</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-800 dark:text-gray-100 mb-4">
                7. Account Suspension and Termination
              </h2>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li>Administrators reserve the right to suspend or terminate accounts that violate these Terms</li>
                <li>Suspended users can request unsuspension through the provided process</li>
                <li>You may delete your account at any time through the user settings</li>
                <li>Upon account deletion, all associated data (bookmarks, notes, categories, chat sessions) will be permanently deleted</li>
                <li>Shared note links created by deleted accounts will become invalid</li>
                <li>Active chat sessions involving a deleted account will be automatically terminated, and all chat data will be permanently deleted</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-800 dark:text-gray-100 mb-4">
                8. Service Availability and Maintenance
              </h2>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li>Lynx is provided "as is" without warranties of any kind</li>
                <li>We strive to maintain service availability but do not guarantee uninterrupted access</li>
                <li>Scheduled maintenance may temporarily interrupt service</li>
                <li>We reserve the right to modify or discontinue the service at any time</li>
              </ul>
              
              <h3 className="text-xl font-semibold text-gray-800 dark:text-gray-100 mb-3 mt-4">
                8.1 System Maintenance and Log Management
              </h3>
              <p className="mb-4">
                To ensure optimal system performance and reliability, Lynx performs automated maintenance tasks:
              </p>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li><strong>Automated Log Rotation:</strong> System log files are automatically rotated every 15 days to prevent excessive disk usage</li>
                <li><strong>Log Compression:</strong> Rotated logs are compressed to minimize storage requirements</li>
                <li><strong>Immediate Deletion:</strong> Rotated log files are deleted immediately after rotation (zero retention period)</li>
                <li><strong>No Service Interruption:</strong> Log rotation occurs automatically in the background and does not interrupt service availability</li>
                <li><strong>Maintenance Windows:</strong> Automated maintenance tasks run during low-traffic periods (2:00 AM server time) to minimize impact</li>
              </ul>
              <p className="mb-4">
                These automated maintenance procedures ensure the service remains performant and secure without requiring manual intervention or causing service disruptions. Once logs are rotated, they are immediately deleted and there is no further reference to them on the server.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-800 dark:text-gray-100 mb-4">
                9. Limitation of Liability
              </h2>
              <p className="mb-4">
                To the maximum extent permitted by law, Lynx and its administrators shall not be liable for any indirect, incidental, special, consequential, or punitive damages, including but not limited to loss of data, loss of profits, or business interruption, arising from your use of the service.
              </p>
              <p className="mb-4">
                <strong>Chat-Specific Limitations:</strong> Lynx is not liable for:
              </p>
              <ul className="list-disc pl-6 mb-4 space-y-2">
                <li>Loss of chat messages due to disposal during active sessions or session termination</li>
                <li>Inability to recover chat history after messages are disposed or sessions are terminated</li>
                <li>Content exchanged in chat sessions, as we cannot access or monitor encrypted chat messages</li>
                <li>Unauthorized access to chat sessions if your master cipher key is compromised</li>
                <li>Interruptions to chat sessions due to network issues, browser problems, or service maintenance</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-800 dark:text-gray-100 mb-4">
                10. Changes to Terms
              </h2>
              <p className="mb-4">
                We reserve the right to modify these Terms of Use at any time. Material changes will be communicated through the application or via email. Continued use of the service after changes constitutes acceptance of the modified terms.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-800 dark:text-gray-100 mb-4">
                11. Contact Information
              </h2>
              <p className="mb-4">
                For questions about these Terms of Use, please contact the administrator of this Lynx instance.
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

export default TermsOfUse;


