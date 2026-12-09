const express = require('express');
const { requireAuth } = require('../middleware/authMiddleware');

const router = express.Router();

/**
 * GET /api/auth/me
 * Returns the authenticated Supabase user and database profile (if created).
 */
router.get('/me', requireAuth, (req, res) => {
  res.json({
    user: {
      id: req.user.id,
      email: req.user.email,
      emailConfirmedAt: req.user.email_confirmed_at || null,
    },
    profile: req.profile,
    profileTableReady: req.profileTableReady,
  });
});

module.exports = router;
