// src/routes/authRoutes.js
const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');

// Importamos nuestros nuevos guardianes
const { protect } = require('../middlewares/authMiddleware');
const { restrictTo } = require('../middlewares/roleMiddleware');

// Rutas públicas (No requieren Token)
router.post('/register', authController.register);
router.post('/login', authController.login);
// Ruta pública para Google/Facebook OAuth
router.post('/oauth', authController.loginOAuth);
// Solicitud de recuperación de contraseña
router.post('/forgot-password', authController.forgotPassword);

// ================= RUTAS DE PERFIL Y SEGURIDAD =================

// Ruta protegida general (Cualquier usuario logueado puede consultar y actualizar su perfil)
router.get('/perfil', protect, authController.getProfile);
router.put('/perfil', protect, authController.updateProfile);
router.patch('/perfil', protect, authController.updateProfile);
router.patch('/password', protect, authController.changePassword);
router.put('/password', protect, authController.changePassword);

// Ruta ultra-secreta (Solo Administradores - Rol 4)
router.get('/panel-admin', protect, restrictTo(4), (req, res) => {
    res.status(200).json({ message: '¡Bienvenido al panel secreto, Jefe!' });
});

module.exports = router;