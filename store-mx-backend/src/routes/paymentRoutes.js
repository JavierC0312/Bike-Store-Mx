// src/routes/paymentRoutes.js
const crypto = require('crypto');
const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController.js');
const { protect } = require('../middlewares/authMiddleware');
const { restrictTo } = require('../middlewares/roleMiddleware');

const bloquearEnProduccion = (req, res, next) => {
    if (String(process.env.NODE_ENV || '').toLowerCase().trim() === 'production') {
        return res.status(403).json({
            status: 'error',
            message: 'Endpoint de simulación deshabilitado en producción.'
        });
    }
    return next();
};

const validarFirmaWebhookSimulado = (req, res, next) => {
    const secreto = String(process.env.PAYMENT_WEBHOOK_SECRET || '').trim();
    if (!secreto) {
        return next();
    }
    const recibida = String(req.headers['x-webhook-secret'] || '').trim();
    const a = Buffer.from(secreto, 'utf8');
    const b = Buffer.from(recibida, 'utf8');
    if (a.length === 0 || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return res.status(401).json({
            status: 'error',
            message: 'Firma de webhook inválida o faltante.'
        });
    }
    return next();
};

// ================= RUTAS PROTEGIDAS (Rol 2: Clientes) =================
// El cliente envía su ID de pedido y elige (stripe, paypal o mercadopago)
router.post('/intent', protect, restrictTo(2), paymentController.generateIntent);

// ================= WEBHOOK SIMULADO (SOLO ENTORNO NO PRODUCTIVO + ADMIN) =================
router.post(
    '/webhook/simulate',
    bloquearEnProduccion,
    protect,
    restrictTo(4),
    validarFirmaWebhookSimulado,
    paymentController.simulateWebhook
);

module.exports = router;