const express = require('express');
const { requireAuth } = require('../middleware/authMiddleware');

const router = express.Router();

/**
 * GET /api/auth/me
 * Returns the authenticated Supabase user and database profile (if created).
 */
router.get('/me', requireAuth, (req, res) => {
  const meta = req.user.user_metadata || {};
  res.json({
    user: {
      id: req.user.id,
      email: req.user.email,
      emailConfirmedAt: req.user.email_confirmed_at || null,
      fullName: meta.full_name || meta.name || '',
      avatarUrl: meta.avatar_url || meta.picture || '',
    },
    profile: req.profile,
    profileTableReady: req.profileTableReady,
  });
});

module.exports = router;
