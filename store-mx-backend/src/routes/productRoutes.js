// src/routes/productRoutes.js
const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');
const { protect } = require('../middlewares/authMiddleware');
const { restrictTo } = require('../middlewares/roleMiddleware');

// ================= RUTAS PÚBLICAS =================
router.get('/', productController.getProducts);
router.get('/:id', productController.getProductById);

// ================= RUTAS PROTEGIDAS =================
// SOLO los Administradores (rol 4) pueden crear, editar y eliminar productos
router.post('/', protect, restrictTo(4), productController.createNewProduct);
router.put('/:id', protect, restrictTo(4), productController.updateProduct);
router.patch('/:id', protect, restrictTo(4), productController.updateProduct);
router.delete('/:id', protect, restrictTo(4), productController.deleteProduct);

module.exports = router;
