const express = require('express');
const { requireAuth } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const adminService = require('../modules/admin/adminService');

const router = express.Router();

// Strictly protect all Admin API routes
router.use(requireAuth, requireRole('admin'));

router.get('/stats', async (_req, res, next) => {
  try {
    const stats = await adminService.getPlatformStats();
    res.json({ stats });
  } catch (err) {
    next(err);
  }
});

router.get('/users', async (req, res, next) => {
  try {
    const role = String(req.query.role || 'all').trim();
    const items = await adminService.listUsers({ role });
    res.json({ items, total: items.length });
  } catch (err) {
    next(err);
  }
});

router.patch('/users/:id/status', async (req, res, next) => {
  try {
    const user = await adminService.updateUserActiveStatus({
      adminId: req.user.id,
      targetUserId: req.params.id,
      isActive: req.body?.isActive,
    });
    res.json({
      message: `User account ${user.is_active ? 'activated' : 'deactivated'}.`,
      user,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/listings', async (req, res, next) => {
  try {
    const status = String(req.query.status || 'all').trim();
    const items = await adminService.listAllListings({ status });
    res.json({ items, total: items.length });
  } catch (err) {
    next(err);
  }
});

router.patch('/listings/:id/status', async (req, res, next) => {
  try {
    const property = await adminService.moderateListingStatus({
      propertyId: req.params.id,
      status: req.body?.status,
    });
    res.json({
      message: `Listing status updated to ${property.status}.`,
      property,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/reports', async (req, res, next) => {
  try {
    const status = String(req.query.status || 'all').trim();
    const items = await adminService.listPropertyReports({ status });
    res.json({ items, total: items.length });
  } catch (err) {
    next(err);
  }
});

router.patch('/reports/:id/status', async (req, res, next) => {
  try {
    const report = await adminService.updateReportStatus({
      reportId: req.params.id,
      status: req.body?.status,
    });
    res.json({
      message: `Report marked as ${report.status}.`,
      report,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/enquiries', async (req, res, next) => {
  try {
    const status = String(req.query.status || 'all').trim();
    const items = await adminService.listAllEnquiries({ status });
    res.json({ items, total: items.length });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
