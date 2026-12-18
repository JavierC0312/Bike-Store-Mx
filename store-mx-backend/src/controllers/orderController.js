// src/controllers/orderController.js
const orderService = require('../services/orderService');

const createOrder = async (req, res) => {
    try {
        const { shippingAddress } = req.body;
        
        // El userId viene de nuestro token seguro (Middleware)
        const result = await orderService.checkoutCart(req.user.id, shippingAddress);

        res.status(201).json({
            status: 'success',
            message: 'Pedido generado con éxito. Listo para procesar el pago.',
            data: result
        });
    } catch (error) {
        res.status(400).json({ status: 'error', message: error.message });
    }
};

const getMyOrders = async (req, res) => {
    try {
        const orders = await orderService.fetchMyOrders(req.user.id);
        res.status(200).json({ status: 'success', data: orders });
    } catch (error) {
        res.status(400).json({ status: 'error', message: error.message });
    }
};

const getAllOrders = async (req, res) => {
    try {
        const orders = await orderService.fetchAllOrders();
        res.status(200).json({ status: 'success', data: orders });
    } catch (error) {
        res.status(400).json({ status: 'error', message: error.message });
    }
};

const updateStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status, trackingCode } = req.body;
        const updatedOrder = await orderService.changeOrderStatus(id, status, trackingCode);
        res.status(200).json({ status: 'success', message: 'Pedido actualizado.', data: updatedOrder });
    } catch (error) {
        res.status(400).json({ status: 'error', message: error.message });
    }
};

const cancelOrder = async (req, res) => {
    try {
        const { id } = req.params;
        const updated = await orderService.cancelMyOrder(req.user.id, id);
        res.status(200).json({ status: 'success', message: 'Pedido cancelado correctamente.', data: updated });
    } catch (error) {
        res.status(error.statusCode || 400).json({ status: 'error', message: error.message });
    }
};

module.exports = { createOrder, getMyOrders, getAllOrders, updateStatus, cancelOrder };