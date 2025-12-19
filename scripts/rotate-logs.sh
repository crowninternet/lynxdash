#!/bin/bash
# Log rotation script for Dashy application logs
# Rotates all log files in /root/dashy/logs/ every 15 days

LOG_DIR="/root/dashy/logs"
DATE_SUFFIX=$(date +%Y%m%d_%H%M%S)
RETENTION_DAYS=0  # Delete rotated logs immediately (no retention)

# Ensure log directory exists
if [ ! -d "$LOG_DIR" ]; then
    echo "Error: Log directory $LOG_DIR does not exist"
    exit 1
fi

# Function to rotate a log file
rotate_log() {
    local logfile="$1"
    
    if [ ! -f "$logfile" ]; then
        echo "Skipping $logfile (file does not exist)"
        return
    fi
    
    # Check if file has content
    if [ ! -s "$logfile" ]; then
        echo "Skipping $logfile (file is empty)"
        return
    fi
    
    # Create rotated filename with timestamp
    rotated_file="${logfile}.${DATE_SUFFIX}"
    
    # Rotate the log file
    mv "$logfile" "$rotated_file"
    
    # Compress the rotated log
    gzip "$rotated_file"
    
    # Delete the compressed log immediately (zero retention)
    rm -f "${rotated_file}.gz"
    
    echo "Rotated, compressed, and deleted: $logfile -> ${rotated_file}.gz (deleted immediately)"
}

# Rotate all log files
echo "Starting log rotation at $(date)"
echo "=================================="

rotate_log "${LOG_DIR}/backend.log"
rotate_log "${LOG_DIR}/frontend.log"
rotate_log "${LOG_DIR}/pm2-error.log"
rotate_log "${LOG_DIR}/pm2-out.log"

# Clean up any remaining rotated logs (zero retention - immediate deletion)
echo ""
echo "Cleaning up any remaining rotated logs (zero retention - immediate deletion)..."
find "$LOG_DIR" -name "*.log.*.gz" -type f -delete
find "$LOG_DIR" -name "*.log.*" -type f ! -name "*.gz" -delete

echo ""
echo "Log rotation completed at $(date)"
echo "=================================="

