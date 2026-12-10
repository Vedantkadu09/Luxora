const express = require('express');
const { requireAuth, extractBearerToken } = require('../middleware/authMiddleware');
const authService = require('../modules/auth/authService');
const propertyService = require('../modules/properties/propertyService');
const favouriteService = require('../modules/favourites/favouriteService');
const adminService = require('../modules/admin/adminService');

const router = express.Router();

/**
 * GET /api/properties
 * Public/authenticated active property search with multi-criteria filters.
 */
router.get('/', async (req, res, next) => {
  try {
    const result = await propertyService.listActiveProperties(req.query);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/properties/compare?ids=id1,id2,...
 * Compares 1-4 active properties side by side with computed price/sq.ft insights.
 */
router.get('/compare', async (req, res, next) => {
  try {
    const result = await favouriteService.getPropertiesForComparison(req.query.ids);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/properties/:id
 * Returns property details; optionally includes viewer context if Bearer token sent.
 */
router.get('/:id', async (req, res, next) => {
  try {
    let viewerProfile = null;
    const token = extractBearerToken(req);
    if (token) {
      try {
        const user = await authService.verifyAccessToken(token);
        const { profile } = await authService.getUserProfile(user.id);
        viewerProfile = profile;
      } catch (_ignore) {
        viewerProfile = null;
      }
    }

    const property = await propertyService.getPropertyById(req.params.id, viewerProfile);
    const similarProperties = await propertyService.getSimilarProperties(property, 3);
    res.json({ property, similarProperties });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/properties/:id/view
 * Tracks recently viewed property for an authenticated user.
 */
router.post('/:id/view', requireAuth, async (req, res, next) => {
  try {
    await propertyService.recordRecentlyViewed(req.user.id, req.params.id);
    res.status(200).json({ recorded: true });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/properties/:id/report
 * Allows authenticated users to report a listing for Admin moderation.
 */
router.post('/:id/report', requireAuth, async (req, res, next) => {
  try {
    const report = await adminService.submitPropertyReport({
      propertyId: req.params.id,
      reporterId: req.user.id,
      reason: req.body?.reason,
    });
    res.status(201).json({
      message: 'Listing reported to LUXORA moderation team.',
      report,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
