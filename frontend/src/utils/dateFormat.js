/**
 * Formats a date string to Phoenix timezone
 * SQLite returns dates without timezone info, so we need to explicitly
 * treat them as Phoenix time (since the server is in Phoenix timezone)
 * 
 * @param {string} dateString - Date string from database (format: "YYYY-MM-DD HH:MM:SS")
 * @returns {string} Formatted date string in Phoenix timezone
 */
export function formatPhoenixDate(dateString) {
  if (!dateString) return '';
  
  // SQLite dates are stored in server timezone (Phoenix)
  // Parse the date string and treat it as Phoenix time
  // Format: "2025-11-12 10:20:03"
  const dateMatch = dateString.match(/(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2}):(\d{2})/);
  
  if (!dateMatch) {
    // Fallback to standard Date parsing
    return new Date(dateString).toLocaleString('en-US', { 
      timeZone: 'America/Phoenix', 
      dateStyle: 'short', 
      timeStyle: 'medium' 
    });
  }
  
  // Extract components
  const [, year, month, day, hour, minute, second] = dateMatch;
  
  // Create date string in ISO format, explicitly in Phoenix timezone
  // We'll create a date object and then format it
  // Since SQLite stores dates in Phoenix time, we need to parse it as such
  const date = new Date(`${year}-${month}-${day}T${hour}:${minute}:${second}`);
  
  // Get Phoenix timezone offset
  const phoenixDate = new Date(date.toLocaleString('en-US', { timeZone: 'America/Phoenix' }));
  const utcDate = new Date(date.toLocaleString('en-US', { timeZone: 'UTC' }));
  const offset = phoenixDate.getTime() - utcDate.getTime();
  
  // Adjust the date by the offset to treat it as Phoenix time
  const adjustedDate = new Date(date.getTime() - offset);
  
  return adjustedDate.toLocaleString('en-US', { 
    timeZone: 'America/Phoenix', 
    dateStyle: 'short', 
    timeStyle: 'medium' 
  });
}

/**
 * Formats a date string from SQLite to Phoenix timezone
 * SQLite's CURRENT_TIMESTAMP returns UTC time, not local time.
 * So dates in the database are stored in UTC and need to be converted to Phoenix time.
 * 
 * Phoenix doesn't observe DST, so it's always UTC-7 (MST).
 */
export function formatPhoenixDateSimple(dateString) {
  if (!dateString) return '';
  
  try {
    // SQLite format: "YYYY-MM-DD HH:MM:SS" (stored in UTC)
    // Convert to ISO format with UTC timezone indicator
    const isoString = dateString.replace(' ', 'T') + 'Z';
    const date = new Date(isoString); // Parse as UTC
    
    // Now format it in Phoenix timezone (converts from UTC to Phoenix)
    return date.toLocaleString('en-US', { 
      timeZone: 'America/Phoenix', 
      dateStyle: 'short', 
      timeStyle: 'medium' 
    });
  } catch (error) {
    console.error('Error formatting date:', error, dateString);
    // Fallback: try parsing as UTC
    try {
      const isoString = dateString.replace(' ', 'T') + 'Z';
      return new Date(isoString).toLocaleString('en-US', { 
        timeZone: 'America/Phoenix', 
        dateStyle: 'short', 
        timeStyle: 'medium' 
      });
    } catch (e) {
      return dateString; // Return original if all parsing fails
    }
  }
}

