const jwt = require('jsonwebtoken');
const env = require('../config/env');

/**
 * Middleware: requireAuth
 * Validates JWT from Authorization Bearer header and injects tenant/user context into req.user
 */
function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({ error: 'Missing token' });
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer' || !parts[1]) {
    return res.status(401).json({ error: 'Invalid token' });
  }

  const token = parts[1];

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET);

    // Validate essential context claims
    if (!decoded || decoded.userId === undefined || decoded.tenantId === undefined || !decoded.role) {
      return res.status(401).json({ error: 'Invalid token' });
    }

    // Inject context for downstream controllers
    req.user = {
      userId: decoded.userId,
      tenantId: decoded.tenantId,
      role: decoded.role
    };

    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

module.exports = {
  requireAuth
};
