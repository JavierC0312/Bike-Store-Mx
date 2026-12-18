// src/controllers/productController.js
const productService = require('../services/productService');

const getProducts = async (req, res) => {
    try {
        const products = await productService.fetchCatalog(req.query);

        res.status(200).json({
            status: 'success',
            results: products.length,
            data: products
        });
    } catch (error) {
        res.status(error.statusCode || 400).json({ status: 'error', message: error.message });
    }
};

const getProductById = async (req, res) => {
    try {
        const { id } = req.params;
        const product = await productService.fetchProductById(id);

        res.status(200).json({
            status: 'success',
            data: product
        });
    } catch (error) {
        res.status(error.statusCode || 400).json({ status: 'error', message: error.message });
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
        res.status(error.statusCode || 400).json({ status: 'error', message: error.message });
    }
};

const updateProduct = async (req, res) => {
    try {
        const { id } = req.params;
        const updatedProduct = await productService.editProduct(id, req.body);

        res.status(200).json({
            status: 'success',
            message: 'Producto actualizado correctamente.',
            data: updatedProduct
        });
    } catch (error) {
        res.status(error.statusCode || 400).json({ status: 'error', message: error.message });
    }
};

const deleteProduct = async (req, res) => {
    try {
        const { id } = req.params;
        const deletedProduct = await productService.removeProduct(id);

        res.status(200).json({
            status: 'success',
            message: 'Producto eliminado del catálogo activo.',
            data: deletedProduct
        });
    } catch (error) {
        res.status(error.statusCode || 400).json({ status: 'error', message: error.message });
    }
};

const getProductReviews = async (req, res) => {
    try {
        const { id } = req.params;
        const reviews = await productService.fetchProductReviews(id);

        res.status(200).json({
            status: 'success',
            results: reviews.length,
            data: reviews
        });
    } catch (error) {
        res.status(error.statusCode || 400).json({ status: 'error', message: error.message });
    }
};

const createProductReview = async (req, res) => {
    try {
        const { id } = req.params;
        const review = await productService.addProductReview(id, req.user.id, req.body);

        res.status(201).json({
            status: 'success',
            message: 'Reseña publicada correctamente.',
            data: review
        });
    } catch (error) {
        res.status(error.statusCode || 400).json({ status: 'error', message: error.message });
    }
};

const getCategories = async (req, res) => {
    try {
        const categories = await productService.fetchCategories();
        res.status(200).json({
            status: 'success',
            results: categories.length,
            data: categories
        });
    } catch (error) {
        res.status(error.statusCode || 400).json({ status: 'error', message: error.message });
    }
};

const createCategory = async (req, res) => {
    try {
        const category = await productService.addCategory(req.body);
        res.status(201).json({
            status: 'success',
            message: 'Categoría creada correctamente.',
            data: category
        });
    } catch (error) {
        res.status(error.statusCode || 400).json({ status: 'error', message: error.message });
    }
};

const deleteCategory = async (req, res) => {
    try {
        const { catId } = req.params;
        const removed = await productService.removeCategory(catId);
        res.status(200).json({
            status: 'success',
            message: 'Categoría eliminada correctamente.',
            data: removed
        });
    } catch (error) {
        res.status(error.statusCode || 400).json({ status: 'error', message: error.message });
    }
};

module.exports = {
    getProducts,
    getProductById,
    createNewProduct,
    updateProduct,
    deleteProduct,
    getProductReviews,
    createProductReview,
    getCategories,
    createCategory,
    deleteCategory
};
