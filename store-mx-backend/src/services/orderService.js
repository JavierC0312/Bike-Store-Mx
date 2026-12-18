// src/services/orderService.js
const orderRepository = require('../repositories/orderRepository');

const checkoutCart = async (userId, shippingAddress) => {
    // Validamos que la dirección tenga la estructura mínima esperada
    if (!shippingAddress || !shippingAddress.calle || !shippingAddress.ciudad || !shippingAddress.cp) {
        throw new Error('La dirección de envío está incompleta (requiere calle, ciudad y cp).');
    }

    // Procesamos toda la transacción
    return await orderRepository.processCheckout(userId, shippingAddress);
};

const fetchMyOrders = async (userId) => {
    return await orderRepository.getUserOrders(userId);
};

const fetchAllOrders = async () => {
    return await orderRepository.getAllOrders();
};

const changeOrderStatus = async (orderId, newStatus, trackingCode) => {
    const validStatuses = ['pendiente', 'confirmado', 'preparacion', 'enviado', 'entregado', 'cancelado'];
    if (!validStatuses.includes(newStatus)) {
        throw new Error('Estado de pedido inválido.');
    }
    return await orderRepository.updateOrderStatus(orderId, newStatus, trackingCode);
};

const cancelMyOrder = async (userId, orderId) => {
    return await orderRepository.cancelUserOrder(userId, orderId);
};

module.exports = { checkoutCart, fetchMyOrders, fetchAllOrders, changeOrderStatus, cancelMyOrder };