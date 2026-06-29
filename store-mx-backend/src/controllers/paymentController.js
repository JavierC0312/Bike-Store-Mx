// src/controllers/paymentController.js
const paymentService = require('../services/paymentService');

const generateIntent = async (req, res) => {
    try {
        const { orderId, provider } = req.body;
        
        // Ejecutamos la pasarela
        const result = await paymentService.createPaymentIntent(req.user.id, orderId, provider);
        
        res.status(200).json({
            status: 'success',
            message: `Intención de pago generada con ${provider}.`,
            data: result
        });
    } catch (error) {
        res.status(400).json({ status: 'error', message: error.message });
    }
};

// Simulador de Webhook para hacer pruebas locales sin necesidad de exponer puertos
const simulateWebhook = async (req, res) => {
    try {
        const { transactionId } = req.body;
        await paymentService.confirmPaymentSuccess(transactionId);
        
        res.status(200).json({ 
            status: 'success', 
            message: 'Webhook recibido. Pago confirmado y pedido actualizado a "confirmado".' 
        });
    } catch (error) {
        res.status(400).json({ status: 'error', message: error.message });
    }
};

module.exports = { generateIntent, simulateWebhook };