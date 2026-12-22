const express = require('express');
const { requireAuth } = require('./middleware/auth');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');
const authController = require('./controllers/authController');
const reportController = require('./controllers/reportController');

const app = express();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health Check Endpoint
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Authentication Routes
app.post('/api/auth/login', authController.login);

// Reporting Routes (Protected by Auth Middleware)
app.get('/api/reports/sales', requireAuth, reportController.exportSalesReport);

// 404 Handler for undefined routes
app.use(notFoundHandler);

// Centralized Error Handling Middleware
app.use(errorHandler);

module.exports = app;
