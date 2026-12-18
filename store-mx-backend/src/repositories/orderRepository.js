// src/repositories/orderRepository.js
const supabase = require('../config/database');

const UMBRAL_ENVIO_GRATIS = 1500;
const COSTO_ENVIO_ESTANDAR = 199;

const processCheckout = async (userId, shippingAddress) => {
    // 1. Extraemos el carrito actual del usuario
    const { data: cartItems, error: cartError } = await supabase
        .from('cart_items')
        .select('*, products(price, stock)')
        .eq('user_id', userId);

    if (cartError || !cartItems || cartItems.length === 0) {
        throw new Error('El carrito está vacío. No se puede procesar el pedido.');
    }

    // 2. Calculamos Subtotal, Envío y Total verificando stock en tiempo real
    let subtotal = 0;
    for (const item of cartItems) {
        if (item.products.stock < item.quantity) {
            throw new Error(`Stock insuficiente para el producto ID: ${item.product_id}`);
        }
        subtotal += (Number(item.products.price) || 0) * item.quantity;
    }

    const shippingCost = subtotal >= UMBRAL_ENVIO_GRATIS ? 0 : COSTO_ENVIO_ESTANDAR;
    const totalAmount = subtotal + shippingCost;

    // 3. Generamos la Orden (Cabecera) con el total unificado (subtotal + envío)
    const { data: order, error: orderError } = await supabase
        .from('orders')
        .insert([{ user_id: userId, total_amount: totalAmount, shipping_address: shippingAddress, status: 'pendiente' }])
        .select().single();

    if (orderError) throw new Error('Error al generar la orden de compra.');

    // 4. Generamos los Detalles del Pedido (Congelando el precio exacto)
    const orderItemsData = cartItems.map(item => ({
        order_id: order.id,
        product_id: item.product_id,
        quantity: item.quantity,
        price_at_purchase: item.products.price
    }));

    await supabase.from('order_items').insert(orderItemsData);

    // 5. Reducimos el Stock del inventario
    for (const item of cartItems) {
        const newStock = item.products.stock - item.quantity;
        await supabase.from('products').update({ stock: newStock }).eq('id', item.product_id);
    }

    // 6. Vaciamos el carrito del usuario
    await supabase.from('cart_items').delete().eq('user_id', userId);

    return { order, subtotal, shippingCost, totalAmount };
};

// Obtener pedidos del cliente
const getUserOrders = async (userId) => {
    const { data, error } = await supabase
        .from('orders')
        .select('id, status, total_amount, tracking_code, shipping_address, created_at, order_items(quantity, price_at_purchase, products(name)), payments(provider, status)')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

    if (!error) return Array.isArray(data) ? data : [];

    // Fallback seguro si PostgREST no expone la relación inversa de payments
    const { data: fallbackData, error: fallbackError } = await supabase
        .from('orders')
        .select('id, status, total_amount, tracking_code, shipping_address, created_at, order_items(quantity, price_at_purchase, products(name))')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

    if (fallbackError) throw new Error('Error al obtener el historial de pedidos.');
    return Array.isArray(fallbackData) ? fallbackData : [];
};

// Cancelar pedido pendiente del cliente y restaurar inventario
const cancelUserOrder = async (userId, orderId) => {
    const crearErrorRepo = (mensaje, statusCode = 400) => {
        const err = new Error(mensaje);
        err.statusCode = statusCode;
        return err;
    };

    const { data: existing, error: errFind } = await supabase
        .from('orders')
        .select('id, user_id, status, order_items(product_id, quantity)')
        .eq('id', orderId)
        .eq('user_id', userId)
        .maybeSingle();

    if (errFind || !existing) {
        throw crearErrorRepo('Pedido no encontrado.', 404);
    }

    const estadoActual = String(existing.status || '').toLowerCase().trim();
    if (estadoActual !== 'pendiente') {
        throw crearErrorRepo('Solo puedes cancelar pedidos en estado pendiente.', 400);
    }

    const { data: updated, error: errUpdate } = await supabase
        .from('orders')
        .update({ status: 'cancelado' })
        .eq('id', orderId)
        .eq('user_id', userId)
        .select()
        .single();

    if (errUpdate || !updated) {
        throw crearErrorRepo('No se pudo cancelar el pedido.', 400);
    }

    const items = Array.isArray(existing.order_items) ? existing.order_items : [];
    for (const item of items) {
        const qty = Math.max(0, Number(item?.quantity) || 0);
        if (!item?.product_id || qty <= 0) continue;

        const { data: prod } = await supabase
            .from('products')
            .select('stock')
            .eq('id', item.product_id)
            .maybeSingle();

        if (prod && prod.stock !== undefined && prod.stock !== null) {
            const restoredStock = Math.max(0, (Number(prod.stock) || 0) + qty);
            await supabase
                .from('products')
                .update({ stock: restoredStock })
                .eq('id', item.product_id);
        }
    }

    return updated;
};

// Obtener todos los pedidos para supervisión (Vendedor/Admin)
const getAllOrders = async () => {
    const { data, error } = await supabase
        .from('orders')
        .select('id, user_id, status, total_amount, tracking_code, created_at, users(first_name, last_name, email), order_items(quantity, price_at_purchase, products(name))')
        .order('created_at', { ascending: false });

    if (!error) return data || [];

    // Fallback seguro si el nombre de la relación de usuarios en PostgREST difiere
    const { data: fallbackData, error: fallbackError } = await supabase
        .from('orders')
        .select('id, user_id, status, total_amount, tracking_code, created_at, order_items(quantity, price_at_purchase, products(name))')
        .order('created_at', { ascending: false });

    if (fallbackError) throw new Error('Error al obtener la lista de pedidos.');
    return fallbackData || [];
};

// Actualizar el estado del pedido (Para Vendedores/Admins)
const updateOrderStatus = async (orderId, newStatus, trackingCode = null) => {
    const updateData = { status: newStatus };
    if (trackingCode) updateData.tracking_code = trackingCode;

    const { data, error } = await supabase
        .from('orders')
        .update(updateData)
        .eq('id', orderId)
        .select()
        .single();
    
    if (error) throw new Error('Error al actualizar el pedido.');
    return data;
};

module.exports = { processCheckout, getUserOrders, cancelUserOrder, getAllOrders, updateOrderStatus };