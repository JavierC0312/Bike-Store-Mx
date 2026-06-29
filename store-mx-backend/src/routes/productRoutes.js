// src/routes/productRoutes.js
const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');
const { protect } = require('../middlewares/authMiddleware');
const { restrictTo } = require('../middlewares/roleMiddleware');

// ================= RUTAS PÚBLICAS =================
// Cualquier visitante puede ver el catálogo y usar filtros
router.get('/', productController.getProducts);

// ================= RUTAS PROTEGIDAS =================
// SOLO los Administradores (rol 4) pueden agregar productos
router.post('/', protect, restrictTo(4), productController.createNewProduct);

module.exports = router;