// src/routes/paymentRoutes.js
const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController.js');
const { protect } = require('../middlewares/authMiddleware');
const { restrictTo } = require('../middlewares/roleMiddleware');

// ================= RUTAS PROTEGIDAS (Rol 2: Clientes) =================
// El cliente envía su ID de pedido y elige (stripe, paypal o mercadopago)
router.post('/intent', protect, restrictTo(2), paymentController.generateIntent);

// ================= WEBHOOKS =================
// En producción, estas rutas reciben avisos de los servidores de Stripe/PayPal (No llevan token nuestro)
router.post('/webhook/simulate', paymentController.simulateWebhook);

module.exports = router;