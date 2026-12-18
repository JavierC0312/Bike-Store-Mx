// src/services/paymentService.js
const supabase = require('../config/database');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY || 'sk_test_dummy');

const createPaymentIntent = async (userId, orderId, provider) => {
    // 1. Validamos el pedido
    const { data: order, error } = await supabase
        .from('orders')
        .select('*')
        .eq('id', orderId)
        .eq('user_id', userId)
        .single();

    if (error || !order) throw new Error('Pedido no encontrado o no autorizado.');
    if (order.status !== 'pendiente') throw new Error('Este pedido ya fue pagado o procesado.');

    let clientSecret = null;
    let externalTransactionId = null;

    // 2. Patrón Fachada con Modo Simulación
    switch (provider.toLowerCase()) {
        case 'stripe':
            // Si la llave es la de prueba que pusimos en el .env, activamos el SIMULADOR
            if (!process.env.STRIPE_SECRET_KEY || process.env.STRIPE_SECRET_KEY.includes('tu_llave')) {
                console.log("⚠️ MODO SIMULACIÓN: Generando pago de Stripe ficticio...");
                clientSecret = "pi_simulado_secret_" + Date.now();
                externalTransactionId = "STRIPE-SIM-" + Date.now();
            } else {
                // Lógica real para producción
                const paymentIntent = await stripe.paymentIntents.create({
                    amount: Math.round(order.total_amount * 100),
                    currency: 'mxn',
                    metadata: { order_id: order.id }
                });
                clientSecret = paymentIntent.client_secret;
                externalTransactionId = paymentIntent.id;
            }
            break;

        case 'mercadopago':
            clientSecret = "URL_DE_PAGO_MERCADOPAGO_SIMULADA";
            externalTransactionId = "MP-SIM-" + Date.now();
            break;

        case 'paypal':
            clientSecret = "URL_DE_APROBACION_PAYPAL_SIMULADA";
            externalTransactionId = "PYPL-SIM-" + Date.now();
            break;

        default:
            throw new Error('Proveedor de pago no soportado. Elige stripe, paypal o mercadopago.');
    }

    // 3. Evitamos duplicados: actualizamos si ya existe un intento pendiente para este pedido
    const { data: existingPending } = await supabase
        .from('payments')
        .select('id')
        .eq('order_id', order.id)
        .eq('status', 'pendiente')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

    if (existingPending?.id) {
        await supabase
            .from('payments')
            .update({
                provider: provider.toLowerCase(),
                transaction_id: externalTransactionId,
                amount: order.total_amount
            })
            .eq('id', existingPending.id);
    } else {
        await supabase.from('payments').insert([{
            order_id: order.id,
            provider: provider.toLowerCase(),
            transaction_id: externalTransactionId,
            amount: order.total_amount,
            status: 'pendiente'
        }]);
    }

    return {
        provider: provider.toLowerCase(),
        orderId: order.id,
        transactionId: externalTransactionId,
        paymentReference: externalTransactionId,
        amount: order.total_amount,
        status: 'pendiente',
        clientSecret
    };
};

const confirmPaymentSuccess = async (transactionId) => {
    const { data: payment } = await supabase
        .from('payments')
        .update({ status: 'completado' })
        .eq('transaction_id', transactionId)
        .select()
        .single();

    if (payment) {
        await supabase.from('orders').update({ status: 'confirmado' }).eq('id', payment.order_id);
    }
    return true;
};

module.exports = { createPaymentIntent, confirmPaymentSuccess };