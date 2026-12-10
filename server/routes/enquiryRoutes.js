const express = require('express');
const { requireAuth } = require('../middleware/authMiddleware');
const { requireRole, requireCompletedProfile } = require('../middleware/roleMiddleware');
const enquiryService = require('../modules/enquiries/enquiryService');

const router = express.Router();

router.get('/', requireAuth, requireCompletedProfile, async (req, res, next) => {
  try {
    const status = String(req.query.status || 'all').trim();
    const items = await enquiryService.listUserEnquiries({
      userId: req.user.id,
      role: req.profile.role,
      status,
    });
    res.json({ items, total: items.length, role: req.profile.role });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, requireRole('buyer'), async (req, res, next) => {
  try {
    const enquiry = await enquiryService.createEnquiry({
      buyerProfile: req.profile,
      payload: req.body || {},
    });
    res.status(201).json({
      message: 'Enquiry sent to the property owner.',
      enquiry,
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/status', requireAuth, requireRole('seller'), async (req, res, next) => {
  try {
    const enquiry = await enquiryService.updateEnquiryStatus({
      sellerId: req.user.id,
      enquiryId: req.params.id,
      nextStatus: req.body?.status,
      sellerReply: req.body?.sellerReply,
    });
    res.json({
      message: `Enquiry updated (${enquiry.status}).`,
      enquiry,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
