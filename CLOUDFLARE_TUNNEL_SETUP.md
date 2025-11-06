# Cloudflare Tunnel Configuration for Dashy

## Current Architecture

```
Internet → Cloudflare Tunnel → Nginx (port 80) → Backend (port 3001)
                                    ↓
                              Frontend (static files)
```

## Cloudflare Tunnel Configuration

Your Cloudflare tunnel should be configured to route to **Nginx on port 80**, not directly to the backend.

### Correct Configuration:

**Public Hostname:**
- Hostname: `dashy.crowndns.com`
- Service: `http://localhost:80` (or `http://127.0.0.1:80`)

### Why This Works:

1. **All requests** (frontend and API) go through Nginx
2. **Nginx serves** the frontend static files from `/var/www/dashy`
3. **Nginx proxies** `/api/*` requests to the backend on port 3001
4. **Nginx proxies** `/uploads/*` requests to the backend

### Incorrect Configuration (Won't Work):

❌ **Don't route directly to backend:**
- Service: `http://localhost:3001` ← This bypasses Nginx and won't serve the frontend

## Testing Your Configuration

1. **Check if Nginx is routing correctly:**
   ```bash
   curl http://localhost/api/health
   # Should return: {"status":"ok","message":"Dashy API is running"}
   ```

2. **Check if frontend is accessible:**
   ```bash
   curl http://localhost/ | head -20
   # Should return HTML content
   ```

3. **Check browser console:**
   - Open browser DevTools (F12)
   - Go to Console tab
   - Look for `[API]` logs showing detected hostname and API_BASE_URL
   - When accessing via `dashy.crowndns.com`, you should see:
     ```
     [API] Current hostname: dashy.crowndns.com
     [API] API_BASE_URL: (relative URLs)
     [API] Full API URL example: /api/auth/login
     ```

## Troubleshooting

### If you see "Network error: Unable to connect to server":

1. **Verify Cloudflare tunnel is routing to Nginx:**
   - Check your Cloudflare dashboard
   - Tunnel should route `dashy.crowndns.com` → `http://localhost:80`

2. **Check Nginx is running:**
   ```bash
   systemctl status nginx
   ```

3. **Check backend is running:**
   ```bash
   curl http://localhost:3001/api/health
   ```

4. **Check browser console for errors:**
   - Open DevTools → Network tab
   - Try to log in
   - Check what URL the login request is trying to reach
   - Should be: `https://dashy.crowndns.com/api/auth/login` (relative URL)

5. **Verify CORS is configured:**
   - Backend CORS allows all origins (`origin: '*'`)
   - This should work for Cloudflare tunnel

## Common Issues

### Issue: Tunnel routes to backend directly
**Symptom:** Frontend loads but API calls fail
**Solution:** Change tunnel to route to `http://localhost:80` (Nginx)

### Issue: Tunnel routes to wrong port
**Symptom:** Nothing loads
**Solution:** Verify Nginx is running on port 80 and tunnel routes there

### Issue: CORS errors
**Symptom:** Browser console shows CORS errors
**Solution:** Backend CORS is already configured to allow all origins, but verify Cloudflare isn't blocking requests

## Next Steps

1. Update your Cloudflare tunnel configuration to route to `http://localhost:80`
2. Test login via `https://dashy.crowndns.com`
3. Check browser console for `[API]` debug logs
4. If still having issues, check Network tab in DevTools to see actual request URLs

