# Dashy - Modern Dashboard Application

A beautiful, modern dashboard application for organizing and accessing frequently visited URLs. Built with Node.js, React, and SQLite.

## Features

- **User Authentication**: Secure JWT-based authentication system with refresh tokens
- **Bookmark Management**: Add, edit, delete, and organize bookmarks
- **Categories**: Organize bookmarks into custom categories with colors and icons
- **Search**: Real-time search across all bookmarks
- **Drag & Drop**: Reorder bookmarks and move them between categories
- **Favicon Fetching**: Automatic icon retrieval from URLs with HTML parsing support
- **Heroicons Library**: Full Heroicons icon library integration with categorized icon picker
- **Category-Colored Icons**: Bookmark icons automatically match their category colors
- **Custom Background Images**: Upload custom background images for the bookmarks pane with opacity control
- **Weather Widget**: Real-time weather display using Open-Meteo API with user-defined zip code preference
- **Location Name Display**: Real-time location lookup and display in profile settings when entering zip code
- **Hover Effects**: Interactive bookmark cards with 2% scale transform and theme-aware background colors
- **Responsive Design**: Modern, mobile-friendly UI built with Tailwind CSS with swipeable category drawer
- **Performance Optimized**: Client-side filtering, progressive loading, and optimized API calls

## Tech Stack

- **Backend**: Node.js with Express.js
- **Frontend**: React with Vite
- **Database**: SQLite with better-sqlite3
- **Authentication**: JWT (jsonwebtoken) with refresh tokens
- **Process Manager**: PM2
- **Web Server**: Nginx (reverse proxy and static file serving)
- **Styling**: Tailwind CSS
- **Icons**: Heroicons (@heroicons/react)
- **Weather API**: Open-Meteo

## Prerequisites

- Node.js (v18 or higher)
- npm or yarn
- PM2 (for production)

## Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd dashy
```

2. Install dependencies:
```bash
npm run install:all
```

Or install manually:
```bash
cd backend && npm install
cd ../frontend && npm install
```

3. Set up environment variables:
```bash
cd backend
cp .env.example .env
```

Edit `.env` and set your configuration:
```
PORT=3001
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
DB_PATH=./data/dashy.db
NODE_ENV=development
```

4. Initialize the database:
```bash
cd backend
npm run init-db
```

## Development

### Start Backend Server
```bash
npm run dev:backend
# or
cd backend && npm run dev
```

The backend will run on `http://localhost:3001`

### Start Frontend Development Server
```bash
npm run dev:frontend
# or
cd frontend && npm start
```

The frontend will run on `http://localhost:5173` (Vite default port)

**Note**: The frontend connects directly to the backend using `VITE_API_URL` environment variable. No proxy is required.

## Production Deployment

### With PM2 and Nginx

1. Build the frontend:
```bash
cd frontend
npm run build
cp -r dist/* /var/www/dashy/
```

2. Configure Nginx (see `/etc/nginx/sites-available/dashy`):
   - Serves static files from `/var/www/dashy`
   - Proxies `/api` and `/uploads` to backend on port 3001
   - Handles SPA routing for React Router

3. Start the backend with PM2:
```bash
pm2 start ecosystem.config.js
```

4. View PM2 status:
```bash
pm2 status
```

5. View logs:
```bash
pm2 logs dashy-backend
```

6. Stop the application:
```bash
pm2 stop dashy-backend
```

7. Restart the application:
```bash
pm2 restart dashy-backend
```

8. Save PM2 configuration:
```bash
pm2 save
pm2 startup
```

### Performance Optimizations

- **Client-side filtering**: Category switching is instant with client-side filtering
- **Progressive loading**: Bookmarks and categories load in parallel
- **Optimized authentication**: Separate auth API instance with faster timeouts
- **Reduced bcrypt rounds**: Faster password hashing (10 rounds vs 12)
- **Direct backend connection**: No Vite proxy overhead in production
- **Nginx reverse proxy**: Efficient static file serving and API proxying

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register a new user
- `POST /api/auth/login` - Login user

### Bookmarks
- `GET /api/bookmarks` - Get all bookmarks (optional query: `category_id`)
- `GET /api/bookmarks/search?q=query` - Search bookmarks
- `GET /api/bookmarks/:id` - Get single bookmark
- `POST /api/bookmarks` - Create bookmark
- `PUT /api/bookmarks/:id` - Update bookmark
- `DELETE /api/bookmarks/:id` - Delete bookmark
- `POST /api/bookmarks/reorder` - Reorder bookmarks

### Categories
- `GET /api/categories` - Get all categories
- `GET /api/categories/:id` - Get single category
- `POST /api/categories` - Create category
- `PUT /api/categories/:id` - Update category
- `DELETE /api/categories/:id` - Delete category
- `POST /api/categories/reorder` - Reorder categories

### User Profile
- `GET /api/user/profile` - Get user profile (includes zip_code)
- `PUT /api/user/profile` - Update user profile (supports zip_code field)
- `POST /api/user/upload-background-image` - Upload background image (multipart/form-data, max 20MB)
- `DELETE /api/user/remove-background-image` - Remove background image

### Weather
- `GET /api/weather/weather?zip_code=12345` - Get current weather and forecast for specified zip code (cached for 10 minutes per zip code)
- `GET /api/weather/settings?zip_code=12345` - Get location name and coordinates for zip code (geocoded via Nominatim)

All endpoints except `/api/auth/*` require authentication via JWT token in the Authorization header:
```
Authorization: Bearer <token>
```

## Project Structure

```
dashy/
├── backend/
│   ├── src/
│   │   ├── config/       # Database configuration
│   │   ├── models/       # Data models (User, Category, Bookmark)
│   │   ├── routes/       # API routes
│   │   ├── middleware/   # Authentication middleware
│   │   ├── utils/        # Utility functions (favicon fetching)
│   │   └── server.js     # Express server
│   ├── migrations/       # Database migrations
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/   # React components
│   │   ├── services/     # API service layer
│   │   ├── App.jsx       # Main app component
│   │   └── index.jsx     # Entry point
│   └── package.json
├── ecosystem.config.js   # PM2 configuration
└── README.md
```

## Usage

1. Start the application (see Development section above)
2. Navigate to `http://localhost:5173` (development) or your production domain
3. Register a new account or login
4. Create categories to organize your bookmarks
5. Add bookmarks with URLs, titles, and descriptions
6. Choose icons from the Heroicons library or use automatic favicon fetching
7. Icons will automatically match their category colors
8. Use the search bar to find bookmarks quickly
9. Drag and drop bookmarks to reorder or move between categories
10. Customize your dashboard by uploading a background image in User Settings
11. Adjust background opacity to blend your image with the theme
12. Set your zip code in User Settings → Profile to customize weather location
13. Verify your location by checking the town/city name displayed below the zip code input

## UI/UX Features

### Icon System
- **Heroicons Library**: Full access to all Heroicons with categorized picker
- **Backward Compatibility**: Supports emojis and favicons
- **Dynamic Rendering**: Icons are rendered as React components for better performance
- **Category Color Matching**: Bookmark icons automatically match their category colors for visual consistency

### Bookmark Cards
- **Hover Effects**: 2% scale transform with theme-aware background color changes
- **Dark Mode**: `#2a3240` background on hover in dark mode
- **Light Mode**: `gray-200` background on hover in light mode
- **Smooth Transitions**: 0.2s ease transitions for all hover effects

### Mobile Optimization
- **Swipeable Drawer**: Category sidebar can be opened/closed with swipe gestures
- **Responsive Layout**: Truncated category column on smaller screens
- **Touch-Friendly**: Larger touch targets and optimized spacing

### Background Customization
- **Custom Images**: Upload images up to 20MB
- **Opacity Control**: Adjust opacity from 10% to 100%
- **Full Coverage**: Background spans full scrollable content area
- **Dynamic Overlay**: Overlay height automatically matches content height

### Weather Customization
- **User-Defined Location**: Each user can set their own zip code for personalized weather
- **Location Verification**: Real-time location name display when entering zip code in profile settings
- **Automatic Geocoding**: Zip codes are automatically converted to coordinates using Nominatim (OpenStreetMap)
- **Per-User Caching**: Weather data is cached per zip code for optimal performance
- **Location Display**: Town/city name appears below zip code input for verification

## Environment Variables

### Backend (.env)
- `PORT` - Server port (default: 3001)
- `JWT_SECRET` - Secret key for JWT tokens (change in production!)
- `DB_PATH` - Path to SQLite database file
- `NODE_ENV` - Environment (development/production)

### Frontend (.env)
- `VITE_API_URL` - Backend API URL (default: http://192.168.1.22:3001)
  - For local development, set to your backend IP/port
  - For production with Cloudflare tunnel, leave empty to use relative URLs
  - The app automatically detects hostname and uses relative URLs for production domains

## License

MIT

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.


