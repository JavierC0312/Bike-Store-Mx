// src/services/productService.js
const productRepository = require('../repositories/productRepository');

const crearError = (mensaje, statusCode = 400) => {
    const error = new Error(mensaje);
    error.statusCode = statusCode;
    return error;
};

const fetchCatalog = async (filters = {}) => {
    if (filters.min_price && filters.max_price && Number(filters.min_price) > Number(filters.max_price)) {
        throw crearError('El precio mínimo no puede ser mayor al precio máximo.', 400);
    }

    return await productRepository.getAllProducts(filters);
};

const fetchProductById = async (productId) => {
    const product = await productRepository.getProductById(productId, false);
    if (!product) {
        throw crearError('Producto no encontrado.', 404);
    }

    const [stats, related] = await Promise.all([
        productRepository.getCategoryPriceStats(product.category_id).catch(() => ({ averagePrice: null })),
        productRepository.getRelatedProducts(product.id, product.category_id, 4).catch(() => [])
    ]);

    return {
        ...product,
        category_average_price: stats?.averagePrice ?? Number(product.price) ?? 0,
        related_products: Array.isArray(related) ? related : []
    };
};

const addProduct = async (productData = {}) => {
    const sku = String(productData.sku || '').trim();
    const name = String(productData.name || '').trim();
    const brand = String(productData.brand || '').trim();
    const { price, stock } = productData;

    if (
        !sku ||
        !name ||
        !brand ||
        price === undefined ||
        price === null ||
        price === '' ||
        stock === undefined ||
        stock === null ||
        stock === ''
    ) {
        throw crearError('Faltan campos obligatorios para registrar el producto.', 400);
    }

    const precioNum = Number(price);
    const stockNum = Number(stock);
    if (Number.isNaN(precioNum) || precioNum < 0) {
        throw crearError('El precio no puede ser negativo.', 400);
    }
    if (!Number.isInteger(stockNum) || stockNum < 0) {
        throw crearError('El inventario debe ser un número entero mayor o igual a 0.', 400);
    }

    const payload = {
        sku,
        name,
        brand,
        price: precioNum,
        stock: stockNum
    };

    if (productData.description !== undefined) payload.description = productData.description;
    if (productData.category_id !== undefined && productData.category_id !== '') {
        payload.category_id = productData.category_id;
    }
    if (productData.image_url !== undefined) payload.image_url = productData.image_url;
    if (productData.attributes !== undefined && productData.attributes !== null && typeof productData.attributes === 'object' && !Array.isArray(productData.attributes)) {
        payload.attributes = productData.attributes;
    }
    if (typeof productData.is_active === 'boolean') payload.is_active = productData.is_active;

    return await productRepository.createProduct(payload);
};

const editProduct = async (productId, productData = {}) => {
    const existing = await productRepository.getProductById(productId, true);
    if (!existing) {
        throw crearError('Producto no encontrado.', 404);
    }

    const updateData = {};

    if (productData.sku !== undefined) {
        const sku = String(productData.sku || '').trim();
        if (!sku) throw crearError('El SKU no puede estar vacío.', 400);
        updateData.sku = sku;
    }
    if (productData.name !== undefined) {
        const name = String(productData.name || '').trim();
        if (!name) throw crearError('El nombre del producto no puede estar vacío.', 400);
        updateData.name = name;
    }
    if (productData.brand !== undefined) {
        const brand = String(productData.brand || '').trim();
        if (!brand) throw crearError('La marca no puede estar vacía.', 400);
        updateData.brand = brand;
    }
    if (productData.description !== undefined) {
        updateData.description = productData.description;
    }
    if (productData.price !== undefined) {
        const precioNum = Number(productData.price);
        if (productData.price === '' || productData.price === null || Number.isNaN(precioNum) || precioNum < 0) {
            throw crearError('El precio debe ser un número válido mayor o igual a 0.', 400);
        }
        updateData.price = precioNum;
    }
    if (productData.stock !== undefined) {
        const stockNum = Number(productData.stock);
        if (
            productData.stock === '' ||
            productData.stock === null ||
            !Number.isInteger(stockNum) ||
            stockNum < 0
        ) {
            throw crearError('El inventario debe ser un número entero mayor o igual a 0.', 400);
        }
        updateData.stock = stockNum;
    }
    if (productData.category_id !== undefined) {
        updateData.category_id = productData.category_id === '' ? null : productData.category_id;
    }
    if (productData.image_url !== undefined) {
        updateData.image_url = productData.image_url;
    }
    if (productData.attributes !== undefined) {
        if (productData.attributes === null) {
            updateData.attributes = null;
        } else if (typeof productData.attributes === 'object' && !Array.isArray(productData.attributes)) {
            updateData.attributes = productData.attributes;
        } else {
            throw crearError('El campo attributes debe ser un objeto válido.', 400);
        }
    }
    if (productData.is_active !== undefined) {
        if (typeof productData.is_active !== 'boolean') {
            throw crearError('El campo is_active debe ser booleano.', 400);
        }
        updateData.is_active = productData.is_active;
    }

    if (Object.keys(updateData).length === 0) {
        throw crearError('Debes proporcionar al menos un campo válido para actualizar.', 400);
    }

    return await productRepository.updateProduct(productId, updateData);
};

const removeProduct = async (productId) => {
    const existing = await productRepository.getProductById(productId, true);
    if (!existing) {
        throw crearError('Producto no encontrado.', 404);
    }
    return await productRepository.deactivateProduct(productId);
};

const normalizarResena = (row) => {
    const nombreAutor = [row?.users?.first_name, row?.users?.last_name]
        .filter(Boolean)
        .join(' ')
        .trim();

    return {
        id: row.id,
        product_id: row.product_id,
        user_id: row.user_id,
        rating: Number(row.rating) || 5,
        comment: row.comment || '',
        created_at: row.created_at,
        author: nombreAutor || 'Cliente Bike Store MX'
    };
};

const fetchProductReviews = async (productId) => {
    const existing = await productRepository.getProductById(productId, false);
    if (!existing) {
        throw crearError('Producto no encontrado.', 404);
    }

    const rows = await productRepository.getProductReviews(productId);
    return rows.map(normalizarResena);
};

const addProductReview = async (productId, userId, reviewData = {}) => {
    const existing = await productRepository.getProductById(productId, false);
    if (!existing) {
        throw crearError('Producto no encontrado.', 404);
    }

    const ratingNum = Number(reviewData.rating);
    const comment = String(reviewData.comment || '').trim();

    if (!Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 5) {
        throw crearError('Selecciona una calificación válida entre 1 y 5.', 400);
    }
    if (comment.length < 10) {
        throw crearError('Tu comentario debe tener al menos 10 caracteres.', 400);
    }
    if (comment.length > 1000) {
        throw crearError('Tu comentario no puede superar los 1,000 caracteres.', 400);
    }

    const previo = await productRepository.findUserReviewForProduct(productId, userId);
    if (previo) {
        throw crearError('Ya publicaste una reseña para este producto.', 409);
    }

    const created = await productRepository.createProductReview(productId, userId, {
        rating: ratingNum,
        comment
    });
    return normalizarResena(created);
};

const generarSlugCategoria = (nombre) => {
    return String(nombre || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
};

const fetchCategories = async () => {
    return await productRepository.getAllCategories();
};

const addCategory = async (categoryData = {}) => {
    const name = String(categoryData.name || '').trim();
    if (name.length < 2 || name.length > 80) {
        throw crearError('El nombre de la categoría debe tener entre 2 y 80 caracteres.', 400);
    }
    const slugBase = String(categoryData.slug || '').trim() || generarSlugCategoria(name);
    const slug = generarSlugCategoria(slugBase);
    if (!slug) {
        throw crearError('El identificador (slug) de la categoría no es válido.', 400);
    }
    return await productRepository.createCategory({
        name,
        slug,
        parent_id: categoryData.parent_id || null
    });
};

const removeCategory = async (categoryId) => {
    const idNum = Number(categoryId);
    if (!Number.isInteger(idNum) || idNum <= 0) {
        throw crearError('ID de categoría inválido.', 400);
    }
    return await productRepository.deleteCategory(idNum);
};

module.exports = {
    fetchCatalog,
    fetchProductById,
    addProduct,
    editProduct,
    removeProduct,
    fetchProductReviews,
    addProductReview,
    fetchCategories,
    addCategory,
    removeCategory
};
