// src/controllers/cartController.js
const cartService = require('../services/cartService');

const getMyCart = async (req, res) => {
    try {
        // Obtenemos el ID del usuario directamente del Token decodificado por el middleware
        const cart = await cartService.fetchCart(req.user.id);
        res.status(200).json({ status: 'success', data: cart });
    } catch (error) {
        res.status(400).json({ status: 'error', message: error.message });
    }
};

const addItem = async (req, res) => {
    try {
        const { productId, quantity } = req.body;
        const item = await cartService.addToCart(req.user.id, productId, quantity);
        res.status(200).json({ status: 'success', message: 'Agregado al carrito.', data: item });
    } catch (error) {
        res.status(400).json({ status: 'error', message: error.message });
    }
};

const removeItem = async (req, res) => {
    try {
        const { productId } = req.params;
        await cartService.removeFromCart(req.user.id, productId);
        res.status(200).json({ status: 'success', message: 'Producto eliminado del carrito.' });
    } catch (error) {
        res.status(400).json({ status: 'error', message: error.message });
    }
};

module.exports = { getMyCart, addItem, removeItem };