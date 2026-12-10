const express = require('express');
const { requireAuth } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const propertyService = require('../modules/properties/propertyService');

const router = express.Router();

/**
 * GET /api/buyer/dashboard
 * Buyer-only workspace summary (recommended, saved, recently viewed, enquiries).
 */
router.get('/dashboard', requireAuth, requireRole('buyer'), async (req, res, next) => {
  try {
    const data = await propertyService.getBuyerDashboardData(req.profile);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
