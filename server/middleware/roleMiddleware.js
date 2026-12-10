/**
 * Role-Based Access Control (RBAC) & Profile Completion Middleware
 * Roles are ALWAYS read from the database-backed req.profile (never client input).
 */

function requireCompletedProfile(req, res, next) {
  if (!req.user) {
    return res.status(401).json({
      error: 'UnauthorizedError',
      message: 'Authentication required.',
    });
  }

  if (!req.profile || !req.profile.profile_completed) {
    return res.status(403).json({
      error: 'ProfileIncompleteError',
      message: 'Please complete your profile and select your role before continuing.',
    });
  }

  return next();
}

/**
 * Factory middleware enforcing that req.profile.role is one of allowedRoles.
 * @param  {...string} allowedRoles e.g. 'buyer', 'seller', 'admin'
 */
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: 'UnauthorizedError',
        message: 'Authentication required.',
      });
    }

    if (!req.profile || !req.profile.profile_completed) {
      return res.status(403).json({
        error: 'ProfileIncompleteError',
        message: 'Please complete your profile onboarding first.',
      });
    }

    if (!allowedRoles.includes(req.profile.role)) {
      return res.status(403).json({
        error: 'ForbiddenError',
        message: `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
      });
    }

    return next();
  };
}

module.exports = {
  requireCompletedProfile,
  requireRole,
};
