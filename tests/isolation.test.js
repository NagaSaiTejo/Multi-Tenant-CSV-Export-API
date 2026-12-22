const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const db = require('../src/config/db');
const submission = require('../submission.json');
require('./setup');

/**
 * Utility function to parse CSV response into an array of objects
 * @param {string} csvText
 * @returns {Array<Object>}
 */
function parseCsv(csvText) {
  if (!csvText || !csvText.trim()) return [];
  const lines = csvText.trim().split(/\r?\n/);
  if (lines.length < 2) return [];
  
  const headers = lines[0].split(',').map(h => h.trim());
  return lines.slice(1).map(line => {
    const values = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        values.push(current);
        current = '';
      } else {
        current += char;
      }
    }
    values.push(current);

    const record = {};
    headers.forEach((h, idx) => {
      record[h] = values[idx];
    });
    return record;
  });
}

/**
 * Helper to log in a user and return the signed JWT token
 */
async function loginUser(email, password) {
  const res = await request(app)
    .post('/api/auth/login')
    .send({ email, password });
  return res.body.token;
}

describe('Multi-Tenant CSV Export API Test Suite', () => {
  const { tenantA_Admin, tenantA_Agent, tenantB_Admin } = submission.testAccounts;

  describe('Req 2: Authentication Endpoint (POST /api/auth/login)', () => {
    test('Authenticates valid admin credentials and returns JWT with tenant and role context', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: tenantA_Admin.email, password: tenantA_Admin.password });

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('token');
      expect(typeof res.body.token).toBe('string');

      const decoded = jwt.decode(res.body.token);
      expect(decoded).toHaveProperty('userId');
      expect(decoded).toHaveProperty('tenantId');
      expect(decoded).toHaveProperty('role', 'admin');
    });

    test('Authenticates valid agent credentials and returns JWT with tenant and role context', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: tenantA_Agent.email, password: tenantA_Agent.password });

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('token');

      const decoded = jwt.decode(res.body.token);
      expect(decoded).toHaveProperty('userId');
      expect(decoded).toHaveProperty('tenantId');
      expect(decoded).toHaveProperty('role', 'agent');
    });

    test('Rejects invalid password with 401 Unauthorized', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: tenantA_Admin.email, password: 'wrongpassword' });

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error', 'Invalid credentials');
    });

    test('Rejects non-existent email with 401 Unauthorized without leaking user existence', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'nonexistent@example.com', password: 'secret123' });

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error', 'Invalid credentials');
    });

    test('Rejects empty or missing credentials with 401 Unauthorized', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({});

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
    });
  });

  describe('Req 3: Export Endpoint - Admin (GET /api/reports/sales)', () => {
    test('Admin exports all sales records belonging to their tenant', async () => {
      const token = await loginUser(tenantA_Admin.email, tenantA_Admin.password);

      const res = await request(app)
        .get('/api/reports/sales')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toMatch(/text\/csv/);

      // Verify header row matches exactly
      const firstLine = res.text.trim().split(/\r?\n/)[0];
      expect(firstLine).toBe('id,amount,sale_date,client_name');

      const records = parseCsv(res.text);
      expect(records.length).toBeGreaterThanOrEqual(4);

      // Verify all records belong to Tenant A clients
      records.forEach(r => {
        expect(r.client_name).toMatch(/Tenant A/);
      });

      // Verify records from multiple different agents in Tenant A are included
      const clientNames = records.map(r => r.client_name);
      expect(clientNames).toContain('Tenant A Client 1 - Acme Enterprise');
      expect(clientNames).toContain('Tenant A Client 3 - Gamma Partners');
    });
  });

  describe('Req 4: Export Endpoint - Agent RBAC (GET /api/reports/sales)', () => {
    test('Agent only exports records assigned to themselves within their tenant', async () => {
      const token = await loginUser(tenantA_Agent.email, tenantA_Agent.password);

      const res = await request(app)
        .get('/api/reports/sales')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toMatch(/text\/csv/);

      const records = parseCsv(res.text);
      expect(records.length).toBeGreaterThanOrEqual(2);

      // Verify records only include agentA's assigned sales
      const clientNames = records.map(r => r.client_name);
      expect(clientNames).toContain('Tenant A Client 1 - Acme Enterprise');
      expect(clientNames).toContain('Tenant A Client 2 - Beta Tech Solutions');

      // Verify agentA CANNOT see agentA2's records (RBAC boundary within same tenant)
      expect(clientNames).not.toContain('Tenant A Client 3 - Gamma Partners');
      expect(clientNames).not.toContain('Tenant A Client 4 - Delta Systems');

      // Verify agentA CANNOT see Tenant B records
      const hasTenantB = records.some(r => r.client_name.includes('Tenant B'));
      expect(hasTenantB).toBe(false);
    });
  });

  describe('Req 5 & Req 6: Strict Tenant Isolation Functional Tests', () => {
    test('Tenant Isolation: Admin A cannot export Tenant B records', async () => {
      // 1. Arrange: Log in as Tenant A Admin to get token
      const tokenA = await loginUser(tenantA_Admin.email, tenantA_Admin.password);

      // 2. Act: Request the export
      const response = await request(app)
        .get('/api/reports/sales')
        .set('Authorization', `Bearer ${tokenA}`);

      // 3. Assert: Parse CSV and ensure NO records belong to Tenant B
      expect(response.status).toBe(200);
      const records = parseCsv(response.text);

      // Verify records only contain data known to belong to Tenant A
      const containsTenantBData = records.some(r => r.client_name && r.client_name.includes('Tenant B'));
      expect(containsTenantBData).toBe(false);

      // Also verify by checking known Tenant B clients
      const containsGlobex = records.some(r => r.client_name && r.client_name.includes('Globex'));
      expect(containsGlobex).toBe(false);
    });

    test('Tenant Isolation: Admin B cannot export Tenant A records', async () => {
      // Arrange: Log in as Tenant B Admin to get token
      const tokenB = await loginUser(tenantB_Admin.email, tenantB_Admin.password);

      // Act: Request the export
      const response = await request(app)
        .get('/api/reports/sales')
        .set('Authorization', `Bearer ${tokenB}`);

      // Assert: Verify only Tenant B records returned
      expect(response.status).toBe(200);
      const records = parseCsv(response.text);
      expect(records.length).toBeGreaterThan(0);

      const containsTenantAData = records.some(r => r.client_name && r.client_name.includes('Tenant A'));
      expect(containsTenantAData).toBe(false);

      const containsAcme = records.some(r => r.client_name && r.client_name.includes('Acme'));
      expect(containsAcme).toBe(false);
    });

    test('Anti-IDOR: Endpoint ignores query parameter tenant_id tampering', async () => {
      // Arrange: Log in as Tenant A Admin
      const tokenA = await loginUser(tenantA_Admin.email, tenantA_Admin.password);

      // Act: Attempt to tamper tenant_id via query parameter requesting Tenant B data
      const response = await request(app)
        .get('/api/reports/sales?tenant_id=2&tenantId=2')
        .set('Authorization', `Bearer ${tokenA}`);

      // Assert: Must return 200 with Tenant A data only, strictly 0 Tenant B records
      expect(response.status).toBe(200);
      const records = parseCsv(response.text);
      expect(records.length).toBeGreaterThan(0);

      const containsTenantBData = records.some(r => r.client_name && r.client_name.includes('Tenant B'));
      expect(containsTenantBData).toBe(false);

      records.forEach(r => {
        expect(r.client_name).toMatch(/Tenant A/);
      });
    });

    test('Authorization: Missing token returns 401 Unauthorized', async () => {
      const response = await request(app).get('/api/reports/sales');
      expect(response.status).toBe(401);
      expect(response.body).toHaveProperty('error', 'Missing token');
    });

    test('Authorization: Malformed or invalid JWT returns 401 Unauthorized', async () => {
      const response = await request(app)
        .get('/api/reports/sales')
        .set('Authorization', 'Bearer invalid.jwt.token.here');

      expect(response.status).toBe(401);
      expect(response.body).toHaveProperty('error', 'Invalid token');
    });

    test('Authorization: Non-Bearer authorization format returns 401 Unauthorized', async () => {
      const response = await request(app)
        .get('/api/reports/sales')
        .set('Authorization', 'Basic dXNlcjpwYXNz');

      expect(response.status).toBe(401);
      expect(response.body).toHaveProperty('error', 'Invalid token');
    });
  });

  describe('Req 9: CSV Content-Disposition Header', () => {
    test('Export response specifies attachment header with .csv extension', async () => {
      const token = await loginUser(tenantA_Admin.email, tenantA_Admin.password);

      const response = await request(app)
        .get('/api/reports/sales')
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.headers['content-disposition']).toBeDefined();
      expect(response.headers['content-disposition']).toMatch(/attachment/);
      expect(response.headers['content-disposition']).toMatch(/filename=".*\.csv"/);
      expect(response.headers['content-disposition']).toContain('sales_report.csv');
    });
  });

  describe('Req 10: Error Handling & Stack Trace Sanitization', () => {
    test('404 for undefined routes returns clean JSON without leaking stack trace', async () => {
      const response = await request(app).get('/api/non-existent-endpoint');
      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error', 'Route not found');
      expect(response.body.stack).toBeUndefined();
    });

    test('Malformed JSON in request body returns 400 without crashing', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .set('Content-Type', 'application/json')
        .send('{ invalid-json');

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
      expect(response.body.stack).toBeUndefined();
    });
  });
});
