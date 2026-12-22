const reportModel = require('../models/reportModel');
const { formatSalesCsv } = require('../utils/csvFormatter');

/**
 * Controller: Export sales report as CSV with strict tenant isolation and RBAC
 * GET /api/reports/sales
 */
async function exportSalesReport(req, res, next) {
  try {
    // Context is injected by requireAuth middleware exclusively from verified JWT
    // Any query or body parameter like ?tenant_id=... is strictly ignored to prevent IDOR
    const { tenantId, userId, role } = req.user;

    let records = [];

    if (role === 'admin') {
      // Admin gets all records for their tenant
      records = await reportModel.getSalesRecordsForAdmin(tenantId);
    } else if (role === 'agent') {
      // Agent gets only their own records within their tenant
      records = await reportModel.getSalesRecordsForAgent(tenantId, userId);
    } else {
      // Unrecognized role within tenant
      return res.status(403).json({ error: 'Forbidden: Insufficient permissions' });
    }

    // Format records into CSV string
    const csvData = formatSalesCsv(records);

    // Set standard CSV download headers
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="sales_report.csv"');

    return res.status(200).send(csvData);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  exportSalesReport
};
