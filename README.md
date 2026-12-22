# Multi-Tenant CSV Export API with Functional Isolation Tests

A secure, enterprise-grade multi-tenant backend API for exporting weekly sales reports as CSV files, complete with Role-Based Access Control (RBAC), cryptographically signed JWT tenant context injection, and automated functional tests proving tenant isolation.

---

## Architecture Overview

This application implements a **Shared Database, Shared Schema** multi-tenancy model. Every tenant's data resides in the same database tables, but every row is tagged with a `tenant_id`. Cross-tenant data leakage is strictly prevented at both the network and query layers.

```
Client Layer
  ├── Admin (Tenant A) ───► GET /api/reports/sales + JWT
  ├── Agent (Tenant A) ───► GET /api/reports/sales + JWT
  └── Admin (Tenant B) ───► GET /api/reports/sales + JWT
           │
           ▼
API Gateway and Application
  ├── API Router
  ├── Auth Middleware (Validates JWT)
  ├── Context Injector (Extracts tenantId, userId, role into req.user)
  └── Export Controller
           │
           ▼
Database Layer
  ├── Relational Database (PostgreSQL)
  │     ├── SELECT ... WHERE tenant_id = $1 (Admin)
  │     └── SELECT ... WHERE tenant_id = $1 AND agent_id = $2 (Agent)
  └── CSV Streaming Formatter ──► Content-Type: text/csv
```

### Security & Anti-IDOR Guarantees
1. **Zero Client Trust:** Query parameters (such as `?tenant_id=...`) and request bodies are strictly ignored when determining tenant boundaries. The tenant ID is extracted exclusively from the cryptographically verified JWT (`req.user.tenantId`).
2. **Strict Query Scoping:** Every database query against multi-tenant tables rigorously enforces `WHERE tenant_id = $1`.
3. **Role-Based Access Control (RBAC):**
   - **`admin`:** Can export all sales records belonging to their tenant.
   - **`agent`:** Can only export sales records assigned to them personally within their tenant (`WHERE tenant_id = $1 AND agent_id = $2`).

---

## Database Schema

The database schema enforces logical multi-tenancy with foreign keys linking users and sales records back to tenants.

### 1. `tenants`
| Column | Type | Constraints |
| :--- | :--- | :--- |
| `id` | `INTEGER` | `PRIMARY KEY, SERIAL` |
| `name` | `VARCHAR(255)` | `NOT NULL` |

### 2. `users`
| Column | Type | Constraints |
| :--- | :--- | :--- |
| `id` | `INTEGER` | `PRIMARY KEY, SERIAL` |
| `tenant_id` | `INTEGER` | `NOT NULL, REFERENCES tenants(id) (fk_tenant)` |
| `email` | `VARCHAR(255)` | `UNIQUE, NOT NULL` |
| `password_hash` | `VARCHAR(255)` | `NOT NULL (Bcrypt hashed)` |
| `role` | `VARCHAR(50)` | `NOT NULL ('admin' or 'agent')` |

### 3. `sales_records`
| Column | Type | Constraints |
| :--- | :--- | :--- |
| `id` | `INTEGER` | `PRIMARY KEY, SERIAL` |
| `tenant_id` | `INTEGER` | `NOT NULL, REFERENCES tenants(id) (fk_sales_tenant)` |
| `agent_id` | `INTEGER` | `NOT NULL, REFERENCES users(id) (fk_sales_agent)` |
| `amount` | `DECIMAL(10,2)` | `NOT NULL` |
| `sale_date` | `DATE` | `NOT NULL` |
| `client_name` | `VARCHAR(255)` | `NOT NULL` |

---

## API Endpoints

### 1. Health Check
- **`GET /health`**
- **Response (200 OK):**
  ```json
  { "status": "ok", "timestamp": "2026-10-24T00:00:00.000Z" }
  ```

### 2. User Authentication
- **`POST /api/auth/login`**
- **Request Body:**
  ```json
  {
    "email": "adminA@example.com",
    "password": "secret123"
  }
  ```
- **Response (200 OK):**
  ```json
  {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
  ```
- **Decoded JWT Payload:**
  ```json
  {
    "userId": 1,
    "tenantId": 1,
    "role": "admin"
  }
  ```

### 3. Multi-Tenant Sales Report Export
- **`GET /api/reports/sales`**
- **Headers:** `Authorization: Bearer <JWT>`
- **Response Headers:**
  - `Content-Type: text/csv`
  - `Content-Disposition: attachment; filename="sales_report.csv"`
- **Response Body (CSV):**
  ```csv
  id,amount,sale_date,client_name
  1,1500.00,2026-09-01,Tenant A Client 1 - Acme Enterprise
  2,2350.50,2026-09-08,Tenant A Client 2 - Beta Tech Solutions
  3,890.00,2026-09-15,Tenant A Client 3 - Gamma Partners
  4,3400.75,2026-09-22,Tenant A Client 4 - Delta Systems
  ```

---

## Quickstart & Evaluation

### Option 1: Docker Compose (One-command setup)
Spin up the database and application containerized:
```bash
docker-compose up -d
```
All services define healthchecks and will be healthy within seconds:
- `db`: PostgreSQL 15 auto-seeded with test tenants, users, and sales data from `init.sql`.
- `app`: Node.js Express server running on port `3000`.

### Option 2: Running Functional Isolation Tests
To run the automated functional test suite that explicitly asserts tenant isolation:

```bash
# Using executable script
./run-tests.sh

# Or using package manager command
npm run test:isolation

# Or run full test suite
npm test
```

The test suite covers:
- **Tenant Isolation:** Proves Admin A cannot export Tenant B records.
- **Tenant Isolation:** Proves Admin B cannot export Tenant A records.
- **Anti-IDOR Query Tampering:** Proves query string parameters like `?tenant_id=2` are strictly ignored.
- **RBAC Enforcement:** Proves Agents only export their own records, and Admins export all tenant records.
- **Header Verification:** Proves `Content-Type: text/csv` and `Content-Disposition: attachment; filename="sales_report.csv"`.
- **Security & Sanitization:** Proves malformed tokens and bad credentials return 401 with no stack traces leaked.

---

## Evaluator Test Accounts (`submission.json`)

The test accounts configured in `submission.json` are seeded automatically into the database:

| Role / Identifier | Email | Password | Tenant |
| :--- | :--- | :--- | :--- |
| **`tenantA_Admin`** | `adminA@example.com` | `secret123` | Tenant A (id: 1) |
| **`tenantA_Agent`** | `agentA@example.com` | `secret123` | Tenant A (id: 1) |
| **`tenantB_Admin`** | `adminB@example.com` | `secret123` | Tenant B (id: 2) |

---

## Environment Variables (`.env.example`)

| Variable | Description | Default |
| :--- | :--- | :--- |
| `PORT` | API server port | `3000` |
| `NODE_ENV` | Application environment | `production` |
| `DB_HOST` | PostgreSQL host | `localhost` (or `db` in Docker) |
| `DB_PORT` | PostgreSQL port | `5432` |
| `DB_USER` | PostgreSQL user | `postgres` |
| `DB_PASSWORD` | PostgreSQL password | `postgres` |
| `DB_NAME` | PostgreSQL database name | `multi_tenant_db` |
| `JWT_SECRET` | Secret key used to sign JWTs | Secure random string |
| `JWT_EXPIRES_IN` | Token expiration time | `1h` |
