// src/routes/productRoutes.js
const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');
const { protect } = require('../middlewares/authMiddleware');
const { restrictTo } = require('../middlewares/roleMiddleware');

// ================= RUTAS PÚBLICAS =================
router.get('/', productController.getProducts);
router.get('/categories', productController.getCategories);
router.get('/:id/reviews', productController.getProductReviews);
router.get('/:id', productController.getProductById);

// ================= RUTAS PROTEGIDAS =================
// Clientes (rol 2) pueden publicar reseñas reales del producto
router.post('/:id/reviews', protect, restrictTo(2), productController.createProductReview);
// SOLO los Administradores (rol 4) pueden gestionar categorías y productos
router.post('/categories', protect, restrictTo(4), productController.createCategory);
router.delete('/categories/:catId', protect, restrictTo(4), productController.deleteCategory);
router.post('/', protect, restrictTo(4), productController.createNewProduct);
router.put('/:id', protect, restrictTo(4), productController.updateProduct);
router.patch('/:id', protect, restrictTo(4), productController.updateProduct);
router.delete('/:id', protect, restrictTo(4), productController.deleteProduct);

module.exports = router;
