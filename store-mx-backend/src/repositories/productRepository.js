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

// Obtener productos relacionados (priorizando la misma categoría)
const getRelatedProducts = async (productId, categoryId, limit = 4) => {
    const limiteSeguro = Math.max(1, Number(limit) || 4);
    const seleccionados = [];
    const vistos = new Set([String(productId)]);

    if (categoryId !== undefined && categoryId !== null && categoryId !== '') {
        const { data: mismosCat, error: errCat } = await supabase
            .from('products')
            .select('id, sku, name, brand, price, stock, category_id, image_url, categories(name)')
            .eq('is_active', true)
            .eq('category_id', categoryId)
            .neq('id', productId)
            .order('created_at', { ascending: false })
            .limit(limiteSeguro);

        if (!errCat && Array.isArray(mismosCat)) {
            mismosCat.forEach((p) => {
                if (!vistos.has(String(p.id))) {
                    vistos.add(String(p.id));
                    seleccionados.push(p);
                }
            });
        }
    }

    if (seleccionados.length < limiteSeguro) {
        const { data: otros, error: errOtros } = await supabase
            .from('products')
            .select('id, sku, name, brand, price, stock, category_id, image_url, categories(name)')
            .eq('is_active', true)
            .neq('id', productId)
            .order('created_at', { ascending: false })
            .limit(limiteSeguro + 2);

        if (!errOtros && Array.isArray(otros)) {
            otros.forEach((p) => {
                if (seleccionados.length < limiteSeguro && !vistos.has(String(p.id))) {
                    vistos.add(String(p.id));
                    seleccionados.push(p);
                }
            });
        }
    }

    return seleccionados.slice(0, limiteSeguro);
};

// Obtener precios de la categoría para calcular promedio comparativo
const getCategoryPriceStats = async (categoryId) => {
    let query = supabase
        .from('products')
        .select('price')
        .eq('is_active', true);

    if (categoryId !== undefined && categoryId !== null && categoryId !== '') {
        query = query.eq('category_id', categoryId);
    }

    const { data, error } = await query;
    if (error || !Array.isArray(data) || data.length === 0) {
        return { count: 0, averagePrice: null };
    }

    const suma = data.reduce((acc, row) => acc + (Number(row.price) || 0), 0);
    return {
        count: data.length,
        averagePrice: Math.round((suma / data.length) * 100) / 100
    };
};

// Obtener todas las categorías reales del catálogo
const getAllCategories = async () => {
    const { data, error } = await supabase
        .from('categories')
        .select('id, name, slug, parent_id')
        .order('id', { ascending: true });

    if (error) throw crearErrorRepo('Error al consultar las categorías en la base de datos.', 400);
    return Array.isArray(data) ? data : [];
};

const createCategory = async ({ name, slug, parent_id = null }) => {
    const { data, error } = await supabase
        .from('categories')
        .insert([{ name, slug, parent_id }])
        .select('id, name, slug, parent_id')
        .single();

    if (error) {
        if (error.code === '23505') {
            throw crearErrorRepo('Ya existe una categoría con ese nombre o identificador.', 409);
        }
        throw crearErrorRepo('Error al crear la categoría.', 400);
    }
    return data;
};

const deleteCategory = async (categoryId) => {
    const { data: existing, error: errFind } = await supabase
        .from('categories')
        .select('id, name')
        .eq('id', categoryId)
        .maybeSingle();

    if (errFind || !existing) {
        throw crearErrorRepo('Categoría no encontrada.', 404);
    }

    const { error } = await supabase
        .from('categories')
        .delete()
        .eq('id', categoryId);

    if (error) {
        if (error.code === '23503') {
            throw crearErrorRepo('No puedes eliminar esta categoría porque tiene productos asignados.', 409);
        }
        throw crearErrorRepo('No se pudo eliminar la categoría.', 400);
    }
    return existing;
};

module.exports = {
    getAllProducts,
    getProductById,
    createProduct,
    updateProduct,
    deactivateProduct,
    getProductReviews,
    findUserReviewForProduct,
    createProductReview,
    getRelatedProducts,
    getCategoryPriceStats,
    getAllCategories,
    createCategory,
    deleteCategory
};
