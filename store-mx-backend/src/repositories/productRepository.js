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

module.exports = {
    getAllProducts,
    getProductById,
    createProduct,
    updateProduct,
    deactivateProduct
};
