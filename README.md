# Dashy - Modern Dashboard Application

A beautiful, modern dashboard application for organizing and accessing frequently visited URLs. Built with Node.js, React, and SQLite.

## Features

- **User Authentication**: Secure JWT-based authentication system
- **Bookmark Management**: Add, edit, delete, and organize bookmarks
- **Categories**: Organize bookmarks into custom categories with colors and icons
- **Search**: Real-time search across all bookmarks
- **Drag & Drop**: Reorder bookmarks and move them between categories
- **Favicon Fetching**: Automatic icon retrieval from URLs
- **Responsive Design**: Modern, mobile-friendly UI built with Tailwind CSS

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
cd frontend && npm start
```

The frontend will run on `http://localhost:3000`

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

1. Start the application (see Development section above)
2. Navigate to `http://localhost:3000`
3. Register a new account or login
4. Create categories to organize your bookmarks
5. Add bookmarks with URLs, titles, and descriptions
6. Use the search bar to find bookmarks quickly
7. Drag and drop bookmarks to reorder or move between categories

## Environment Variables

### Backend (.env)
- `PORT` - Server port (default: 3001)
- `JWT_SECRET` - Secret key for JWT tokens (change in production!)
- `DB_PATH` - Path to SQLite database file
- `NODE_ENV` - Environment (development/production)

### Frontend
- `VITE_API_URL` - Backend API URL (default: http://localhost:3001)

## License

MIT

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.


