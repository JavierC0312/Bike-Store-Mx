// src/repositories/productRepository.js
const supabase = require('../config/database');

const crearErrorRepo = (mensaje, statusCode = 400) => {
    const error = new Error(mensaje);
    error.statusCode = statusCode;
    return error;
};

// Obtener todos los productos con filtros dinámicos
const getAllProducts = async (filters = {}) => {
    let query = supabase
        .from('products')
        .select('*, categories(name)')
        .eq('is_active', true);

    if (filters.brand) {
        query = query.ilike('brand', `%${filters.brand}%`);
    }
    if (filters.min_price) {
        query = query.gte('price', filters.min_price);
    }
    if (filters.max_price) {
        query = query.lte('price', filters.max_price);
    }
    if (filters.category_id) {
        query = query.eq('category_id', filters.category_id);
    }

    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) throw crearErrorRepo('Error al consultar el catálogo en la base de datos.', 400);
    return data;
};

// Obtener detalle de un producto por ID
const getProductById = async (productId, includeInactive = false) => {
    let query = supabase
        .from('products')
        .select('*, categories(name)')
        .eq('id', productId);

    if (!includeInactive) {
        query = query.eq('is_active', true);
    }

    const { data, error } = await query.maybeSingle();

    if (error) {
        if (error.code === 'PGRST116') return null;
        throw crearErrorRepo('Error al consultar el producto en la base de datos.', 400);
    }
    return data;
};

// Insertar un nuevo producto (Solo para Administradores)
const createProduct = async (productData) => {
    const { data, error } = await supabase
        .from('products')
        .insert([productData])
        .select('*, categories(name)')
        .single();

    if (error) {
        if (error.code === '23505') {
            throw crearErrorRepo('Ya existe un producto con este SKU.', 409);
        }
        throw crearErrorRepo('Error al guardar el producto en la base de datos.', 400);
    }
    return data;
};

// Actualizar un producto por ID (Solo para Administradores)
const updateProduct = async (productId, updateData) => {
    const { data, error } = await supabase
        .from('products')
        .update(updateData)
        .eq('id', productId)
        .select('*, categories(name)')
        .maybeSingle();

    if (error) {
        if (error.code === '23505') {
            throw crearErrorRepo('Ya existe otro producto con este SKU.', 409);
        }
        throw crearErrorRepo('Error al actualizar el producto en la base de datos.', 400);
    }
    if (!data) throw crearErrorRepo('Producto no encontrado.', 404);
    return data;
};

// Borrado lógico seguro de un producto (preserva integridad en order_items)
const deactivateProduct = async (productId) => {
    const { data, error } = await supabase
        .from('products')
        .update({ is_active: false })
        .eq('id', productId)
        .select('id, sku, name, is_active')
        .maybeSingle();

    if (error) throw crearErrorRepo('Error al eliminar el producto en la base de datos.', 400);
    if (!data) throw crearErrorRepo('Producto no encontrado.', 404);
    return data;
};

// Obtener reseñas de un producto con nombre del autor
const getProductReviews = async (productId) => {
    const { data, error } = await supabase
        .from('reviews')
        .select('id, product_id, user_id, rating, comment, created_at, users(first_name, last_name)')
        .eq('product_id', productId)
        .order('created_at', { ascending: false });

    if (error) {
        throw crearErrorRepo('Error al consultar las reseñas del producto.', 400);
    }
    return data || [];
};

// Verificar si un usuario ya publicó una reseña en el producto
const findUserReviewForProduct = async (productId, userId) => {
    const { data, error } = await supabase
        .from('reviews')
        .select('id')
        .eq('product_id', productId)
        .eq('user_id', userId)
        .maybeSingle();

    if (error && error.code !== 'PGRST116') {
        throw crearErrorRepo('Error al verificar reseñas previas.', 400);
    }
    return data || null;
};

// Crear reseña verificada para un producto
const createProductReview = async (productId, userId, { rating, comment }) => {
    const { data, error } = await supabase
        .from('reviews')
        .insert([{ product_id: productId, user_id: userId, rating, comment }])
        .select('id, product_id, user_id, rating, comment, created_at, users(first_name, last_name)')
        .single();

    if (error) {
        if (error.code === '23505') {
            throw crearErrorRepo('Ya publicaste una reseña para este producto.', 409);
        }
        throw crearErrorRepo('Error al guardar la reseña del producto.', 400);
    }
    return data;
};

module.exports = {
    getAllProducts,
    getProductById,
    createProduct,
    updateProduct,
    deactivateProduct,
    getProductReviews,
    findUserReviewForProduct,
    createProductReview
};
