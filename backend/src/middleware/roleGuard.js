/**
 * Factory: Create a middleware that requires a specific role
 * Usage: requireRole('teacher') or requireRole('student')
 */
const requireRole = (role) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  if (req.user.role !== role) {
    return res.status(403).json({
      error: `Access denied. This endpoint requires the '${role}' role.`,
    });
  }
  next();
};

module.exports = { requireRole };
