// src/services/cartService.js
const cartRepository = require('../repositories/cartRepository');
const supabase = require('../config/database');

const fetchCart = async (userId) => {
    const items = await cartRepository.getCartItems(userId);
    
    // Calculamos el subtotal del carrito al vuelo
    let subtotal = 0;
    items.forEach(item => {
        if (item.products) {
            subtotal += (item.products.price * item.quantity);
        }
    });

    return { items, subtotal };
};

const addToCart = async (userId, productId, quantity) => {
    if (!productId || quantity <= 0) throw new Error('Datos del producto inválidos.');

    // Regla de Negocio: Validar que haya stock suficiente
    const { data: product } = await supabase
        .from('products')
        .select('stock')
        .eq('id', productId)
        .single();

    if (!product) throw new Error('El producto no existe en el catálogo.');
    if (product.stock < quantity) throw new Error(`Stock insuficiente. Solo quedan ${product.stock} unidades.`);

    return await cartRepository.addOrUpdateItem(userId, productId, quantity);
};

const removeFromCart = async (userId, productId) => {
    return await cartRepository.removeItem(userId, productId);
};

module.exports = { fetchCart, addToCart, removeFromCart };