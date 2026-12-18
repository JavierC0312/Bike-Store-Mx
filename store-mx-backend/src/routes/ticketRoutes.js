// src/routes/ticketRoutes.js
const express = require('express');
const router = express.Router();
const ticketController = require('../controllers/ticketController');
const { protect } = require('../middlewares/authMiddleware');
const { restrictTo } = require('../middlewares/roleMiddleware');

// Protegemos todas las rutas
router.use(protect);
// Permitimos Clientes(2), Vendedores(3) y Admins(4)
router.use(restrictTo(2, 3, 4));

// Rutas principales del ticket
router.post('/', ticketController.createTicket);
router.get('/', ticketController.getTickets);
router.patch('/:ticketId/status', restrictTo(3, 4), ticketController.updateStatus);

// Rutas de los mensajes del chat
router.post('/:ticketId/messages', ticketController.sendMessage);
router.get('/:ticketId/messages', ticketController.getChat);

module.exports = router;