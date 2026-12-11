// store-mx-frontend/js/product.js
// Lógica de detalle de producto: consulta por ID, selector de cantidad, carrito, favoritos y reseñas.

document.addEventListener('DOMContentLoaded', () => {
    'use strict';

    const CLAVE_CARRITO_INVITADO = 'storemx_cart_guest';
    const PREFIJO_RESENAS_LOCAL = 'storemx_product_reviews_';
    const Auth = window.StoreMX?.Auth;
    const API = window.StoreMX?.API;
    const UI = window.StoreMX?.UI;

    const feedbackEl = document.getElementById('product-feedback');
    const loadingEl = document.getElementById('product-loading');
    const notFoundEl = document.getElementById('product-not-found');
    const notFoundMsgEl = document.getElementById('product-not-found-message');
    const detailCardEl = document.getElementById('product-detail-card');

    const mediaEl = document.getElementById('product-media');
    const categoryEl = document.getElementById('product-category');
    const stockBadgeEl = document.getElementById('product-stock-badge');
    const brandEl = document.getElementById('product-brand');
    const titleEl = document.getElementById('product-title');
    const priceEl = document.getElementById('product-price');
    const stockTextEl = document.getElementById('product-stock-text');
    const descriptionEl = document.getElementById('product-description');
    const specsEl = document.getElementById('product-specs');

    const qtyDecreaseBtn = document.getElementById('qty-decrease');
    const qtyInput = document.getElementById('product-quantity');
    const qtyIncreaseBtn = document.getElementById('qty-increase');
    const addToCartBtn = document.getElementById('btn-add-to-cart');
    const toggleFavBtn = document.getElementById('btn-toggle-favorite');

    const reviewsSectionEl = document.getElementById('product-reviews-section');
    const reviewsCountEl = document.getElementById('reviews-count');
    const reviewsListEl = document.getElementById('reviews-list');
    const reviewAuthNoticeEl = document.getElementById('review-auth-notice');
    const reviewFormEl = document.getElementById('review-form');
    const reviewFeedbackEl = document.getElementById('review-feedback');
    const reviewRatingEl = document.getElementById('review-rating');
    const reviewCommentEl = document.getElementById('review-comment');
    const submitReviewBtn = document.getElementById('btn-submit-review');

    if (!detailCardEl || !API || !Auth) return;

    const formateadorPrecio = new Intl.NumberFormat('es-MX', {
        style: 'currency',
        currency: 'MXN'
    });

    const paramsUrl = new URLSearchParams(window.location.search);
    const productId = (paramsUrl.get('id') || '').trim();

    let productoActual = null;
    let esFavorito = false;
    let resenasActuales = [];

    const obtenerUrlLoginRetorno = () => {
        const destinoActual = productId
            ? `product.html?id=${encodeURIComponent(productId)}`
            : 'catalog.html';
        return Auth.resolverRutaVista(`login.html?redirect=${encodeURIComponent(destinoActual)}`);
    };

    const notificar = (mensaje, tipo = 'info') => {
        if (UI && typeof UI.mostrarToast === 'function') {
            UI.mostrarToast(mensaje, tipo);
        }
    };

    const mostrarBanner = (contenedor, mensaje, tipo = 'info', conEnlaceLogin = false) => {
        contenedor.className = `alert-banner is-visible alert-${tipo}`;
        contenedor.setAttribute('role', tipo === 'error' ? 'alert' : 'status');
        contenedor.replaceChildren(document.createTextNode(mensaje));

        if (conEnlaceLogin) {
            const link = document.createElement('a');
            link.className = 'catalog-feedback-link';
            link.href = obtenerUrlLoginRetorno();
            link.textContent = 'Iniciar sesión';
            contenedor.appendChild(link);
        }
    };

    const limpiarBanner = (contenedor) => {
        contenedor.className = 'alert-banner';
        contenedor.replaceChildren();
        contenedor.setAttribute('role', 'status');
    };

    const crearFallbackImagen = (producto) => {
        const fallback = document.createElement('div');
        fallback.className = 'product-card-fallback';

        const marca = document.createElement('span');
        marca.className = 'product-card-fallback-brand';
        marca.textContent = producto.brand || 'Store MX';

        const titulo = document.createElement('span');
        titulo.className = 'product-card-fallback-title';
        titulo.textContent = producto.name || 'Producto';

        fallback.append(marca, titulo);
        return fallback;
    };

    const mostrarNoEncontrado = (mensaje) => {
        loadingEl.hidden = true;
        detailCardEl.hidden = true;
        reviewsSectionEl.hidden = true;
        notFoundMsgEl.textContent = mensaje;
        notFoundEl.hidden = false;
    };

    const actualizarBotonFavorito = (activo) => {
        esFavorito = Boolean(activo);
        toggleFavBtn.classList.toggle('is-favorite', esFavorito);
        toggleFavBtn.setAttribute('aria-pressed', String(esFavorito));
        toggleFavBtn.textContent = esFavorito ? 'En favoritos' : 'Favorito';
    };

    const obtenerStockDisponible = () => Math.max(0, Number(productoActual?.stock) || 0);

    const sincronizarCantidad = (valorPropuesto) => {
        const stock = obtenerStockDisponible();
        if (stock <= 0) {
            qtyInput.value = '0';
            qtyInput.disabled = true;
            qtyDecreaseBtn.disabled = true;
            qtyIncreaseBtn.disabled = true;
            addToCartBtn.disabled = true;
            addToCartBtn.textContent = 'Agotado';
            return 0;
        }

        const numero = parseInt(valorPropuesto, 10);
        const cantidadValida = Number.isNaN(numero)
            ? 1
            : Math.min(stock, Math.max(1, numero));

        qtyInput.disabled = false;
        qtyInput.max = String(stock);
        qtyInput.value = String(cantidadValida);
        qtyDecreaseBtn.disabled = cantidadValida <= 1;
        qtyIncreaseBtn.disabled = cantidadValida >= stock;
        addToCartBtn.disabled = false;
        addToCartBtn.textContent = 'Agregar al carrito';
        return cantidadValida;
    };

    const agregarCarritoInvitado = (producto, cantidad) => {
        let carrito = [];
        try {
            const raw = localStorage.getItem(CLAVE_CARRITO_INVITADO);
            const parsed = raw ? JSON.parse(raw) : [];
            carrito = Array.isArray(parsed) ? parsed : [];
        } catch {
            carrito = [];
        }

        const stock = Number(producto.stock) || 0;
        const existente = carrito.find((item) => String(item.productId) === String(producto.id));
        if (existente) {
            const nuevaCantidad = Number(existente.quantity || 1) + cantidad;
            existente.quantity = stock > 0 ? Math.min(stock, nuevaCantidad) : nuevaCantidad;
        } else {
            carrito.push({
                productId: producto.id,
                name: producto.name,
                price: Number(producto.price) || 0,
                image_url: producto.image_url || '',
                brand: producto.brand || '',
                quantity: cantidad
            });
        }

        localStorage.setItem(CLAVE_CARRITO_INVITADO, JSON.stringify(carrito));
    };

    const renderizarEspecificaciones = (producto) => {
        const campos = [
            { etiqueta: 'SKU', valor: producto.sku },
            { etiqueta: 'Tipo', valor: producto.type },
            { etiqueta: 'Talla / Tamaño', valor: producto.size },
            { etiqueta: 'Color', valor: producto.color }
        ].filter((item) => item.valor !== undefined && item.valor !== null && String(item.valor).trim() !== '');

        if (campos.length === 0) {
            specsEl.hidden = true;
            specsEl.replaceChildren();
            return;
        }

        const fragmento = document.createDocumentFragment();
        campos.forEach((item) => {
            const li = document.createElement('li');
            li.className = 'product-spec-item';

            const label = document.createElement('span');
            label.className = 'product-spec-label';
            label.textContent = item.etiqueta;

            const value = document.createElement('span');
            value.textContent = String(item.valor);

            li.append(label, value);
            fragmento.appendChild(li);
        });

        specsEl.replaceChildren(fragmento);
        specsEl.hidden = false;
    };

    const renderizarProducto = (producto) => {
        productoActual = producto;
        const stock = obtenerStockDisponible();
        const disponible = stock > 0;
        const categoriaNombre = producto?.categories?.name || producto?.category_name || 'Catálogo';

        document.title = `${producto.name || 'Producto'} | Store MX`;

        if (producto.image_url && typeof producto.image_url === 'string' && producto.image_url.trim()) {
            const img = document.createElement('img');
            img.className = 'product-detail-image';
            img.src = producto.image_url.trim();
            img.alt = producto.name || 'Producto Store MX';
            img.decoding = 'async';
            img.addEventListener('error', () => {
                img.replaceWith(crearFallbackImagen(producto));
            });
            mediaEl.replaceChildren(img);
        } else {
            mediaEl.replaceChildren(crearFallbackImagen(producto));
        }

        categoryEl.textContent = categoriaNombre;
        stockBadgeEl.className = `product-detail-badge ${disponible ? 'is-available' : 'is-out'}`;
        stockBadgeEl.textContent = disponible ? 'Disponible' : 'Agotado';

        if (producto.brand) {
            brandEl.textContent = producto.brand;
            brandEl.hidden = false;
        } else {
            brandEl.textContent = '';
            brandEl.hidden = true;
        }

        titleEl.textContent = producto.name || 'Producto sin nombre';
        priceEl.textContent = formateadorPrecio.format(Number(producto.price) || 0);
        stockTextEl.textContent = disponible
            ? `${stock} ${stock === 1 ? 'unidad disponible' : 'unidades disponibles'}`
            : 'Sin existencias';
        descriptionEl.textContent = producto.description || 'Producto seleccionado del catálogo Store MX.';

        renderizarEspecificaciones(producto);
        sincronizarCantidad(1);

        detailCardEl.hidden = false;
        reviewsSectionEl.hidden = false;
    };

    const cargarEstadoFavorito = async () => {
        if (!productoActual || !Auth.estaAutenticado() || Auth.obtenerRolUsuario().id !== 2) {
            actualizarBotonFavorito(false);
            return;
        }

        try {
            const res = await API.get('/favorites');
            const lista = Array.isArray(res?.data) ? res.data : [];
            const encontrado = lista.some((item) => String(item?.product_id) === String(productoActual.id));
            actualizarBotonFavorito(encontrado);
        } catch {
            actualizarBotonFavorito(false);
        }
    };

    const obtenerResenasLocales = (id) => {
        try {
            const raw = localStorage.getItem(`${PREFIJO_RESENAS_LOCAL}${id}`);
            const parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    };

    const guardarResenaLocal = (id, resena) => {
        const actuales = obtenerResenasLocales(id);
        actuales.unshift(resena);
        localStorage.setItem(`${PREFIJO_RESENAS_LOCAL}${id}`, JSON.stringify(actuales));
    };

    const formatearFecha = (fechaIso) => {
        if (!fechaIso) return 'Reciente';
        const fecha = new Date(fechaIso);
        if (Number.isNaN(fecha.getTime())) return 'Reciente';
        return fecha.toLocaleDateString('es-MX', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    };

    const renderizarResenas = () => {
        const total = resenasActuales.length;
        reviewsCountEl.textContent = `${total} ${total === 1 ? 'reseña' : 'reseñas'}`;

        if (total === 0) {
            const empty = document.createElement('p');
            empty.className = 'review-empty';
            empty.textContent = 'Este producto aún no tiene reseñas. ¡Comparte tu experiencia si ya lo probaste!';
            reviewsListEl.replaceChildren(empty);
            return;
        }

        const fragmento = document.createDocumentFragment();
        resenasActuales.forEach((resena) => {
            const item = document.createElement('article');
            item.className = 'review-item';

            const header = document.createElement('div');
            header.className = 'review-item-header';

            const autor = document.createElement('span');
            autor.className = 'review-author';
            autor.textContent = resena.author || 'Cliente Store MX';

            const calificacion = Math.min(5, Math.max(1, Number(resena.rating) || 5));
            const ratingBadge = document.createElement('span');
            ratingBadge.className = 'review-rating';
            ratingBadge.textContent = `${'★'.repeat(calificacion)}${'☆'.repeat(5 - calificacion)} (${calificacion}/5)`;

            header.append(autor, ratingBadge);

            const comentario = document.createElement('p');
            comentario.className = 'review-comment';
            comentario.textContent = resena.comment || '';

            const fecha = document.createElement('time');
            fecha.className = 'review-date';
            fecha.textContent = formatearFecha(resena.created_at);

            item.append(header, comentario, fecha);
            fragmento.appendChild(item);
        });

        reviewsListEl.replaceChildren(fragmento);
    };

    const actualizarFormularioResena = () => {
        limpiarBanner(reviewFeedbackEl);

        if (!Auth.estaAutenticado()) {
            reviewFormEl.hidden = true;
            reviewAuthNoticeEl.hidden = false;
            reviewAuthNoticeEl.replaceChildren(
                document.createTextNode('Para publicar una reseña debes iniciar sesión con una cuenta de cliente. ')
            );
            const link = document.createElement('a');
            link.className = 'home-inline-link';
            link.href = obtenerUrlLoginRetorno();
            link.textContent = 'Iniciar sesión';
            reviewAuthNoticeEl.appendChild(link);
            return;
        }

        const rol = Auth.obtenerRolUsuario();
        if (rol.id !== 2) {
            reviewFormEl.hidden = true;
            reviewAuthNoticeEl.hidden = false;
            reviewAuthNoticeEl.textContent = 'Solo las cuentas con rol de cliente pueden publicar reseñas.';
            return;
        }

        reviewAuthNoticeEl.hidden = true;
        reviewFormEl.hidden = false;
    };

    const cargarResenas = (producto) => {
        const resenasApi = Array.isArray(producto?.reviews) ? producto.reviews : [];
        const resenasLocales = obtenerResenasLocales(producto.id);
        resenasActuales = [...resenasLocales, ...resenasApi];
        renderizarResenas();
        actualizarFormularioResena();
    };

    const obtenerProductoPorId = async (id) => {
        try {
            const res = await API.get(`/products/${encodeURIComponent(id)}`, { conAuth: false });
            if (res?.data && !Array.isArray(res.data)) {
                return res.data;
            }
            if (Array.isArray(res?.data)) {
                return res.data.find((item) => String(item.id) === String(id)) || null;
            }
        } catch (error) {
            if (error.status !== 404 && error.status !== 400) {
                throw error;
            }
        }

        // Respaldo si el backend aún solo expone GET /api/v1/products
        const resLista = await API.get('/products', { conAuth: false });
        const lista = Array.isArray(resLista?.data) ? resLista.data : [];
        return lista.find((item) => String(item.id) === String(id)) || null;
    };

    const cargarDetalle = async () => {
        if (!productId) {
            mostrarNoEncontrado('No se especificó un producto en la URL.');
            return;
        }

        loadingEl.hidden = false;
        notFoundEl.hidden = true;
        detailCardEl.hidden = true;
        reviewsSectionEl.hidden = true;
        limpiarBanner(feedbackEl);

        try {
            const producto = await obtenerProductoPorId(productId);
            if (!producto) {
                mostrarNoEncontrado('No encontramos el producto solicitado o ya no está disponible.');
                return;
            }

            renderizarProducto(producto);
            await cargarEstadoFavorito();
            cargarResenas(producto);
        } catch (error) {
            const mensaje = error instanceof TypeError
                ? 'Error de conexión con el servidor. Verifica que la API esté activa.'
                : (error.message || 'No se pudo cargar la información del producto.');
            mostrarBanner(feedbackEl, mensaje, 'error');
        } finally {
            loadingEl.hidden = true;
        }
    };

    // Selector de cantidad
    qtyDecreaseBtn.addEventListener('click', () => {
        const actual = parseInt(qtyInput.value, 10) || 1;
        sincronizarCantidad(actual - 1);
    });

    qtyIncreaseBtn.addEventListener('click', () => {
        const actual = parseInt(qtyInput.value, 10) || 1;
        sincronizarCantidad(actual + 1);
    });

    qtyInput.addEventListener('change', () => {
        sincronizarCantidad(qtyInput.value);
    });

    // Agregar al carrito
    addToCartBtn.addEventListener('click', async () => {
        if (!productoActual) return;
        limpiarBanner(feedbackEl);

        const cantidad = sincronizarCantidad(qtyInput.value);
        if (cantidad <= 0) return;

        if (!Auth.estaAutenticado()) {
            agregarCarritoInvitado(productoActual, cantidad);
            notificar(`Agregaste ${cantidad} ${cantidad === 1 ? 'unidad' : 'unidades'} al carrito.`, 'success');
            return;
        }

        const rol = Auth.obtenerRolUsuario();
        if (rol.id !== 2) {
            notificar('Solo las cuentas de cliente pueden usar el carrito de compras.', 'info');
            return;
        }

        const textoOriginal = addToCartBtn.textContent;
        addToCartBtn.disabled = true;
        addToCartBtn.textContent = 'Agregando...';

        try {
            const res = await API.post('/cart/add', {
                productId: productoActual.id,
                quantity: cantidad
            });
            notificar(res?.message || `"${productoActual.name}" agregado al carrito.`, 'success');
        } catch (error) {
            notificar(error.message || 'No se pudo agregar al carrito.', 'error');
        } finally {
            sincronizarCantidad(qtyInput.value);
            if (obtenerStockDisponible() > 0) {
                addToCartBtn.textContent = textoOriginal;
            }
        }
    });

    // Alternar favorito
    toggleFavBtn.addEventListener('click', async () => {
        if (!productoActual) return;
        limpiarBanner(feedbackEl);

        if (!Auth.estaAutenticado()) {
            mostrarBanner(feedbackEl, 'Inicia sesión como cliente para guardar favoritos. ', 'info', true);
            notificar('Inicia sesión para guardar favoritos.', 'info');
            return;
        }

        const rol = Auth.obtenerRolUsuario();
        if (rol.id !== 2) {
            notificar('Solo las cuentas de cliente pueden guardar favoritos.', 'info');
            return;
        }

        toggleFavBtn.disabled = true;
        try {
            const res = await API.post('/favorites/toggle', { productId: productoActual.id });
            const agregado = Boolean(res?.data?.added);
            actualizarBotonFavorito(agregado);
            notificar(
                res?.data?.message || (agregado ? 'Producto agregado a favoritos.' : 'Producto eliminado de favoritos.'),
                'success'
            );
        } catch (error) {
            notificar(error.message || 'No se pudo actualizar favoritos.', 'error');
        } finally {
            toggleFavBtn.disabled = false;
        }
    });

    // Publicar reseña (solo cliente autenticado)
    reviewFormEl.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (!productoActual) return;
        limpiarBanner(reviewFeedbackEl);

        if (!Auth.estaAutenticado() || Auth.obtenerRolUsuario().id !== 2) {
            actualizarFormularioResena();
            return;
        }

        const rating = Number(reviewRatingEl.value);
        const comment = reviewCommentEl.value.trim();

        if (!rating || rating < 1 || rating > 5) {
            mostrarBanner(reviewFeedbackEl, 'Selecciona una calificación válida entre 1 y 5.', 'error');
            reviewRatingEl.focus();
            return;
        }

        if (comment.length < 10) {
            mostrarBanner(reviewFeedbackEl, 'Tu comentario debe tener al menos 10 caracteres.', 'error');
            reviewCommentEl.focus();
            return;
        }

        const usuario = Auth.obtenerUsuario();
        const autor = [usuario?.first_name, usuario?.last_name].filter(Boolean).join(' ').trim() ||
            usuario?.email ||
            'Cliente Store MX';

        submitReviewBtn.disabled = true;
        submitReviewBtn.textContent = 'Publicando...';

        try {
            let nuevaResena = {
                author: autor,
                rating,
                comment,
                created_at: new Date().toISOString()
            };

            try {
                const res = await API.post(`/products/${encodeURIComponent(productoActual.id)}/reviews`, {
                    rating,
                    comment
                });
                if (res?.data) {
                    nuevaResena = {
                        ...nuevaResena,
                        ...res.data,
                        author: res.data.author || autor
                    };
                }
            } catch (errorApi) {
                if (errorApi.status !== 404) {
                    throw errorApi;
                }
                guardarResenaLocal(productoActual.id, nuevaResena);
            }

            resenasActuales.unshift(nuevaResena);
            renderizarResenas();
            reviewFormEl.reset();
            mostrarBanner(reviewFeedbackEl, '¡Gracias! Tu reseña fue publicada.', 'success');
            notificar('Reseña publicada correctamente.', 'success');
        } catch (error) {
            mostrarBanner(reviewFeedbackEl, error.message || 'No se pudo publicar la reseña.', 'error');
        } finally {
            submitReviewBtn.disabled = false;
            submitReviewBtn.textContent = 'Publicar reseña';
        }
    });

    window.addEventListener('storemx:session-changed', async () => {
        if (!productoActual) return;
        await cargarEstadoFavorito();
        actualizarFormularioResena();
    });

    cargarDetalle();
});
