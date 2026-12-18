// src/routes/orderRoutes.js
const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const { protect } = require('../middlewares/authMiddleware');
const { restrictTo } = require('../middlewares/roleMiddleware');

router.use(protect);

// ================= RUTAS DE CLIENTES (Rol 2) =================
// Comprar y dar seguimiento a sus propios pedidos
router.post('/checkout', restrictTo(2), orderController.createOrder);
router.get('/my-orders', restrictTo(2), orderController.getMyOrders);
router.patch('/:id/cancel', restrictTo(2), orderController.cancelOrder);

// ================= RUTAS DE VENDEDORES/ADMINS (Roles 3 y 4) =================
// Listar todos los pedidos para supervisión y seguimiento
router.get('/', restrictTo(3, 4), orderController.getAllOrders);

// Dar seguimiento a pedidos de clientes y cambiar estados
router.patch('/:id/status', restrictTo(3, 4), orderController.updateStatus);

module.exports = router;