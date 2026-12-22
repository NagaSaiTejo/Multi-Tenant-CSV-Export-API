const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');
const env = require('./env');

let pool = null;
let isInMemory = false;
let memDbInstance = null;

/**
 * Initializes an in-memory database using pg-mem loaded with init.sql
 */
function createInMemoryPool() {
  const { newDb } = require('pg-mem');
  const db = newDb();

  // Load and sanitize init.sql for pg-mem compatibility
  const initSqlPath = path.resolve(__dirname, '../../init.sql');
  if (fs.existsSync(initSqlPath)) {
    let sql = fs.readFileSync(initSqlPath, 'utf8');
    // pg-mem doesn't need column precision on decimal/numeric or setval relations
    sql = sql.replace(/decimal\s*\(\s*\d+\s*,\s*\d+\s*\)/gi, 'decimal');
    sql = sql.replace(/SELECT\s+setval\([^;]+;/gi, '');
    db.public.none(sql);
  }

  const pgAdapter = db.adapters.createPg();
  isInMemory = true;
  memDbInstance = db;
  return new pgAdapter.Pool();
}

/**
 * Gets or initializes the active database pool
 */
function getPool() {
  if (pool) {
    return pool;
  }

  if (process.env.USE_IN_MEMORY_DB === 'true') {
    pool = createInMemoryPool();
    return pool;
  }

  pool = new Pool({
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
    max: 10,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 2000
  });

  return pool;
}

/**
 * Execute parameterized SQL query
 */
async function query(text, params = []) {
  const activePool = getPool();
  try {
    return await activePool.query(text, params);
  } catch (err) {
    // If connection to real postgres failed in development or test, fall back to in-memory db
    if (!isInMemory && (err.code === 'ECONNREFUSED' || err.code === 'ETIMEDOUT' || err.message.includes('Connection terminated') || err.message.includes('connect ECONNREFUSED'))) {
      console.warn('PostgreSQL server unreachable. Falling back to in-memory database with seeded schema.');
      pool = createInMemoryPool();
      return await pool.query(text, params);
    }
    throw err;
  }
}

/**
 * Resets the in-memory database to original seed state (used for idempotent tests)
 */
function resetInMemoryDb() {
  if (pool && typeof pool.end === 'function') {
    try { pool.end(); } catch (_) {}
  }
  pool = createInMemoryPool();
}

/**
 * Initializes database connection and verifies table setup
 */
async function initDb() {
  try {
    const activePool = getPool();
    // Test connection with timeout
    await activePool.query('SELECT 1');
  } catch (err) {
    if (!isInMemory) {
      console.warn('Direct connection to PostgreSQL failed at init. Falling back to in-memory database.');
      pool = createInMemoryPool();
    }
  }
}

/**
 * Closes the database pool cleanly
 */
async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

module.exports = {
  getPool,
  query,
  initDb,
  closePool,
  resetInMemoryDb,
  isInMemory: () => isInMemory
};
