// src/repositories/favoriteRepository.js
const supabase = require('../config/database');

const toggleFavorite = async (userId, productId) => {
    // 1. Verificamos si ya existe
    const { data: existing } = await supabase
        .from('favorites')
        .select('*')
        .eq('user_id', userId)
        .eq('product_id', productId)
        .single();

    if (existing) {
        // 2. Si existe, lo eliminamos (Quitar de favoritos)
        await supabase.from('favorites').delete().eq('id', existing.id);
        return { message: 'Producto eliminado de favoritos.', added: false };
    } else {
        // 3. Si no existe, lo agregamos
        await supabase.from('favorites').insert([{ user_id: userId, product_id: productId }]);
        return { message: 'Producto agregado a favoritos.', added: true };
    }
};

const getUserFavorites = async (userId) => {
    const { data, error } = await supabase
        .from('favorites')
        .select('product_id, products(name, price, image_url)')
        .eq('user_id', userId);

    if (error) throw new Error('Error al obtener favoritos.');
    return data;
};

module.exports = { toggleFavorite, getUserFavorites };