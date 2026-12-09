const authService = require('../modules/auth/authService');

function extractBearerToken(req) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return null;
  }
  return authHeader.slice(7).trim() || null;
}

/**
 * Express middleware enforcing a valid Supabase session token.
 * Attaches req.user, req.accessToken, req.profile, and req.profileTableReady.
 */
async function requireAuth(req, res, next) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return res.status(401).json({
        error: 'UnauthorizedError',
        message: 'Missing Authorization Bearer token.',
      });
    }

    const user = await authService.verifyAccessToken(token);
    const { profile, profileTableReady } = await authService.getUserProfile(user.id);

    if (profile && profile.is_active === false) {
      return res.status(403).json({
        error: 'AccountDisabledError',
        message: 'Your LUXORA account has been deactivated. Contact support.',
      });
    }

    req.accessToken = token;
    req.user = user;
    req.profile = profile;
    req.profileTableReady = profileTableReady;
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  extractBearerToken,
  requireAuth,
};
