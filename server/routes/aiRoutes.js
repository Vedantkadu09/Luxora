const express = require('express');
const { requireAuth } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const aiService = require('../modules/ai/aiService');

const router = express.Router();

router.get('/status', (_req, res) => {
  res.json(aiService.getSetupStatus());
});

router.post('/search', async (req, res, next) => {
  try {
    const result = await aiService.smartSearch(req.body?.query);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/recommendations', requireAuth, requireRole('buyer'), async (req, res, next) => {
  try {
    const result = await aiService.getBuyerRecommendations({
      buyerProfile: req.profile,
      preferences: req.body || {},
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/description', requireAuth, requireRole('seller'), async (req, res, next) => {
  try {
    const result = await aiService.generatePropertyDescription(req.body || {});
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/insights/:propertyId', async (req, res, next) => {
  try {
    const result = await aiService.getPropertyPriceInsights(req.params.propertyId);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/compare', async (req, res, next) => {
  try {
    const result = await aiService.smartCompareProperties(req.body?.ids);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
