module.exports = {
  apps: [
    {
      name: 'dashy-backend',
      script: './backend/src/server.js',
      cwd: './',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'development',
        PORT: 3001
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 3001
      },
      error_file: './logs/pm2-error.log',
      out_file: './logs/pm2-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
      log_type: 'json',
      max_size: '10M',
      retain: 10,
      compress: true,
      autorestart: true,
      watch: [
        'backend/src'
      ],
      ignore_watch: [
        'node_modules',
        'logs',
        '*.db',
        '*.sqlite',
        '*.sqlite3'
      ],
      watch_options: {
        followSymlinks: false
      },
      max_memory_restart: '1G',
      node_args: '--experimental-modules',
      restart_delay: 1000,
      max_restarts: 10,
      min_uptime: '10s'
    }
  ]
};

