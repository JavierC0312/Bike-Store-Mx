// src/routes/cartRoutes.js
const express = require('express');
const router = express.Router();
const cartController = require('../controllers/cartController');
const { protect } = require('../middlewares/authMiddleware');
const { restrictTo } = require('../middlewares/roleMiddleware');

// Todas las rutas de este archivo están protegidas y solo permitidas para "Clientes" (Rol 2)
router.use(protect);
router.use(restrictTo(2));

router.get('/', cartController.getMyCart);
router.post('/add', cartController.addItem);
router.delete('/remove/:productId', cartController.removeItem);

module.exports = router;