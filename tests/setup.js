const db = require('../src/config/db');

/**
 * Setup hook for tests: ensures database is connected or initialized
 */
beforeAll(async () => {
  await db.initDb();
});

/**
 * Teardown hook for tests: cleanly closes connection pool
 */
afterAll(async () => {
  await db.closePool();
});
