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

// ================= RUTAS DE PRUEBA DE SEGURIDAD =================

// Ruta protegida general (Cualquier usuario logueado puede entrar)
router.get('/perfil', protect, (req, res) => {
    res.status(200).json({ 
        message: '¡Tienes acceso a tu perfil privado!', 
        datosUsuarioDelToken: req.user 
    });
});

// Ruta ultra-secreta (Solo Administradores - Rol 4)
router.get('/panel-admin', protect, restrictTo(4), (req, res) => {
    res.status(200).json({ message: '¡Bienvenido al panel secreto, Jefe!' });
});

module.exports = router;