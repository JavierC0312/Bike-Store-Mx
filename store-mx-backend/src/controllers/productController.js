// src/controllers/productController.js
const productService = require('../services/productService');

const getProducts = async (req, res) => {
    try {
        // req.query contiene los filtros de la URL (ej. ?brand=trek&min_price=5000)
        const products = await productService.fetchCatalog(req.query);
        
        res.status(200).json({
            status: 'success',
            results: products.length,
            data: products
        });
    } catch (error) {
        res.status(400).json({ status: 'error', message: error.message });
    }
};

const createNewProduct = async (req, res) => {
    try {
        const newProduct = await productService.addProduct(req.body);
        
        res.status(201).json({
            status: 'success',
            message: 'Producto añadido exitosamente al catálogo.',
            data: newProduct
        });
    } catch (error) {
        res.status(400).json({ status: 'error', message: error.message });
    }
};

module.exports = { getProducts, createNewProduct };