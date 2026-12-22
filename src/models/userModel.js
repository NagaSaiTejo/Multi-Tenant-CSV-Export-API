const db = require('../config/db');

/**
 * Find user by email address
 * @param {string} email
 * @returns {Promise<Object|null>}
 */
async function findUserByEmail(email) {
  const result = await db.query(
    'SELECT id, tenant_id, email, password_hash, role FROM users WHERE email = $1',
    [email]
  );
  return result.rows[0] || null;
}

/**
 * Find user by user ID
 * @param {number} id
 * @returns {Promise<Object|null>}
 */
async function findUserById(id) {
  const result = await db.query(
    'SELECT id, tenant_id, email, role FROM users WHERE id = $1',
    [id]
  );
  return result.rows[0] || null;
}

module.exports = {
  findUserByEmail,
  findUserById
};
