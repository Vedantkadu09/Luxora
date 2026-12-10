const express = require('express');
const { requireAuth } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const favouriteService = require('../modules/favourites/favouriteService');

const router = express.Router();

// Favourites endpoints belong to authenticated Buyers
router.use(requireAuth, requireRole('buyer'));

router.get('/', async (req, res, next) => {
  try {
    const result = await favouriteService.listBuyerFavourites(req.user.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const favourite = await favouriteService.addBuyerFavourite(
      req.user.id,
      req.body?.propertyId
    );
    res.status(201).json({
      message: 'Property saved to favourites.',
      favourite,
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/:propertyId', async (req, res, next) => {
  try {
    const result = await favouriteService.removeBuyerFavourite(
      req.user.id,
      req.params.propertyId
    );
    res.json({
      message: 'Property removed from favourites.',
      ...result,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
