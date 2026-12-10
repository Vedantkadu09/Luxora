const express = require('express');
const multer = require('multer');
const { requireAuth } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const profileService = require('../modules/profiles/profileService');

const router = express.Router();

const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: profileService.MAX_AVATAR_BYTES,
  },
});

/**
 * GET /api/profile
 * Returns the authenticated user's profile record.
 */
router.get('/', requireAuth, (req, res) => {
  res.json({
    profile: req.profile,
    profileTableReady: req.profileTableReady,
  });
});

/**
 * POST /api/profile/onboarding
 * Completes initial profile setup and assigns Buyer or Seller role.
 */
router.post('/onboarding', requireAuth, async (req, res, next) => {
  try {
    const profile = await profileService.completeOnboarding({
      user: req.user,
      existingProfile: req.profile,
      payload: req.body || {},
    });

    res.status(200).json({
      message: 'Profile onboarding completed successfully.',
      profile,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/profile
 * Updates profile details for the signed-in user.
 */
router.put('/', requireAuth, async (req, res, next) => {
  try {
    const profile = await profileService.updateProfile({
      user: req.user,
      existingProfile: req.profile,
      payload: req.body || {},
    });

    res.json({
      message: 'Profile updated successfully.',
      profile,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/profile/avatar
 * Uploads a profile picture to Supabase Storage and updates avatar_url.
 */
router.post('/avatar', requireAuth, avatarUpload.single('avatar'), async (req, res, next) => {
  try {
    const profile = await profileService.uploadAvatar({
      user: req.user,
      file: req.file,
    });

    res.json({
      message: 'Profile picture updated successfully.',
      profile,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/profile/role-check/admin
 * Lightweight RBAC verification route confirming Admin-only protection.
 */
router.get('/role-check/admin', requireAuth, requireRole('admin'), (req, res) => {
  res.json({ authorized: true, role: req.profile.role });
});

module.exports = router;
