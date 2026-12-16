// src/routes/adminRoutes.js
const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { protect } = require('../middlewares/authMiddleware');
const { restrictTo } = require('../middlewares/roleMiddleware');

// Todas estas rutas son altamente restringidas
router.use(protect);

// ================= RUTAS DE ADMINISTRADOR (Rol 4) =================
router.get('/users', restrictTo(4), adminController.getUsers);
router.get('/users/:id', restrictTo(4), adminController.getUserById);
router.post('/users', restrictTo(4), adminController.createUser);
router.put('/users/:id', restrictTo(4), adminController.updateUser);
router.patch('/users/:id', restrictTo(4), adminController.updateUser);
router.patch('/users/:id/role', restrictTo(4), adminController.updateRole);
router.delete('/users/:id', restrictTo(4), adminController.deleteUser);

// ================= RUTAS DE TÉCNICO (Rol 5) =================
router.get('/logs', restrictTo(5), adminController.getLogs);
router.get('/health', restrictTo(5), adminController.checkSystemHealth);

module.exports = router;
