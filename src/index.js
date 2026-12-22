const app = require('./app');
const env = require('./config/env');
const db = require('./config/db');

async function startServer() {
  try {
    // Attempt database initialization
    await db.initDb();

    const server = app.listen(env.PORT, () => {
      console.log(`Multi-Tenant Export API running on port ${env.PORT} in ${env.NODE_ENV} mode`);
    });

    // Graceful shutdown handlers
    const shutdown = async (signal) => {
      console.log(`Received ${signal}. Shutting down gracefully...`);
      server.close(async () => {
        await db.closePool();
        console.log('HTTP server and Database connection closed.');
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

startServer();
