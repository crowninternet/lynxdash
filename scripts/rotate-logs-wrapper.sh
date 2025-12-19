#!/bin/bash
# Wrapper script to track last rotation date and ensure rotation happens every 15 days

LAST_ROTATION_FILE="/root/dashy/.last-log-rotation"
DAYS_BETWEEN_ROTATIONS=15
ROTATION_SCRIPT="/root/dashy/scripts/rotate-logs.sh"

# Get current date in seconds since epoch
CURRENT_DATE=$(date +%s)

# Check if last rotation file exists
if [ -f "$LAST_ROTATION_FILE" ]; then
    LAST_ROTATION=$(cat "$LAST_ROTATION_FILE")
    DAYS_SINCE_ROTATION=$(( (CURRENT_DATE - LAST_ROTATION) / 86400 ))
    
    if [ $DAYS_SINCE_ROTATION -lt $DAYS_BETWEEN_ROTATIONS ]; then
        echo "[$(date)] Last rotation was $DAYS_SINCE_ROTATION days ago. Skipping (need $DAYS_BETWEEN_ROTATIONS days)."
        exit 0
    fi
else
    echo "[$(date)] No previous rotation found. Running initial rotation..."
fi

# Run rotation
echo "[$(date)] Running log rotation..."
$ROTATION_SCRIPT

# Check if rotation was successful
if [ $? -eq 0 ]; then
    # Update last rotation timestamp
    echo "$CURRENT_DATE" > "$LAST_ROTATION_FILE"
    echo "[$(date)] Log rotation completed successfully. Next rotation in $DAYS_BETWEEN_ROTATIONS days."
else
    echo "[$(date)] ERROR: Log rotation failed!"
    exit 1
fi


