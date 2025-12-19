# Security Documentation

This document describes the comprehensive security measures implemented in the Dashy application, particularly focusing on file upload security and malware protection.

## Table of Contents

- [File Upload Security](#file-upload-security)
- [Security Scanning Features](#security-scanning-features)
- [Rate Limiting](#rate-limiting)
- [Virus Scanning (Optional)](#virus-scanning-optional)
- [Security Best Practices](#security-best-practices)

## File Upload Security

All file uploads in the application are subject to comprehensive security scanning before being stored. This applies to:

1. **Note Attachments** (`/api/notes/:noteId/attachments`)
   - Maximum file size: 100MB
   - Files are encrypted and stored in the database
   - Supported types: PDF, Images (JPEG, PNG, GIF, WebP), Word documents, Excel spreadsheets, CSV files

2. **Background Images** (`/api/user/upload-background-image`)
   - Maximum file size: 20MB
   - Files are stored on disk in `/uploads/images/`
   - Supported types: JPEG, PNG, GIF, WebP

## Security Scanning Features

### 1. File Signature Validation (Magic Bytes)

**Purpose**: Prevents MIME type spoofing by verifying the actual file content matches the declared file type.

**How it works**:
- Files are checked against known magic byte signatures
- Each file type has specific byte patterns at the beginning of the file
- If the signature doesn't match the declared MIME type, the upload is rejected

**Supported Signatures**:
- **JPEG**: `FF D8 FF`
- **PNG**: `89 50 4E 47 0D 0A 1A 0A`
- **GIF**: `47 49 46 38 37 61` (GIF87a) or `47 49 46 38 39 61` (GIF89a)
- **WebP**: `52 49 46 46` (RIFF) + `57 45 42 50` (WEBP at offset 8)
- **PDF**: `25 50 44 46` (%PDF)
- **MS Office (DOC/XLS/PPT)**: `D0 CF 11 E0 A1 B1 1A E1`
- **Office Open XML (DOCX/XLSX)**: `50 4B 03 04` (ZIP format)

**Implementation**: `backend/src/utils/fileSecurity.js` → `matchesFileSignature()`

### 2. Malicious Pattern Detection

**Purpose**: Detects embedded malicious code, scripts, and dangerous patterns in file content.

**Scanned Patterns**:
- **Script Injection**: `<script>`, `javascript:`, `onerror=`, `onload=`, `onclick=`
- **Code Execution**: `eval()`, `document.write`, `.exec()`, `.system()`
- **Server-Side Code**: PHP tags (`<?php`, `<?=`), ASP tags
- **Shell Commands**: `/bin/sh`, `/bin/bash`, `cmd.exe`, `powershell`
- **SQL Injection**: `UNION SELECT`, `DROP TABLE`, `DELETE FROM`
- **Malware Indicators**: Base64-encoded PE headers (executables)

**How it works**:
- Scans the first 1MB of file content for malicious patterns
- Uses regex pattern matching to detect dangerous code
- Files containing malicious patterns are immediately rejected

**Implementation**: `backend/src/utils/fileSecurity.js` → `scanForMaliciousPatterns()`

### 3. Dangerous File Extension Blocking

**Purpose**: Prevents upload of executable files and scripts that could compromise the system.

**Blocked Extensions**:
- `.exe`, `.bat`, `.cmd`, `.com`, `.scr` (Windows executables)
- `.vbs`, `.js`, `.jar` (Scripts)
- `.sh` (Shell scripts)
- `.php`, `.asp`, `.aspx`, `.jsp` (Server-side scripts)

**Double Extension Detection**:
- Detects suspicious double extensions (e.g., `file.pdf.exe`)
- Flags files where the second-to-last extension is dangerous

**Implementation**: `backend/src/utils/fileSecurity.js` → `scanForMaliciousPatterns()`

### 4. Image Validation

**Purpose**: Prevents decompression bombs and validates image integrity.

**Protections**:
- **Dimension Limits**: Maximum 10,000 pixels per dimension
- **Decompression Bomb Detection**: Checks bytes-per-pixel ratio
  - Files with suspiciously low bytes-per-pixel (< 0.1) are rejected
  - Prevents ZIP bombs and similar attacks
- **Format Verification**: Uses Sharp library to validate image format matches declared MIME type
- **Metadata Extraction**: Extracts and validates image metadata

**Implementation**: `backend/src/utils/fileSecurity.js` → `validateImage()`

### 5. Office Document Macro Detection

**Purpose**: Warns about potentially dangerous macros in Office documents.

**Detection**:
- Scans for VBA, Macro, and AutoOpen keywords
- Generates warnings (not blocking) for documents containing macros
- Users should disable macros when opening Office documents

**Implementation**: `backend/src/utils/fileSecurity.js` → `scanFile()`

## Rate Limiting

**Purpose**: Prevents abuse and DoS attacks through file upload endpoints.

**Configuration**:
- **Limit**: 10 uploads per IP address
- **Window**: 15 minutes
- **Applied to**:
  - `/api/user/upload-background-image` (POST)
  - `/api/notes/:noteId/attachments` (POST)

**Behavior**:
- Exceeding the limit returns HTTP 429 (Too Many Requests)
- Rate limit headers are included in responses:
  - `X-RateLimit-Limit`: Maximum requests allowed
  - `X-RateLimit-Remaining`: Remaining requests in window
  - `X-RateLimit-Reset`: Time when limit resets

**Implementation**: `backend/src/server.js` → `uploadLimiter`

## Virus Scanning (Optional)

**Purpose**: Provides additional protection through antivirus scanning.

### ClamAV Integration

The application supports optional virus scanning using ClamAV, a popular open-source antivirus engine.

**Setup**:

1. **Install ClamAV**:
   ```bash
   # Debian/Ubuntu
   sudo apt-get update
   sudo apt-get install -y clamav clamav-daemon
   
   # Update virus definitions
   sudo freshclam
   
   # Start ClamAV daemon
   sudo systemctl start clamav-daemon
   sudo systemctl enable clamav-daemon
   ```

2. **Enable in Application**:
   Add to `backend/.env`:
   ```
   ENABLE_VIRUS_SCAN=true
   ```

**How it works**:
- Files are written to a temporary location
- ClamAV scans the file using `clamdscan` (preferred) or `clamscan` (fallback)
- If a virus is detected, the upload is rejected
- Temporary files are cleaned up after scanning

**Fallback Behavior**:
- If ClamAV is not available, scanning is skipped with a warning
- Other security checks still apply
- Application continues to function normally

**Implementation**: `backend/src/utils/fileSecurity.js` → `scanWithClamAV()`

## Security Best Practices

### For Administrators

1. **Enable Virus Scanning**: Set `ENABLE_VIRUS_SCAN=true` in production environments
2. **Keep ClamAV Updated**: Regularly run `sudo freshclam` to update virus definitions
3. **Monitor Logs**: Check application logs for security warnings and blocked uploads
4. **Review Rate Limits**: Adjust rate limits in `server.js` if needed for your use case

### For Developers

1. **File Size Limits**: Configured in multer settings:
   - Note attachments: 100MB (`backend/src/routes/note-attachments.js`)
   - Background images: 20MB (`backend/src/routes/user.js`)

2. **Adding New File Types**:
   - Add MIME type to `allowedMimeTypes` array
   - Add magic bytes signature to `FILE_SIGNATURES` in `fileSecurity.js`
   - Update file size limits if needed

3. **Customizing Security**:
   - Modify `MALICIOUS_PATTERNS` array to add/remove patterns
   - Adjust `maxScanSize` (default: 1MB) for pattern scanning
   - Modify image validation limits in `validateImage()`

### Security Logging

The application logs security events:

- **Security Scan Failures**: Logged with filename and detected issues
- **Security Warnings**: Logged for non-blocking issues (e.g., Office macros)
- **Rate Limit Exceeded**: Logged by express-rate-limit middleware

Check logs at:
- PM2 logs: `pm2 logs dashy-backend`
- Application logs: `backend/logs/backend.log`

## Security Architecture

```
┌─────────────────┐
│  File Upload    │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Multer Filter  │  ← MIME type validation
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Security Scanner│
│  ┌───────────┐  │
│  │ Magic     │  │  ← File signature validation
│  │ Bytes     │  │
│  └───────────┘  │
│  ┌───────────┐  │
│  │ Pattern   │  │  ← Malicious pattern detection
│  │ Detection │  │
│  └───────────┘  │
│  ┌───────────┐  │
│  │ Image     │  │  ← Image validation (if image)
│  │ Validation│  │
│  └───────────┘  │
│  ┌───────────┐  │
│  │ Virus     │  │  ← ClamAV scan (optional)
│  │ Scan      │  │
│  └───────────┘  │
└────────┬────────┘
         │
    ┌────┴────┐
    │         │
    ▼         ▼
  Safe    Rejected
         │
         └──→ Error response with details
```

## Response Codes

- **200 OK**: File uploaded successfully
- **400 Bad Request**: File failed security scan (includes `issues` array)
- **413 Payload Too Large**: File exceeds size limit
- **429 Too Many Requests**: Rate limit exceeded
- **500 Internal Server Error**: Server error during upload

## Error Response Format

When a file fails security scanning:

```json
{
  "message": "File failed security scan",
  "issues": [
    "File signature does not match declared MIME type: image/jpeg",
    "Potentially malicious pattern detected: /<script[^>]*>/i"
  ]
}
```

## Testing Security

To test the security scanner:

1. **Test Magic Bytes**: Upload a file with incorrect extension (e.g., rename `.exe` to `.pdf`)
2. **Test Pattern Detection**: Upload a file containing `<script>` tags
3. **Test Rate Limiting**: Make 11 upload requests within 15 minutes
4. **Test Image Validation**: Upload an extremely large image (>10,000px)

## Future Enhancements

Potential future security improvements:

- [ ] Sandboxed file processing for additional isolation
- [ ] Content Disarm and Reconstruction (CDR) for Office documents
- [ ] Integration with additional antivirus engines
- [ ] Machine learning-based malware detection
- [ ] File quarantine system for suspicious files
- [ ] Enhanced logging and alerting for security events

## References

- [OWASP File Upload Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html)
- [ClamAV Documentation](https://docs.clamav.net/)
- [Sharp Documentation](https://sharp.pixelplumbing.com/)

## Support

For security concerns or vulnerabilities, please contact the development team or create an issue in the repository.

