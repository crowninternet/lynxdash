#!/bin/bash
# Log rotation script for Dashy application logs
# Rotates all log files in /root/dashy/logs/ every 15 days

LOG_DIR="/root/dashy/logs"
DATE_SUFFIX=$(date +%Y%m%d_%H%M%S)
RETENTION_DAYS=60  # Keep rotated logs for 60 days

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
    
    echo "Rotated and compressed: $logfile -> ${rotated_file}.gz"
}

# Rotate all log files
echo "Starting log rotation at $(date)"
echo "=================================="

rotate_log "${LOG_DIR}/backend.log"
rotate_log "${LOG_DIR}/frontend.log"
rotate_log "${LOG_DIR}/pm2-error.log"
rotate_log "${LOG_DIR}/pm2-out.log"

# Clean up old rotated logs (older than RETENTION_DAYS)
echo ""
echo "Cleaning up old rotated logs (older than ${RETENTION_DAYS} days)..."
find "$LOG_DIR" -name "*.log.*.gz" -type f -mtime +${RETENTION_DAYS} -delete
find "$LOG_DIR" -name "*.log.*" -type f -mtime +${RETENTION_DAYS} ! -name "*.gz" -delete

echo ""
echo "Log rotation completed at $(date)"
echo "=================================="

