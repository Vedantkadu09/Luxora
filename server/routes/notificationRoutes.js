const express = require('express');
const { requireAuth } = require('../middleware/authMiddleware');
const enquiryService = require('../modules/enquiries/enquiryService');

const router = express.Router();

router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const result = await enquiryService.listUserNotifications(req.user.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.patch('/read-all', async (req, res, next) => {
  try {
    const result = await enquiryService.markAllNotificationsRead(req.user.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/read', async (req, res, next) => {
  try {
    const notification = await enquiryService.markNotificationRead(req.user.id, req.params.id);
    res.json({ notification });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
