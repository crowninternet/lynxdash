#!/bin/bash
# Dashy restart script

echo "Restarting Dashy services..."

# Restart backend with PM2
echo "Restarting backend..."
pm2 restart dashy-backend

# Restart frontend
echo "Restarting frontend..."
pkill -f vite
sleep 2
cd /root/dashy/frontend && npm run dev > /root/dashy/logs/frontend.log 2>&1 &

sleep 3

echo ""
echo "Service Status:"
pm2 status

echo ""
echo "Checking services..."
curl -k -s https://localhost:3001/api/health > /dev/null && echo "Backend: OK" || echo "Backend: ERROR"
curl -k -s https://localhost/ > /dev/null && echo "Frontend: OK" || echo "Frontend: ERROR"

echo ""
echo "Done!"


