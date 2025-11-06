# Dashy - Modern Dashboard Application

A beautiful, modern dashboard application for organizing and accessing frequently visited URLs. Built with Node.js, React, and SQLite.

## Features

- **User Authentication**: Secure JWT-based authentication system
- **Bookmark Management**: Add, edit, delete, and organize bookmarks
- **Categories**: Organize bookmarks into custom categories with colors and icons
- **Search**: Real-time search across all bookmarks
- **Drag & Drop**: Reorder bookmarks and move them between categories
- **Favicon Fetching**: Automatic icon retrieval from URLs (supports data URIs and HTML parsing)
- **Custom Background Images**: Upload and customize background images for the bookmarks pane with opacity control
- **Dynamic Overlay System**: Background opacity overlay automatically spans full scrollable content height
- **Weather Widget**: Display current weather conditions
- **Responsive Design**: Modern, mobile-friendly UI built with Tailwind CSS with swipeable category drawer
- **Direct Backend Connection**: Frontend connects directly to backend (no proxy overhead for faster performance)

## Tech Stack

- **Backend**: Node.js with Express.js
- **Frontend**: React with Vite
- **Database**: SQLite with better-sqlite3
- **Authentication**: JWT (jsonwebtoken)
- **Process Manager**: PM2
- **Styling**: Tailwind CSS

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
cd frontend && npm run dev
```

The frontend will run on `http://localhost:5173` (Vite default port)

**Note**: The frontend connects directly to the backend via `VITE_API_URL` environment variable. No proxy is used, which provides better performance. Make sure your backend is running and accessible at the URL specified in `frontend/.env`.

## Production Deployment with PM2

1. Build the frontend:
```bash
cd frontend
npm run build
```

2. Start the backend with PM2:
```bash
pm2 start ecosystem.config.js
```

3. View PM2 status:
```bash
pm2 status
```

4. View logs:
```bash
pm2 logs dashy-backend
```

5. Stop the application:
```bash
pm2 stop dashy-backend
```

6. Restart the application:
```bash
pm2 restart dashy-backend
```

7. Save PM2 configuration:
```bash
pm2 save
pm2 startup
```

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

1. Start the backend server (see Development section above)
2. Start the frontend development server
3. Navigate to `http://localhost:5173` (or the URL shown in the terminal)
4. Register a new account or login
5. Create categories to organize your bookmarks
6. Add bookmarks with URLs, titles, and descriptions
7. Use the search bar to find bookmarks quickly
8. Drag and drop bookmarks to reorder or move between categories
9. Customize your background image and opacity in user settings

## Performance Optimizations

- **Direct Backend Connection**: Frontend connects directly to backend via HTTP, eliminating Vite proxy overhead
- **Client-Side Filtering**: Category switching and search use client-side filtering for instant results
- **Progressive Loading**: Dashboard loads data progressively without blocking UI rendering
- **Optimized Password Hashing**: Reduced bcrypt rounds for faster login while maintaining security
- **Connection Reuse**: HTTP keep-alive connections for better performance

## UI/UX Features

### Custom Background Images
- Upload custom background images for the bookmarks pane
- Adjustable opacity control (10-100%)
- Background images persist across page refreshes
- Dynamic overlay system ensures opacity layer spans full scrollable content height
- Overlay automatically adjusts height to match content using React hooks and MutationObserver
- Works seamlessly on all screen sizes (mobile and desktop)

### Mobile Optimization
- Responsive layout with mobile-first design
- Category sidebar hidden on mobile, accessible via swipeable drawer
- Touch-friendly swipe gestures to open/close category drawer
- Hamburger menu button for easy category access
- Optimized grid layout (1 column mobile, 2+ columns on larger screens)
- Weather widget repositioned for mobile screens

## Environment Variables

### Backend (.env)
- `PORT` - Server port (default: 3001)
- `JWT_SECRET` - Secret key for JWT tokens (change in production!)
- `DB_PATH` - Path to SQLite database file
- `NODE_ENV` - Environment (development/production)

### Frontend (.env)
- `VITE_API_URL` - Backend API URL (required for direct connection, e.g., `http://192.168.1.22:3001` or `http://localhost:3001`)

**Important**: The frontend uses direct HTTP connection to the backend (no Vite proxy). This eliminates proxy overhead and significantly improves performance. The `VITE_API_URL` must be set correctly in `frontend/.env` for the application to work. If not set, the frontend will use a hardcoded fallback URL.

## License

MIT

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.


