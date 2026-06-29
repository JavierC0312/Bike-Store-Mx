// src/repositories/cartRepository.js
const supabase = require('../config/database');

const getCartItems = async (userId) => {
    // Traemos el carrito y hacemos un JOIN con la tabla de productos para ver el nombre y precio
    const { data, error } = await supabase
        .from('cart_items')
        .select('*, products(name, price, stock, image_url)')
        .eq('user_id', userId);
        
    if (error) throw new Error('Error al obtener el carrito.');
    return data;
};

const addOrUpdateItem = async (userId, productId, quantity) => {
    // 1. Revisamos si el producto ya está en el carrito
    const { data: existingItem } = await supabase
        .from('cart_items')
        .select('*')
        .eq('user_id', userId)
        .eq('product_id', productId)
        .single();

    if (existingItem) {
        // 2. Si existe, sumamos la cantidad
        const newQty = existingItem.quantity + quantity;
        const { data, error } = await supabase
            .from('cart_items')
            .update({ quantity: newQty })
            .eq('id', existingItem.id)
            .select()
            .single();
        if (error) throw new Error('Error al actualizar la cantidad.');
        return data;
    } else {
        // 3. Si no existe, lo insertamos como nuevo
        const { data, error } = await supabase
            .from('cart_items')
            .insert([{ user_id: userId, product_id: productId, quantity }])
            .select()
            .single();
        if (error) throw new Error('Error al agregar el producto al carrito.');
        return data;
    }
};

const removeItem = async (userId, productId) => {
    const { error } = await supabase
        .from('cart_items')
        .delete()
        .eq('user_id', userId)
        .eq('product_id', productId);
        
    if (error) throw new Error('Error al eliminar el producto.');
    return true;
};

module.exports = { getCartItems, addOrUpdateItem, removeItem };