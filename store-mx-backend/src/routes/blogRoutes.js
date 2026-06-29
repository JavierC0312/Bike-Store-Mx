// src/routes/blogRoutes.js
const express = require('express');
const router = express.Router();
const blogController = require('../controllers/blogController');
const { protect } = require('../middlewares/authMiddleware');
const { restrictTo } = require('../middlewares/roleMiddleware');

// ================= RUTAS PÚBLICAS =================
// Cualquiera puede leer el blog y sus comentarios
router.get('/', blogController.getBlog);
router.get('/:postId/comments', blogController.getComments);

// ================= RUTAS PROTEGIDAS =================

// SOLO Vendedores (Rol 3) pueden crear publicaciones
router.post('/', protect, restrictTo(3), blogController.createPost);

// SOLO Administradores (Rol 4) pueden aprobarlas
router.patch('/:postId/approve', protect, restrictTo(4), blogController.approvePost);

// SOLO Clientes (Rol 2) pueden comentar (los Admins y Vendedores podrían habilitarse si se desea)
router.post('/:postId/comments', protect, restrictTo(2), blogController.addComment);

module.exports = router;