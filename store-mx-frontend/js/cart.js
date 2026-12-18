// Bike Store MX-frontend/js/cart.js
// Lógica del carrito: soporte para visitante (localStorage) y cliente autenticado (API), sincronización y resumen MXN.

document.addEventListener('DOMContentLoaded', () => {
    'use strict';

    const CLAVE_CARRITO_INVITADO = 'storemx_cart_guest';
    const UMBRAL_ENVIO_GRATIS = 1500;
    const COSTO_ENVIO_ESTANDAR = 199;

    const Auth = window.StoreMX?.Auth;
    const API = window.StoreMX?.API;
    const UI = window.StoreMX?.UI;

    const feedbackEl = document.getElementById('cart-feedback');
    const loadingEl = document.getElementById('cart-loading');
    const emptyEl = document.getElementById('cart-empty');
    const emptyMsgEl = document.getElementById('cart-empty-message');
    const layoutEl = document.getElementById('cart-layout');

    const itemsCountEl = document.getElementById('cart-items-count');
    const itemsListEl = document.getElementById('cart-items-list');
    const clearCartBtn = document.getElementById('btn-clear-cart');

    const subtotalEl = document.getElementById('cart-subtotal');
    const shippingEl = document.getElementById('cart-shipping');
    const totalEl = document.getElementById('cart-total');
    const shippingBarEl = document.getElementById('cart-shipping-bar');
    const shippingNoteEl = document.getElementById('cart-shipping-note');
    const actionBtn = document.getElementById('btn-cart-action');

    const clearModalBackdrop = document.getElementById('cart-clear-modal-backdrop');
    const clearModal = document.getElementById('cart-clear-modal');
    const cancelClearBtn = document.getElementById('btn-cancel-clear');
    const confirmClearBtn = document.getElementById('btn-confirm-clear');

    if (!itemsListEl || !API || !Auth) return;

    const formateadorPrecio = new Intl.NumberFormat('es-MX', {
        style: 'currency',
        currency: 'MXN'
    });

    let itemsActuales = [];
    let operacionEnCurso = false;
    let ultimoElementoEnfocado = null;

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

    const leerCarritoInvitado = () => {
        try {
            const raw = localStorage.getItem(CLAVE_CARRITO_INVITADO);
            const parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    };

    const guardarCarritoInvitado = (items) => {
        if (!items || items.length === 0) {
            localStorage.removeItem(CLAVE_CARRITO_INVITADO);
            return;
        }
        localStorage.setItem(CLAVE_CARRITO_INVITADO, JSON.stringify(items));
    };

    const esClienteAutenticado = () => {
        return Auth.estaAutenticado() && Auth.obtenerRolUsuario().id === 2;
    };

    const sincronizarCarritoInvitadoConServidor = async () => {
        const itemsInvitado = leerCarritoInvitado();
        if (itemsInvitado.length === 0) return;

        const resultados = await Promise.allSettled(
            itemsInvitado.map((item) => API.post('/cart/add', {
                productId: item.productId,
                quantity: Math.max(1, Number(item.quantity) || 1)
            }))
        );

        const fallidos = [];
        resultados.forEach((resultado, indice) => {
            if (resultado.status === 'rejected') {
                fallidos.push(itemsInvitado[indice]);
            }
        });

        guardarCarritoInvitado(fallidos);

        if (fallidos.length === 0) {
            notificar('Sincronizamos los productos de tu carrito con tu cuenta.', 'success');
        } else if (fallidos.length < itemsInvitado.length) {
            notificar('Algunos productos se sincronizaron; otros superaban el stock disponible.', 'info');
        } else {
            mostrarBanner(
                'No pudimos sincronizar los productos guardados como visitante por disponibilidad de stock.',
                'info'
            );
        }
    };

    const normalizarItemsServidor = (itemsServidor) => {
        return (Array.isArray(itemsServidor) ? itemsServidor : []).map((item) => {
            const prod = item.products || {};
            return {
                productId: item.product_id,
                name: prod.name || 'Producto Bike Store MX',
                price: Number(prod.price) || 0,
                stock: prod.stock !== undefined && prod.stock !== null ? Number(prod.stock) : null,
                image_url: prod.image_url || '',
                quantity: Math.max(1, Number(item.quantity) || 1)
            };
        });
    };

    const cargarCarritoInvitadoConPreciosVigentes = async () => {
        const itemsLocales = leerCarritoInvitado();
        if (itemsLocales.length === 0) return [];

        let mapaProductos = new Map();
        try {
            const res = await API.get('/products', { conAuth: false });
            const lista = Array.isArray(res?.data) ? res.data : [];
            lista.forEach((prod) => {
                mapaProductos.set(String(prod.id), prod);
            });
        } catch {
            // Si la API no responde, usamos los datos guardados en localStorage
        }

        const actualizados = itemsLocales.map((item) => {
            const vigente = mapaProductos.get(String(item.productId));
            const stockVigente = vigente && vigente.stock !== undefined
                ? Number(vigente.stock)
                : null;
            let cantidad = Math.max(1, Number(item.quantity) || 1);
            if (stockVigente !== null && stockVigente > 0) {
                cantidad = Math.min(stockVigente, cantidad);
            }

            return {
                productId: item.productId,
                name: vigente?.name || item.name || 'Producto Bike Store MX',
                price: vigente ? (Number(vigente.price) || 0) : (Number(item.price) || 0),
                stock: stockVigente,
                image_url: vigente?.image_url ?? item.image_url ?? '',
                brand: vigente?.brand || item.brand || '',
                quantity: cantidad
            };
        });

        guardarCarritoInvitado(actualizados);
        return actualizados;
    };

    const crearFallbackMedia = (item) => {
        const fallback = document.createElement('div');
        fallback.className = 'cart-item-fallback';
        fallback.textContent = item.brand || 'Bike Store MX';
        return fallback;
    };

    const actualizarResumen = (items) => {
        const totalPiezas = items.reduce((acc, item) => acc + item.quantity, 0);
        const subtotal = items.reduce((acc, item) => acc + (item.price * item.quantity), 0);
        const envio = subtotal === 0 || subtotal >= UMBRAL_ENVIO_GRATIS ? 0 : COSTO_ENVIO_ESTANDAR;
        const total = subtotal + envio;

        itemsCountEl.textContent = String(totalPiezas);
        subtotalEl.textContent = formateadorPrecio.format(subtotal);
        shippingEl.textContent = envio === 0 ? 'Gratis' : formateadorPrecio.format(envio);
        totalEl.textContent = formateadorPrecio.format(total);
        window.dispatchEvent(new CustomEvent('storemx:cart-updated', { detail: { cantidad: totalPiezas } }));

        if (shippingBarEl) {
            shippingBarEl.max = UMBRAL_ENVIO_GRATIS;
            shippingBarEl.value = Math.min(UMBRAL_ENVIO_GRATIS, Math.max(0, subtotal));
        }

        if (subtotal > 0 && subtotal < UMBRAL_ENVIO_GRATIS) {
            const faltante = formateadorPrecio.format(UMBRAL_ENVIO_GRATIS - subtotal);
            shippingNoteEl.textContent = `Te faltan ${faltante} para obtener envío gratuito (desde $1,500.00 MXN).`;
        } else {
            shippingNoteEl.textContent = 'Tu pedido califica para envío gratuito dentro de México.';
        }

        if (Auth.estaAutenticado()) {
            actionBtn.href = Auth.resolverRutaVista('checkout.html');
            actionBtn.textContent = 'Proceder al pago';
        } else {
            actionBtn.href = Auth.resolverRutaVista('login.html?redirect=cart.html');
            actionBtn.textContent = 'Iniciar sesión para finalizar compra';
        }
    };

    const crearFilaItem = (item) => {
        const row = document.createElement('article');
        row.className = 'cart-item';

        // Imagen
        const media = document.createElement('div');
        media.className = 'cart-item-media';
        if (UI && typeof UI.aplicarImagenSegura === 'function') {
            const img = document.createElement('img');
            img.className = 'cart-item-image';
            img.alt = item.name;
            img.loading = 'lazy';
            img.decoding = 'async';
            UI.aplicarImagenSegura(img, item.image_url, item.brand || 'bicicletas');
            media.appendChild(img);
        } else if (item.image_url && typeof item.image_url === 'string' && item.image_url.trim()) {
            const img = document.createElement('img');
            img.className = 'cart-item-image';
            img.src = item.image_url.trim();
            img.alt = item.name;
            img.loading = 'lazy';
            img.decoding = 'async';
            img.addEventListener('error', () => {
                img.replaceWith(crearFallbackMedia(item));
            });
            media.appendChild(img);
        } else {
            media.appendChild(crearFallbackMedia(item));
        }

        // Info
        const info = document.createElement('div');
        info.className = 'cart-item-info';

        const titleLink = document.createElement('a');
        titleLink.className = 'cart-item-title';
        titleLink.href = Auth.resolverRutaVista(`product.html?id=${encodeURIComponent(item.productId)}`);
        titleLink.textContent = item.name;

        const meta = document.createElement('span');
        meta.className = 'cart-item-meta';
        if (item.stock === 0) {
            meta.textContent = 'Sin stock disponible actualmente';
        } else if (item.stock !== null) {
            meta.textContent = `Stock disponible: ${item.stock}`;
        } else {
            meta.textContent = item.brand || 'Catálogo Bike Store MX';
        }

        const unitPrice = document.createElement('span');
        unitPrice.className = 'cart-item-unit-price';
        unitPrice.textContent = `${formateadorPrecio.format(item.price)} c/u`;

        info.append(titleLink, meta, unitPrice);

        // Controles
        const controls = document.createElement('div');
        controls.className = 'cart-item-controls';

        const subtotalItem = document.createElement('span');
        subtotalItem.className = 'cart-item-subtotal';
        subtotalItem.textContent = formateadorPrecio.format(item.price * item.quantity);

        const actions = document.createElement('div');
        actions.className = 'cart-item-actions';

        const stepper = document.createElement('div');
        stepper.className = 'quantity-stepper';

        const btnMinus = document.createElement('button');
        btnMinus.type = 'button';
        btnMinus.className = 'qty-btn';
        btnMinus.textContent = '−';
        btnMinus.setAttribute('aria-label', `Disminuir cantidad de ${item.name}`);
        btnMinus.disabled = operacionEnCurso || item.quantity <= 1;

        const qtyInput = document.createElement('input');
        qtyInput.type = 'number';
        qtyInput.className = 'qty-input';
        qtyInput.min = '1';
        if (item.stock !== null && item.stock > 0) {
            qtyInput.max = String(item.stock);
        }
        qtyInput.value = String(item.quantity);
        qtyInput.setAttribute('aria-label', `Cantidad de ${item.name}`);
        qtyInput.disabled = operacionEnCurso;

        const btnPlus = document.createElement('button');
        btnPlus.type = 'button';
        btnPlus.className = 'qty-btn';
        btnPlus.textContent = '+';
        btnPlus.setAttribute('aria-label', `Aumentar cantidad de ${item.name}`);
        btnPlus.disabled = operacionEnCurso || (item.stock !== null && item.quantity >= item.stock);

        btnMinus.addEventListener('click', () => actualizarCantidadItem(item, item.quantity - 1));
        btnPlus.addEventListener('click', () => actualizarCantidadItem(item, item.quantity + 1));
        qtyInput.addEventListener('change', () => {
            const valor = parseInt(qtyInput.value, 10);
            if (Number.isNaN(valor) || valor < 1) {
                qtyInput.value = String(item.quantity);
                return;
            }
            actualizarCantidadItem(item, valor);
        });

        stepper.append(btnMinus, qtyInput, btnPlus);

        const btnRemove = document.createElement('button');
        btnRemove.type = 'button';
        btnRemove.className = 'btn-cart-remove';
        btnRemove.textContent = 'Eliminar';
        btnRemove.setAttribute('aria-label', `Eliminar ${item.name} del carrito`);
        btnRemove.disabled = operacionEnCurso;
        btnRemove.addEventListener('click', () => eliminarItem(item));

        actions.append(stepper, btnRemove);
        controls.append(subtotalItem, actions);

        row.append(media, info, controls);
        return row;
    };

    const renderizarCarrito = () => {
        if (itemsActuales.length === 0) {
            layoutEl.hidden = true;
            emptyMsgEl.textContent = 'Explora nuestro catálogo para agregar bicicletas, refacciones o accesorios a tu pedido.';
            emptyEl.hidden = false;
            itemsListEl.replaceChildren();
            window.dispatchEvent(new CustomEvent('storemx:cart-updated', { detail: { cantidad: 0 } }));
            return;
        }

        emptyEl.hidden = true;
        layoutEl.hidden = false;
        clearCartBtn.disabled = operacionEnCurso;

        const fragmento = document.createDocumentFragment();
        itemsActuales.forEach((item) => {
            fragmento.appendChild(crearFilaItem(item));
        });
        itemsListEl.replaceChildren(fragmento);
        actualizarResumen(itemsActuales);
    };

    const actualizarCantidadItem = async (item, nuevaCantidad) => {
        if (operacionEnCurso) return;
        limpiarBanner();

        let cantidadObjetivo = Math.max(1, Number(nuevaCantidad) || 1);
        if (item.stock !== null && item.stock > 0 && cantidadObjetivo > item.stock) {
            cantidadObjetivo = item.stock;
            notificar(`Stock máximo disponible: ${item.stock} unidades.`, 'info');
        }

        if (cantidadObjetivo === item.quantity) {
            renderizarCarrito();
            return;
        }

        if (!Auth.estaAutenticado()) {
            const lista = leerCarritoInvitado();
            const encontrado = lista.find((x) => String(x.productId) === String(item.productId));
            if (encontrado) {
                encontrado.quantity = cantidadObjetivo;
                guardarCarritoInvitado(lista);
            }
            item.quantity = cantidadObjetivo;
            renderizarCarrito();
            return;
        }

        if (!esClienteAutenticado()) return;

        operacionEnCurso = true;
        renderizarCarrito();

        try {
            if (cantidadObjetivo > item.quantity) {
                await API.post('/cart/add', {
                    productId: item.productId,
                    quantity: cantidadObjetivo - item.quantity
                });
            } else {
                await API.delete(`/cart/remove/${encodeURIComponent(item.productId)}`);
                await API.post('/cart/add', {
                    productId: item.productId,
                    quantity: cantidadObjetivo
                });
            }
            await cargarCarrito(false);
        } catch (error) {
            mostrarBanner(error.message || 'No se pudo actualizar la cantidad.', 'error');
            await cargarCarrito(false);
        } finally {
            operacionEnCurso = false;
            renderizarCarrito();
        }
    };

    const eliminarItem = async (item) => {
        if (operacionEnCurso) return;
        limpiarBanner();

        if (!Auth.estaAutenticado()) {
            const filtrados = leerCarritoInvitado().filter(
                (x) => String(x.productId) !== String(item.productId)
            );
            guardarCarritoInvitado(filtrados);
            itemsActuales = itemsActuales.filter(
                (x) => String(x.productId) !== String(item.productId)
            );
            renderizarCarrito();
            notificar(`"${item.name}" eliminado del carrito.`, 'info');
            return;
        }

        if (!esClienteAutenticado()) return;

        operacionEnCurso = true;
        renderizarCarrito();

        try {
            await API.delete(`/cart/remove/${encodeURIComponent(item.productId)}`);
            notificar(`"${item.name}" eliminado del carrito.`, 'info');
            await cargarCarrito(false);
        } catch (error) {
            mostrarBanner(error.message || 'No se pudo eliminar el producto.', 'error');
        } finally {
            operacionEnCurso = false;
            renderizarCarrito();
        }
    };

    const vaciarCarrito = async () => {
        if (operacionEnCurso) return;
        limpiarBanner();

        if (!Auth.estaAutenticado()) {
            guardarCarritoInvitado([]);
            itemsActuales = [];
            renderizarCarrito();
            cerrarModalConfirmacion();
            notificar('Carrito vaciado correctamente.', 'info');
            return;
        }

        if (!esClienteAutenticado()) return;

        operacionEnCurso = true;
        confirmClearBtn.disabled = true;
        confirmClearBtn.textContent = 'Vaciando...';

        try {
            await Promise.all(
                itemsActuales.map((item) => API.delete(`/cart/remove/${encodeURIComponent(item.productId)}`))
            );
            itemsActuales = [];
            renderizarCarrito();
            notificar('Carrito vaciado correctamente.', 'info');
        } catch (error) {
            mostrarBanner(error.message || 'No se pudo vaciar el carrito por completo.', 'error');
            await cargarCarrito(false);
        } finally {
            operacionEnCurso = false;
            confirmClearBtn.disabled = false;
            confirmClearBtn.textContent = 'Sí, vaciar carrito';
            cerrarModalConfirmacion();
        }
    };

    const abrirModalConfirmacion = () => {
        if (itemsActuales.length === 0 || operacionEnCurso) return;
        ultimoElementoEnfocado = document.activeElement;
        clearModalBackdrop.hidden = false;
        document.body.classList.add('modal-open');
        clearModal.focus();
    };

    const cerrarModalConfirmacion = () => {
        if (clearModalBackdrop.hidden) return;
        clearModalBackdrop.hidden = true;
        document.body.classList.remove('modal-open');
        if (ultimoElementoEnfocado && typeof ultimoElementoEnfocado.focus === 'function') {
            ultimoElementoEnfocado.focus();
        }
        ultimoElementoEnfocado = null;
    };

    const cargarCarrito = async (mostrarLoader = true) => {
        if (mostrarLoader) {
            loadingEl.hidden = false;
            layoutEl.hidden = true;
            emptyEl.hidden = true;
        }
        limpiarBanner();

        try {
            if (!Auth.estaAutenticado()) {
                itemsActuales = await cargarCarritoInvitadoConPreciosVigentes();
                renderizarCarrito();
                return;
            }

            if (!esClienteAutenticado()) {
                itemsActuales = [];
                layoutEl.hidden = true;
                emptyMsgEl.textContent = 'El carrito de compras está disponible únicamente para cuentas con rol de cliente.';
                emptyEl.hidden = false;
                mostrarBanner('Iniciaste sesión con un rol administrativo/vendedor. Usa una cuenta de cliente para comprar.', 'info');
                return;
            }

            await sincronizarCarritoInvitadoConServidor();
            const res = await API.get('/cart');
            itemsActuales = normalizarItemsServidor(res?.data?.items);
            renderizarCarrito();
        } catch (error) {
            itemsActuales = [];
            layoutEl.hidden = true;
            emptyEl.hidden = false;
            const mensaje = error instanceof TypeError
                ? 'Error de conexión con el servidor. Verifica que la API esté activa en el puerto 3000.'
                : (error.message || 'No se pudo cargar tu carrito.');
            mostrarBanner(mensaje, 'error');
        } finally {
            if (mostrarLoader) {
                loadingEl.hidden = true;
            }
        }
    };

    clearCartBtn.addEventListener('click', abrirModalConfirmacion);
    cancelClearBtn.addEventListener('click', cerrarModalConfirmacion);
    confirmClearBtn.addEventListener('click', vaciarCarrito);

    clearModalBackdrop.addEventListener('click', (event) => {
        if (event.target === clearModalBackdrop) {
            cerrarModalConfirmacion();
        }
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && !clearModalBackdrop.hidden) {
            cerrarModalConfirmacion();
        }
    });

    window.addEventListener('storemx:session-changed', (event) => {
        if (event?.detail?.redirigiendo) return;
        cargarCarrito(true);
    });

    cargarCarrito(true);
});
