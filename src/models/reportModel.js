const db = require('../config/db');

/**
 * Get sales records for an admin: strictly filtered by the authenticated user's tenant_id
 * @param {number} tenantId
 * @returns {Promise<Array>}
 */
async function getSalesRecordsForAdmin(tenantId) {
  const result = await db.query(
    'SELECT id, amount, sale_date, client_name FROM sales_records WHERE tenant_id = $1 ORDER BY id ASC',
    [tenantId]
  );
  return result.rows;
}

/**
 * Get sales records for an agent: strictly filtered by tenant_id AND agent_id (userId)
 * @param {number} tenantId
 * @param {number} agentId
 * @returns {Promise<Array>}
 */
async function getSalesRecordsForAgent(tenantId, agentId) {
  const result = await db.query(
    'SELECT id, amount, sale_date, client_name FROM sales_records WHERE tenant_id = $1 AND agent_id = $2 ORDER BY id ASC',
    [tenantId, agentId]
  );
  return result.rows;
}

module.exports = {
  getSalesRecordsForAdmin,
  getSalesRecordsForAgent
};
