// Bike Store MX-frontend/js/checkout.js
// Lógica de checkout: protección de ruta (cliente), resumen de carrito, validación de envío y pasarela de pago.

document.addEventListener('DOMContentLoaded', () => {
    'use strict';

    const CLAVE_CARRITO_INVITADO = 'storemx_cart_guest';
    const UMBRAL_ENVIO_GRATIS = 1500;
    const COSTO_ENVIO_ESTANDAR = 199;

    const NOMBRES_PASARELA = {
        stripe: 'Stripe',
        mercadopago: 'Mercado Pago',
        paypal: 'PayPal'
    };

    const Auth = window.StoreMX?.Auth;
    const API = window.StoreMX?.API;
    const UI = window.StoreMX?.UI;

    if (!Auth || !API) return;

    // Protección de ruta: solo clientes autenticados (role_id === 2)
    if (!Auth.estaAutenticado() || Auth.obtenerRolUsuario().id !== 2) {
        window.location.replace(Auth.resolverRutaVista('login.html?redirect=checkout.html'));
        return;
    }

    const feedbackEl = document.getElementById('checkout-feedback');
    const loadingEl = document.getElementById('checkout-loading');
    const emptyEl = document.getElementById('checkout-empty');
    const stepperEl = document.getElementById('checkout-stepper');
    const layoutEl = document.getElementById('checkout-layout');
    const formEl = document.getElementById('checkout-form');
    const submitBtn = document.getElementById('btn-checkout-submit');

    const summaryItemsEl = document.getElementById('checkout-summary-items');
    const subtotalEl = document.getElementById('checkout-subtotal');
    const shippingEl = document.getElementById('checkout-shipping');
    const totalEl = document.getElementById('checkout-total');
    const shippingNoteEl = document.getElementById('checkout-shipping-note');
    const mobileItemsCountEl = document.getElementById('checkout-mobile-items-count');
    const mobileSubtotalEl = document.getElementById('checkout-mobile-subtotal');
    const mobileShippingEl = document.getElementById('checkout-mobile-shipping');
    const mobileTotalEl = document.getElementById('checkout-mobile-total');

    const successCardEl = document.getElementById('checkout-success-card');
    const successMsgEl = document.getElementById('checkout-success-message');
    const successDetailsEl = document.getElementById('checkout-success-details');

    const streetInput = document.getElementById('ship-street');
    const numberInput = document.getElementById('ship-number');
    const neighborhoodInput = document.getElementById('ship-neighborhood');
    const zipInput = document.getElementById('ship-zip');
    const cityInput = document.getElementById('ship-city');
    const stateInput = document.getElementById('ship-state');
    const phoneInput = document.getElementById('ship-phone');
    const notesInput = document.getElementById('ship-notes');

    const formateadorPrecio = new Intl.NumberFormat('es-MX', {
        style: 'currency',
        currency: 'MXN'
    });

    let itemsActuales = [];
    let procesandoCompra = false;

    const configuracionCampos = [
        {
            campo: streetInput,
            error: document.getElementById('ship-street-error'),
            validar: (v) => {
                if (!v) return 'Ingresa la calle.';
                if (v.length < 3) return 'La calle debe tener al menos 3 caracteres.';
                return '';
            }
        },
        {
            campo: numberInput,
            error: document.getElementById('ship-number-error'),
            validar: (v) => v ? '' : 'Ingresa el número exterior o interior.'
        },
        {
            campo: neighborhoodInput,
            error: document.getElementById('ship-neighborhood-error'),
            validar: (v) => {
                if (!v) return 'Ingresa la colonia.';
                if (v.length < 2) return 'La colonia debe tener al menos 2 caracteres.';
                return '';
            }
        },
        {
            campo: zipInput,
            error: document.getElementById('ship-zip-error'),
            validar: (v) => {
                if (!v) return 'Ingresa el código postal.';
                if (!/^\d{5}$/.test(v)) return 'El código postal debe tener 5 dígitos numéricos.';
                return '';
            }
        },
        {
            campo: cityInput,
            error: document.getElementById('ship-city-error'),
            validar: (v) => {
                if (!v) return 'Ingresa la ciudad o alcaldía.';
                if (v.length < 2) return 'La ciudad debe tener al menos 2 caracteres.';
                return '';
            }
        },
        {
            campo: stateInput,
            error: document.getElementById('ship-state-error'),
            validar: (v) => {
                if (!v) return 'Ingresa el estado.';
                if (v.length < 2) return 'El estado debe tener al menos 2 caracteres.';
                return '';
            }
        },
        {
            campo: phoneInput,
            error: document.getElementById('ship-phone-error'),
            validar: (v) => {
                if (!v) return 'Ingresa un teléfono de contacto.';
                const soloDigitos = v.replace(/\D/g, '');
                if (soloDigitos.length < 10 || soloDigitos.length > 15) {
                    return 'Ingresa un teléfono válido de al menos 10 dígitos.';
                }
                return '';
            }
        }
    ];

    const notificar = (mensaje, tipo = 'info') => {
        if (UI && typeof UI.mostrarToast === 'function') {
            UI.mostrarToast(mensaje, tipo);
        }
    };

    const limpiarBanner = () => {
        feedbackEl.className = 'alert-banner';
        feedbackEl.replaceChildren();
        feedbackEl.setAttribute('role', 'status');
    };

    const mostrarBanner = (mensaje, tipo = 'info') => {
        feedbackEl.className = `alert-banner is-visible alert-${tipo}`;
        feedbackEl.setAttribute('role', tipo === 'error' ? 'alert' : 'status');
        feedbackEl.textContent = mensaje;
    };

    const limpiarErrorCampo = (cfg) => {
        cfg.campo.classList.remove('is-invalid');
        cfg.campo.removeAttribute('aria-invalid');
        cfg.error.textContent = '';
    };

    const validarCampo = (cfg) => {
        const valor = cfg.campo.value.trim();
        const mensaje = cfg.validar(valor);
        limpiarErrorCampo(cfg);
        if (mensaje) {
            cfg.campo.classList.add('is-invalid');
            cfg.campo.setAttribute('aria-invalid', 'true');
            cfg.error.textContent = mensaje;
            return false;
        }
        return true;
    };

    const establecerCargaBoton = (cargando) => {
        procesandoCompra = cargando;
        if (!submitBtn.dataset.textoOriginal) {
            submitBtn.dataset.textoOriginal = submitBtn.textContent;
        }
        submitBtn.disabled = cargando;

        if (cargando) {
            const spinner = document.createElement('span');
            spinner.className = 'spinner';
            spinner.setAttribute('aria-hidden', 'true');
            submitBtn.replaceChildren(spinner, document.createTextNode('Procesando pedido...'));
        } else {
            submitBtn.textContent = submitBtn.dataset.textoOriginal;
        }
    };

    const sincronizarInvitadoSiExiste = async () => {
        let itemsInvitado = [];
        try {
            const raw = localStorage.getItem(CLAVE_CARRITO_INVITADO);
            const parsed = raw ? JSON.parse(raw) : [];
            itemsInvitado = Array.isArray(parsed) ? parsed : [];
        } catch {
            itemsInvitado = [];
        }

        if (itemsInvitado.length === 0) return;

        const resultados = await Promise.allSettled(
            itemsInvitado.map((item) => API.post('/cart/add', {
                productId: item.productId,
                quantity: Math.max(1, Number(item.quantity) || 1)
            }))
        );

        const fallidos = itemsInvitado.filter((_, idx) => resultados[idx].status === 'rejected');
        if (fallidos.length === 0) {
            localStorage.removeItem(CLAVE_CARRITO_INVITADO);
        } else {
            localStorage.setItem(CLAVE_CARRITO_INVITADO, JSON.stringify(fallidos));
        }
    };

    const renderizarResumen = (items) => {
        const fragmento = document.createDocumentFragment();
        let subtotal = 0;
        let totalPiezas = 0;

        items.forEach((item) => {
            const prod = item.products || {};
            const precioUnitario = Number(prod.price) || 0;
            const cantidad = Math.max(1, Number(item.quantity) || 1);
            const totalLinea = precioUnitario * cantidad;
            subtotal += totalLinea;
            totalPiezas += cantidad;

            const li = document.createElement('li');
            li.className = 'checkout-summary-item';

            const left = document.createElement('div');
            const nameSpan = document.createElement('span');
            nameSpan.className = 'checkout-summary-item-name';
            nameSpan.textContent = prod.name || 'Producto Bike Store MX';

            const qtySpan = document.createElement('span');
            qtySpan.className = 'checkout-summary-item-qty';
            qtySpan.textContent = `Cantidad: ${cantidad} × ${formateadorPrecio.format(precioUnitario)}`;

            left.append(nameSpan, qtySpan);

            const priceSpan = document.createElement('span');
            priceSpan.className = 'checkout-summary-item-price';
            priceSpan.textContent = formateadorPrecio.format(totalLinea);

            li.append(left, priceSpan);
            fragmento.appendChild(li);
        });

        const envio = subtotal >= UMBRAL_ENVIO_GRATIS ? 0 : COSTO_ENVIO_ESTANDAR;
        const total = subtotal + envio;

        summaryItemsEl.replaceChildren(fragmento);
        subtotalEl.textContent = formateadorPrecio.format(subtotal);
        shippingEl.textContent = envio === 0 ? 'Gratis' : formateadorPrecio.format(envio);
        totalEl.textContent = formateadorPrecio.format(total);

        if (mobileItemsCountEl) {
            mobileItemsCountEl.textContent = `${totalPiezas} ${totalPiezas === 1 ? 'artículo' : 'artículos'}`;
        }
        if (mobileSubtotalEl) mobileSubtotalEl.textContent = formateadorPrecio.format(subtotal);
        if (mobileShippingEl) mobileShippingEl.textContent = envio === 0 ? 'Gratis' : formateadorPrecio.format(envio);
        if (mobileTotalEl) mobileTotalEl.textContent = formateadorPrecio.format(total);

        if (subtotal < UMBRAL_ENVIO_GRATIS) {
            shippingNoteEl.textContent = 'Incluye envío estándar estimado ($199.00 MXN).';
        } else {
            shippingNoteEl.textContent = 'Tu pedido incluye envío gratuito dentro de México.';
        }
    };

    const crearDetalleConfirmacion = (etiqueta, valor) => {
        const div = document.createElement('div');
        div.className = 'checkout-detail-item';

        const label = document.createElement('span');
        label.className = 'checkout-detail-label';
        label.textContent = etiqueta;

        const val = document.createElement('span');
        val.textContent = valor;

        div.append(label, val);
        return div;
    };

    const actualizarStepper = (pasoActivo) => {
        if (!stepperEl) return;
        const pasos = Array.from(stepperEl.querySelectorAll('.checkout-step'));
        pasos.forEach((stepEl) => {
            const num = Number(stepEl.dataset.step) || 1;
            stepEl.classList.toggle('is-active', num === pasoActivo);
            stepEl.classList.toggle('is-done', num < pasoActivo);
        });
    };

    const mostrarConfirmacion = ({ order, subtotal, shippingCost, provider, paymentReference, shippingAddress, errorPago }) => {
        layoutEl.hidden = true;
        emptyEl.hidden = true;
        successCardEl.hidden = false;
        actualizarStepper(3);

        if (errorPago) {
            successMsgEl.textContent =
                `Tu pedido fue registrado, pero ocurrió un detalle al iniciar la pasarela de pago: ${errorPago}. Puedes darle seguimiento en Mis pedidos.`;
        } else {
            successMsgEl.textContent =
                'Tu pedido fue generado y la intención de pago quedó registrada correctamente.';
        }

        const direccionTexto = `${shippingAddress.calle} ${shippingAddress.numero}, Col. ${shippingAddress.colonia}, ${shippingAddress.ciudad}, ${shippingAddress.estado}, CP ${shippingAddress.cp}`;
        const totalOrden = Number(order.total_amount) || 0;
        const envioTexto = Number(shippingCost) === 0
            ? 'Gratis'
            : formateadorPrecio.format(Number(shippingCost) || 0);

        const detalles = [
            crearDetalleConfirmacion('Número de pedido', `#${order.id}`),
            crearDetalleConfirmacion('Estado del pedido', order.status || 'pendiente'),
            crearDetalleConfirmacion('Pasarela seleccionada', NOMBRES_PASARELA[provider] || provider),
            crearDetalleConfirmacion('Subtotal productos', formateadorPrecio.format(Number(subtotal) || totalOrden)),
            crearDetalleConfirmacion('Costo de envío', envioTexto),
            crearDetalleConfirmacion('Total del pedido', `${formateadorPrecio.format(totalOrden)} MXN`),
            crearDetalleConfirmacion('Folio de pago', paymentReference || 'Registrado en tu pedido'),
            crearDetalleConfirmacion('Dirección de entrega', direccionTexto)
        ];

        successDetailsEl.replaceChildren(...detalles);
    };

    const cargarCheckout = async () => {
        loadingEl.hidden = false;
        layoutEl.hidden = true;
        emptyEl.hidden = true;
        limpiarBanner();

        try {
            await sincronizarInvitadoSiExiste();
            const res = await API.get('/cart');
            itemsActuales = Array.isArray(res?.data?.items) ? res.data.items : [];

            if (itemsActuales.length === 0) {
                emptyEl.hidden = false;
                actualizarStepper(1);
                return;
            }

            renderizarResumen(itemsActuales);
            actualizarStepper(1);
            layoutEl.hidden = false;
        } catch (error) {
            const mensaje = error instanceof TypeError
                ? 'Error de conexión con el servidor. Verifica que la API esté activa en el puerto 3000.'
                : (error.message || 'No se pudo cargar tu carrito para checkout.');
            mostrarBanner(mensaje, 'error');
        } finally {
            loadingEl.hidden = true;
        }
    };

    // Validación reactiva en campos
    configuracionCampos.forEach((cfg) => {
        cfg.campo.addEventListener('input', () => {
            limpiarErrorCampo(cfg);
            limpiarBanner();
        });
        cfg.campo.addEventListener('blur', () => {
            validarCampo(cfg);
        });
    });

    // Envío de checkout y generación de intención de pago
    formEl.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (procesandoCompra) return;
        limpiarBanner();

        const invalidos = configuracionCampos.filter((cfg) => !validarCampo(cfg));
        if (invalidos.length > 0) {
            mostrarBanner('Revisa los campos de dirección marcados antes de continuar.', 'error');
            invalidos[0].campo.focus();
            return;
        }

        const providerInput = formEl.querySelector('input[name="provider"]:checked');
        const provider = providerInput ? providerInput.value : 'stripe';

        const shippingAddress = {
            calle: streetInput.value.trim(),
            numero: numberInput.value.trim(),
            colonia: neighborhoodInput.value.trim(),
            ciudad: cityInput.value.trim(),
            estado: stateInput.value.trim(),
            cp: zipInput.value.trim(),
            telefono: phoneInput.value.trim(),
            notas: notesInput.value.trim()
        };

        establecerCargaBoton(true);
        let ordenCreada = null;
        actualizarStepper(2);

        try {
            const resOrden = await API.post('/orders/checkout', { shippingAddress });
            ordenCreada = resOrden?.data?.order;
            const subtotalOrden = resOrden?.data?.subtotal ?? ordenCreada?.total_amount;
            const envioOrden = resOrden?.data?.shippingCost ?? 0;
            if (!ordenCreada?.id) {
                throw new Error('No se recibió el identificador del pedido generado.');
            }

            window.dispatchEvent(new CustomEvent('storemx:cart-updated', { detail: { cantidad: 0 } }));

            try {
                const resPago = await API.post('/payments/intent', {
                    orderId: ordenCreada.id,
                    provider
                });

                notificar('¡Pedido confirmado! Intención de pago generada.', 'success');
                mostrarConfirmacion({
                    order: ordenCreada,
                    subtotal: subtotalOrden,
                    shippingCost: envioOrden,
                    provider,
                    paymentReference: resPago?.data?.paymentReference || resPago?.data?.transactionId,
                    shippingAddress
                });
            } catch (errorPago) {
                notificar('Pedido creado, pero falló la pasarela de pago.', 'info');
                mostrarConfirmacion({
                    order: ordenCreada,
                    subtotal: subtotalOrden,
                    shippingCost: envioOrden,
                    provider,
                    paymentReference: null,
                    shippingAddress,
                    errorPago: errorPago.message || 'Error en pasarela'
                });
            }
        } catch (error) {
            const mensaje = error instanceof TypeError
                ? 'Error de conexión con el servidor. Verifica que la API esté activa.'
                : (error.message || 'No se pudo procesar tu compra.');
            mostrarBanner(mensaje, 'error');
            notificar(mensaje, 'error');
        } finally {
            establecerCargaBoton(false);
        }
    });

    window.addEventListener('storemx:session-changed', (event) => {
        if (event?.detail?.redirigiendo) return;
        if (!Auth.estaAutenticado() || Auth.obtenerRolUsuario().id !== 2) {
            window.location.replace(Auth.resolverRutaVista('login.html?redirect=checkout.html'));
        }
    });

    cargarCheckout();
});
