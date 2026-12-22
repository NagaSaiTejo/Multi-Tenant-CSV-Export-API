-- Database Initialization and Seeding Script for Multi-Tenant CSV Export API

-- Drop existing tables if they exist
DROP TABLE IF EXISTS sales_records CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS tenants CASCADE;

-- 1. Tenants Table
CREATE TABLE tenants (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL
);

-- 2. Users Table
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER NOT NULL REFERENCES tenants(id),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL,
    CONSTRAINT fk_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id)
);

-- 3. Sales Records Table
CREATE TABLE sales_records (
    id SERIAL PRIMARY KEY,
    tenant_id INTEGER NOT NULL,
    agent_id INTEGER NOT NULL,
    amount DECIMAL(10, 2) NOT NULL,
    sale_date DATE NOT NULL,
    client_name VARCHAR(255) NOT NULL,
    CONSTRAINT fk_sales_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id),
    CONSTRAINT fk_sales_agent FOREIGN KEY (agent_id) REFERENCES users(id)
);

-- Indexes for performance and multi-tenant query optimization
CREATE INDEX idx_users_tenant_id ON users(tenant_id);
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_sales_records_tenant_id ON sales_records(tenant_id);
CREATE INDEX idx_sales_records_agent_id ON sales_records(agent_id);

-- Seed Data: Tenants
INSERT INTO tenants (id, name) VALUES
(1, 'Tenant A - Acme Corporation'),
(2, 'Tenant B - Globex Corporation');

SELECT setval('tenants_id_seq', (SELECT MAX(id) FROM tenants));

-- Seed Data: Users (Password is 'secret123' hashed with bcrypt)
INSERT INTO users (id, tenant_id, email, password_hash, role) VALUES
(1, 1, 'adminA@example.com', '$2a$10$b1/4tqydlKyaweN142/k/ul8kv9uiTtEV45cpEb7HnW41Z0uVrHgm', 'admin'),
(2, 1, 'agentA@example.com', '$2a$10$b1/4tqydlKyaweN142/k/ul8kv9uiTtEV45cpEb7HnW41Z0uVrHgm', 'agent'),
(3, 1, 'agentA2@example.com', '$2a$10$b1/4tqydlKyaweN142/k/ul8kv9uiTtEV45cpEb7HnW41Z0uVrHgm', 'agent'),
(4, 2, 'adminB@example.com', '$2a$10$b1/4tqydlKyaweN142/k/ul8kv9uiTtEV45cpEb7HnW41Z0uVrHgm', 'admin'),
(5, 2, 'agentB@example.com', '$2a$10$b1/4tqydlKyaweN142/k/ul8kv9uiTtEV45cpEb7HnW41Z0uVrHgm', 'agent');

SELECT setval('users_id_seq', (SELECT MAX(id) FROM users));

-- Seed Data: Sales Records
-- Tenant A records
INSERT INTO sales_records (id, tenant_id, agent_id, amount, sale_date, client_name) VALUES
(1, 1, 2, 1500.00, '2026-09-01', 'Tenant A Client 1 - Acme Enterprise'),
(2, 1, 2, 2350.50, '2026-09-08', 'Tenant A Client 2 - Beta Tech Solutions'),
(3, 1, 3, 890.00, '2026-09-15', 'Tenant A Client 3 - Gamma Partners'),
(4, 1, 3, 3400.75, '2026-09-22', 'Tenant A Client 4 - Delta Systems'),
-- Tenant B records
(5, 2, 5, 4100.00, '2026-09-05', 'Tenant B Client 1 - Globex Retail'),
(6, 2, 5, 1250.25, '2026-09-12', 'Tenant B Client 2 - Zeta Logistics'),
(7, 2, 5, 5600.00, '2026-09-19', 'Tenant B Client 3 - Theta Global');

SELECT setval('sales_records_id_seq', (SELECT MAX(id) FROM sales_records));
