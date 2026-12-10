const express = require('express');
const { requireAuth } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const sellerPropertyService = require('../modules/properties/sellerPropertyService');

const router = express.Router();

// All seller endpoints require authentication and a Seller profile role
router.use(requireAuth, requireRole('seller'));

router.get('/dashboard', async (req, res, next) => {
  try {
    const data = await sellerPropertyService.getSellerDashboard(req.profile);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.get('/listings', async (req, res, next) => {
  try {
    const status = String(req.query.status || 'all').trim();
    const items = await sellerPropertyService.listSellerProperties(req.user.id, status);
    res.json({ items, total: items.length });
  } catch (err) {
    next(err);
  }
});

router.get('/listings/:id', async (req, res, next) => {
  try {
    const property = await sellerPropertyService.getSellerProperty(req.user.id, req.params.id);
    res.json({ property });
  } catch (err) {
    next(err);
  }
});

router.post('/listings', async (req, res, next) => {
  try {
    const property = await sellerPropertyService.createSellerProperty(req.user.id, req.body || {});
    res.status(201).json({
      message: 'Property listing published successfully.',
      property,
    });
  } catch (err) {
    next(err);
  }
});

router.put('/listings/:id', async (req, res, next) => {
  try {
    const property = await sellerPropertyService.updateSellerProperty(
      req.user.id,
      req.params.id,
      req.body || {}
    );
    res.json({
      message: 'Property listing updated successfully.',
      property,
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/listings/:id/status', async (req, res, next) => {
  try {
    const status = String(req.body?.status || '').trim();
    const property = await sellerPropertyService.updateSellerPropertyStatus(
      req.user.id,
      req.params.id,
      status
    );
    res.json({
      message: `Listing status updated to ${status}.`,
      property,
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/listings/:id', async (req, res, next) => {
  try {
    const result = await sellerPropertyService.deleteSellerProperty(req.user.id, req.params.id);
    res.json({
      message: 'Property listing deleted successfully.',
      ...result,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
