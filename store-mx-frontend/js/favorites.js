// Bike Store MX-frontend/js/favorites.js
// Lógica de favoritos del cliente (role_id === 2): listado, quitar de favoritos y agregar al carrito.

document.addEventListener('DOMContentLoaded', () => {
    'use strict';

    const Auth = window.StoreMX?.Auth;
    const API = window.StoreMX?.API;
    const UI = window.StoreMX?.UI;

    if (!Auth || !API) return;

    // Protección de ruta: solo clientes autenticados (role_id === 2)
    if (!Auth.estaAutenticado() || Auth.obtenerRolUsuario().id !== 2) {
        window.location.replace(Auth.resolverRutaVista('login.html?redirect=favorites.html'));
        return;
    }

    const countEl = document.getElementById('favorites-count');
    const feedbackEl = document.getElementById('favorites-feedback');
    const loadingEl = document.getElementById('favorites-loading');
    const emptyEl = document.getElementById('favorites-empty');
    const gridEl = document.getElementById('favorites-grid');

    const formateadorPrecio = new Intl.NumberFormat('es-MX', {
        style: 'currency',
        currency: 'MXN'
    });

    let favoritos = [];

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

    const mostrarBanner = (mensaje, tipo = 'error') => {
        feedbackEl.className = `alert-banner is-visible alert-${tipo}`;
        feedbackEl.setAttribute('role', tipo === 'error' ? 'alert' : 'status');
        feedbackEl.textContent = mensaje;
    };

    const crearFallbackImagen = (producto) => {
        const fallback = document.createElement('div');
        fallback.className = 'product-card-fallback';

        const marca = document.createElement('span');
        marca.className = 'product-card-fallback-brand';
        marca.textContent = producto.brand || 'Bike Store MX';

        const titulo = document.createElement('span');
        titulo.className = 'product-card-fallback-title';
        titulo.textContent = producto.name || 'Producto';

        fallback.append(marca, titulo);
        return fallback;
    };

    const actualizarContador = () => {
        const total = favoritos.length;
        countEl.textContent = `${total} ${total === 1 ? 'producto guardado' : 'productos guardados'}`;
    };

    const manejarAgregarCarrito = async (producto, boton) => {
        if (producto.stock === 0) return;
        limpiarBanner();

        const textoOriginal = boton.textContent;
        boton.disabled = true;
        boton.textContent = 'Agregando...';

        try {
            const res = await API.post('/cart/add', {
                productId: producto.id,
                quantity: 1
            });
            window.dispatchEvent(new CustomEvent('storemx:cart-updated'));
            notificar(res?.message || `"${producto.name}" agregado al carrito.`, 'success');
        } catch (error) {
            notificar(error.message || 'No se pudo agregar al carrito.', 'error');
        } finally {
            boton.disabled = producto.stock === 0;
            boton.textContent = textoOriginal;
        }
    };

    const manejarQuitarFavorito = async (producto, boton) => {
        limpiarBanner();
        boton.disabled = true;

        try {
            const res = await API.post('/favorites/toggle', { productId: producto.id });
            favoritos = favoritos.filter((item) => String(item.id) !== String(producto.id));
            renderizarFavoritos();
            notificar(res?.data?.message || `"${producto.name}" eliminado de favoritos.`, 'info');
        } catch (error) {
            boton.disabled = false;
            notificar(error.message || 'No se pudo quitar de favoritos.', 'error');
        }
    };

    const crearTarjetaFavorito = (producto) => {
        const card = document.createElement('article');
        card.className = 'product-card';

        const stockDesconocido = producto.stock === null || producto.stock === undefined;
        const disponible = stockDesconocido || Number(producto.stock) > 0;

        // Media
        const media = document.createElement('div');
        media.className = 'product-card-media';

        if (UI && typeof UI.aplicarImagenSegura === 'function') {
            const img = document.createElement('img');
            img.className = 'product-card-image';
            img.alt = producto.name || 'Producto favorito Bike Store MX';
            img.loading = 'lazy';
            img.decoding = 'async';
            UI.aplicarImagenSegura(img, producto.image_url, producto.categoryName);
            media.appendChild(img);
        } else if (producto.image_url && typeof producto.image_url === 'string' && producto.image_url.trim()) {
            const img = document.createElement('img');
            img.className = 'product-card-image';
            img.src = producto.image_url.trim();
            img.alt = producto.name || 'Producto favorito Bike Store MX';
            img.loading = 'lazy';
            img.decoding = 'async';
            img.addEventListener('error', () => {
                img.replaceWith(crearFallbackImagen(producto));
            });
            media.appendChild(img);
        } else {
            media.appendChild(crearFallbackImagen(producto));
        }

        const catBadge = document.createElement('span');
        catBadge.className = 'product-category-badge';
        catBadge.textContent = producto.categoryName || 'Favorito';

        const stockBadge = document.createElement('span');
        stockBadge.className = `product-stock-badge ${disponible ? 'is-available' : 'is-out'}`;
        stockBadge.textContent = disponible ? 'Disponible' : 'Agotado';

        media.append(catBadge, stockBadge);

        // Cuerpo
        const body = document.createElement('div');
        body.className = 'product-card-body';

        if (producto.brand) {
            const brand = document.createElement('span');
            brand.className = 'product-brand';
            brand.textContent = producto.brand;
            body.appendChild(brand);
        }

        const title = document.createElement('h2');
        title.className = 'product-title';
        title.textContent = producto.name || 'Producto Bike Store MX';
        body.appendChild(title);

        const description = document.createElement('p');
        description.className = 'product-description';
        description.textContent = producto.description || 'Producto guardado en tu lista de favoritos.';
        body.appendChild(description);

        const meta = document.createElement('div');
        meta.className = 'product-meta';

        const price = document.createElement('span');
        price.className = 'product-price';
        price.textContent = formateadorPrecio.format(Number(producto.price) || 0);

        const stockText = document.createElement('span');
        stockText.className = 'product-stock-text';
        if (stockDesconocido) {
            stockText.textContent = 'Disponible en tienda';
        } else if (disponible) {
            stockText.textContent = `${producto.stock} ${producto.stock === 1 ? 'disponible' : 'disponibles'}`;
        } else {
            stockText.textContent = 'Sin existencias';
        }

        meta.append(price, stockText);
        body.appendChild(meta);

        // Acciones
        const actions = document.createElement('div');
        actions.className = 'product-card-actions';

        const btnCart = document.createElement('button');
        btnCart.type = 'button';
        btnCart.className = 'btn-add-cart';
        btnCart.disabled = !disponible;
        btnCart.textContent = disponible ? 'Agregar al carrito' : 'Agotado';
        btnCart.addEventListener('click', () => manejarAgregarCarrito(producto, btnCart));

        const btnRemove = document.createElement('button');
        btnRemove.type = 'button';
        btnRemove.className = 'btn-favorite is-favorite';
        btnRemove.setAttribute('aria-pressed', 'true');
        btnRemove.setAttribute('aria-label', `Quitar ${producto.name || 'producto'} de favoritos`);
        btnRemove.textContent = 'Quitar';
        btnRemove.addEventListener('click', () => manejarQuitarFavorito(producto, btnRemove));

        const linkDetail = document.createElement('a');
        linkDetail.className = 'btn-detail';
        linkDetail.href = Auth.resolverRutaVista(`product.html?id=${encodeURIComponent(producto.id)}`);
        linkDetail.textContent = 'Ver detalle';

        actions.append(btnCart, btnRemove, linkDetail);

        card.append(media, body, actions);
        return card;
    };

    const renderizarFavoritos = () => {
        actualizarContador();

        if (favoritos.length === 0) {
            emptyEl.hidden = false;
            gridEl.replaceChildren();
            return;
        }

        emptyEl.hidden = true;
        const fragmento = document.createDocumentFragment();
        favoritos.forEach((producto) => {
            fragmento.appendChild(crearTarjetaFavorito(producto));
        });
        gridEl.replaceChildren(fragmento);
    };

    const cargarFavoritos = async () => {
        loadingEl.hidden = false;
        emptyEl.hidden = true;
        limpiarBanner();

        try {
            const [resFavoritos, resProductos] = await Promise.all([
                API.get('/favorites'),
                API.get('/products', { conAuth: false }).catch(() => null)
            ]);

            const mapaProductos = new Map();
            const listaProductos = Array.isArray(resProductos?.data) ? resProductos.data : [];
            listaProductos.forEach((prod) => {
                mapaProductos.set(String(prod.id), prod);
            });

            const listaFavs = Array.isArray(resFavoritos?.data) ? resFavoritos.data : [];
            favoritos = listaFavs
                .filter((item) => item && item.product_id !== undefined && item.product_id !== null)
                .map((item) => {
                    const detalleCatalogo = mapaProductos.get(String(item.product_id));
                    const prodFav = item.products || {};
                    return {
                        id: item.product_id,
                        name: detalleCatalogo?.name || prodFav.name || 'Producto Bike Store MX',
                        price: detalleCatalogo?.price ?? prodFav.price ?? 0,
                        image_url: detalleCatalogo?.image_url ?? prodFav.image_url ?? '',
                        stock: detalleCatalogo?.stock !== undefined && detalleCatalogo?.stock !== null
                            ? Number(detalleCatalogo.stock)
                            : null,
                        brand: detalleCatalogo?.brand || '',
                        description: detalleCatalogo?.description || '',
                        categoryName: detalleCatalogo?.categories?.name || 'Favorito'
                    };
                });

            renderizarFavoritos();
        } catch (error) {
            favoritos = [];
            countEl.textContent = 'No se pudieron cargar tus favoritos';
            gridEl.replaceChildren();
            const mensaje = error instanceof TypeError
                ? 'Error de conexión con el servidor. Verifica que la API esté activa en el puerto 3000.'
                : (error.message || 'No se pudo obtener tu lista de favoritos.');
            mostrarBanner(mensaje, 'error');
        } finally {
            loadingEl.hidden = true;
        }
    };

    window.addEventListener('storemx:session-changed', (event) => {
        if (event?.detail?.redirigiendo) return;
        if (!Auth.estaAutenticado() || Auth.obtenerRolUsuario().id !== 2) {
            window.location.replace(Auth.resolverRutaVista('login.html?redirect=favorites.html'));
        }
    });

    cargarFavoritos();
});
