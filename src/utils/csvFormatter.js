/**
 * Utility to format sales records into RFC-4180 compliant CSV format
 */

/**
 * Escapes a single CSV value according to RFC-4180 rules
 * @param {any} val
 * @returns {string}
 */
function escapeCsvValue(val) {
  if (val === null || val === undefined) {
    return '';
  }

  // Format Date to YYYY-MM-DD
  if (val instanceof Date) {
    return val.toISOString().split('T')[0];
  }

  // Format Numeric / Decimal amounts to 2 decimal places if number
  if (typeof val === 'number') {
    return val.toFixed(2);
  }

  const str = String(val);

  // If string contains comma, quote, or newline, escape quotes and wrap in quotes
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }

  return str;
}

/**
 * Formats an array of sales record objects into CSV string
 * Header: id,amount,sale_date,client_name
 * @param {Array<Object>} records
 * @returns {string}
 */
function formatSalesCsv(records) {
  const headers = ['id', 'amount', 'sale_date', 'client_name'];
  const lines = [headers.join(',')];

  for (const record of records) {
    // Format amount cleanly: if string with decimal or number
    let formattedAmount = record.amount;
    if (typeof formattedAmount === 'number') {
      formattedAmount = formattedAmount.toFixed(2);
    } else if (typeof formattedAmount === 'string' && !isNaN(parseFloat(formattedAmount))) {
      formattedAmount = parseFloat(formattedAmount).toFixed(2);
    }

    // Format sale_date cleanly to YYYY-MM-DD
    let formattedDate = record.sale_date;
    if (formattedDate instanceof Date) {
      formattedDate = formattedDate.toISOString().split('T')[0];
    } else if (typeof formattedDate === 'string' && formattedDate.includes('T')) {
      formattedDate = formattedDate.split('T')[0];
    }

    const row = [
      escapeCsvValue(record.id),
      escapeCsvValue(formattedAmount),
      escapeCsvValue(formattedDate),
      escapeCsvValue(record.client_name)
    ];

    lines.push(row.join(','));
  }

  return lines.join('\n');
}

module.exports = {
  escapeCsvValue,
  formatSalesCsv
};
