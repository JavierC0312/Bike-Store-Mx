// src/repositories/productRepository.js
const supabase = require('../config/database');

// Obtener todos los productos con filtros dinámicos
const getAllProducts = async (filters) => {
    // Iniciamos la consulta base uniendo la tabla de categorías
    let query = supabase
        .from('products')
        .select('*, categories(name)')
        .eq('is_active', true); // Solo mostramos los activos al público

    // Aplicamos los filtros si el usuario los envió en la URL
    if (filters.brand) {
        query = query.ilike('brand', `%${filters.brand}%`); // Búsqueda flexible
    }
    if (filters.min_price) {
        query = query.gte('price', filters.min_price); // Mayor o igual a
    }
    if (filters.max_price) {
        query = query.lte('price', filters.max_price); // Menor o igual a
    }
    if (filters.category_id) {
        query = query.eq('category_id', filters.category_id);
    }

    // Ejecutamos la consulta ordenando por los más recientes
    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) throw new Error('Error al consultar el catálogo en la base de datos.');
    return data;
};

// Insertar un nuevo producto (Solo para Administradores)
const createProduct = async (productData) => {
    const { data, error } = await supabase
        .from('products')
        .insert([productData])
        .select()
        .single();

    if (error) {
        if (error.code === '23505') throw new Error('Ya existe un producto con este SKU.');
        throw new Error('Error al guardar el producto en la base de datos.');
    }
    return data;
};

module.exports = { getAllProducts, createProduct };