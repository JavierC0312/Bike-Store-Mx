// src/services/productService.js
const productRepository = require('../repositories/productRepository');

const fetchCatalog = async (filters) => {
    // Validamos que si mandan rangos de precios, tengan lógica
    if (filters.min_price && filters.max_price && Number(filters.min_price) > Number(filters.max_price)) {
        throw new Error('El precio mínimo no puede ser mayor al precio máximo.');
    }
    
    return await productRepository.getAllProducts(filters);
};

const addProduct = async (productData) => {
    const { sku, name, price, stock, brand } = productData;

    // Reglas de negocio estrictas
    if (!sku || !name || !price || stock === undefined || !brand) {
        throw new Error('Faltan campos obligatorios para registrar el producto.');
    }
    if (price < 0) throw new Error('El precio no puede ser negativo.');
    if (stock < 0) throw new Error('El inventario no puede ser negativo.');

    return await productRepository.createProduct(productData);
};

module.exports = { fetchCatalog, addProduct };