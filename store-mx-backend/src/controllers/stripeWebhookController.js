const Stripe = require('stripe');

const stripe = Stripe(process.env.STRIPE_SECRET_KEY);

const handleStripeWebhook = async (req, res) => {
    const signature = req.headers['stripe-signature'];

    let event;

    try {
        event = stripe.webhooks.constructEvent(
            req.body,
            signature,
            process.env.STRIPE_WEBHOOK_SECRET
        );
    } catch (error) {
        console.error('❌ Error verificando webhook:', error.message);

        return res.status(400).send(
            `Webhook Error: ${error.message}`
        );
    }

    try {

        switch (event.type) {

            case 'checkout.session.completed':

                const session = event.data.object;

                console.log('✅ Pago completado');
                console.log('Session ID:', session.id);

                // Aquí actualizas el pedido en tu BD
                // await orderService.markAsPaid(session.metadata.orderId);

                break;

            case 'payment_intent.succeeded':

                console.log('✅ Payment Intent exitoso');

                break;

            case 'payment_intent.payment_failed':

                console.log('❌ Pago fallido');

                break;

            default:

                console.log(`Evento no manejado: ${event.type}`);

                break;
        }

        res.status(200).json({
            received: true
        });

    } catch (error) {

        console.error(error);

        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

module.exports = {
    handleStripeWebhook
};