// src/routes/blogRoutes.js
const express = require('express');
const router = express.Router();
const blogController = require('../controllers/blogController');
const { protect, optionalProtect } = require('../middlewares/authMiddleware');
const { restrictTo } = require('../middlewares/roleMiddleware');

// ================= RUTAS PÚBLICAS Y DE GESTIÓN =================
router.get('/', blogController.getBlog);

// Listado de gestión (Admin: todas; Vendedor: propias) antes de /:postId
router.get('/manage', protect, restrictTo(3, 4), blogController.getManagedBlog);

// Comentarios por publicación
router.get('/:postId/comments', blogController.getComments);
router.post('/:postId/comments', protect, restrictTo(2, 3, 4), blogController.addComment);
router.put('/:postId/comments/:commentId', protect, restrictTo(2, 3, 4), blogController.updateComment);
router.patch('/:postId/comments/:commentId', protect, restrictTo(2, 3, 4), blogController.updateComment);
router.delete('/:postId/comments/:commentId', protect, restrictTo(2, 3, 4), blogController.deleteComment);

// Aprobación / cambio de estado administrativo (Solo Admin Rol 4)
router.patch('/:postId/approve', protect, restrictTo(4), blogController.approvePost);
router.patch('/:postId/status', protect, restrictTo(4), blogController.updatePostStatus);

// Detalle de publicación (público si está aprobado; privado para autor o Admin)
router.get('/:postId', optionalProtect, blogController.getPostById);

// Crear, editar y eliminar publicaciones (Vendedor Rol 3 y Admin Rol 4)
router.post('/', protect, restrictTo(3, 4), blogController.createPost);
router.put('/:postId', protect, restrictTo(3, 4), blogController.updatePost);
router.patch('/:postId', protect, restrictTo(3, 4), blogController.updatePost);
router.delete('/:postId', protect, restrictTo(3, 4), blogController.deletePost);

module.exports = router;
