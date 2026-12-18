// Bike Store MX-frontend/js/catalog.js
// Lógica del catálogo de productos: carga desde API, búsqueda, filtros, ordenamiento, carrito y favoritos.

document.addEventListener('DOMContentLoaded', () => {
    'use strict';

    const CLAVE_CARRITO_INVITADO = 'storemx_cart_guest';
    const Auth = window.StoreMX?.Auth;
    const API = window.StoreMX?.API;
    const UI = window.StoreMX?.UI;

    const searchInput = document.getElementById('catalog-search');
    const categorySelect = document.getElementById('catalog-category');
    const brandSelect = document.getElementById('catalog-brand');
    const minPriceInput = document.getElementById('catalog-min-price');
    const maxPriceInput = document.getElementById('catalog-max-price');
    const inStockCheckbox = document.getElementById('catalog-in-stock');
    const sortSelect = document.getElementById('catalog-sort');
    const clearFiltersBtn = document.getElementById('catalog-clear-filters');
    const resetEmptyBtn = document.getElementById('catalog-reset-empty');
    const filtersForm = document.getElementById('catalog-filters');

    const countEl = document.getElementById('catalog-count');
    const feedbackEl = document.getElementById('catalog-feedback');
    const loadingEl = document.getElementById('catalog-loading');
    const emptyEl = document.getElementById('catalog-empty');
    const emptyMsgEl = document.getElementById('catalog-empty-message');
    const gridEl = document.getElementById('catalog-grid');
    const paginationEl = document.getElementById('catalog-pagination');

    if (!gridEl || !API || !Auth) return;

    const formateadorPrecio = new Intl.NumberFormat('es-MX', {
        style: 'currency',
        currency: 'MXN'
    });

    const POR_PAGINA = 9;
    let productos = [];
    let categoriasCatalogo = [];
    let favoritosIds = new Set();
    let paginaActual = 1;
    let temporizadorConsulta = null;

    const normalizarTexto = (texto) => String(texto || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();

    const notificar = (mensaje, tipo = 'info') => {
        if (UI && typeof UI.mostrarToast === 'function') {
            UI.mostrarToast(mensaje, tipo);
        }
    };

    const limpiarFeedback = () => {
        feedbackEl.className = 'alert-banner';
        feedbackEl.replaceChildren();
        feedbackEl.setAttribute('role', 'status');
    };

    const mostrarFeedback = (mensaje, tipo = 'info', enlaceLogin = false) => {
        feedbackEl.className = `alert-banner is-visible alert-${tipo}`;
        feedbackEl.setAttribute('role', tipo === 'error' ? 'alert' : 'status');
        feedbackEl.replaceChildren(document.createTextNode(mensaje));

        if (enlaceLogin) {
            const link = document.createElement('a');
            link.className = 'catalog-feedback-link';
            link.href = Auth.resolverRutaVista('login.html?redirect=catalog.html');
            link.textContent = 'Iniciar sesión';
            feedbackEl.appendChild(link);
        }
    };

    const obtenerCategoriaProducto = (producto) => {
        return producto?.categories?.name || producto?.category_name || 'Sin categoría';
    };

    const agregarCarritoInvitado = (producto) => {
        let carrito = [];
        try {
            const raw = localStorage.getItem(CLAVE_CARRITO_INVITADO);
            const parsed = raw ? JSON.parse(raw) : [];
            carrito = Array.isArray(parsed) ? parsed : [];
        } catch {
            carrito = [];
        }

        const existente = carrito.find((item) => String(item.productId) === String(producto.id));
        if (existente) {
            existente.quantity = Number(existente.quantity || 1) + 1;
        } else {
            carrito.push({
                productId: producto.id,
                name: producto.name,
                price: Number(producto.price) || 0,
                image_url: producto.image_url || '',
                brand: producto.brand || '',
                quantity: 1
            });
        }

        localStorage.setItem(CLAVE_CARRITO_INVITADO, JSON.stringify(carrito));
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

    const actualizarBotonFavorito = (boton, esFavorito) => {
        boton.classList.toggle('is-favorite', esFavorito);
        boton.setAttribute('aria-pressed', String(esFavorito));
        boton.textContent = esFavorito ? 'En favoritos' : 'Favorito';
    };

    const manejarAgregarCarrito = async (producto, boton) => {
        const stock = Number(producto.stock) || 0;
        if (stock <= 0) return;

        limpiarFeedback();

        if (!Auth.estaAutenticado()) {
            agregarCarritoInvitado(producto);
            window.dispatchEvent(new CustomEvent('storemx:cart-updated'));
            notificar(`"${producto.name}" agregado al carrito.`, 'success');
            return;
        }

        const rol = Auth.obtenerRolUsuario();
        if (rol.id !== 2) {
            notificar('Solo las cuentas de cliente pueden usar el carrito de compras.', 'info');
            return;
        }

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
            boton.disabled = stock <= 0;
            boton.textContent = textoOriginal;
        }
    };

    const manejarToggleFavorito = async (producto, boton) => {
        limpiarFeedback();

        if (!Auth.estaAutenticado()) {
            mostrarFeedback('Inicia sesión como cliente para guardar tus productos favoritos.', 'info', true);
            notificar('Inicia sesión para guardar favoritos.', 'info');
            return;
        }

        const rol = Auth.obtenerRolUsuario();
        if (rol.id !== 2) {
            notificar('Solo las cuentas de cliente pueden guardar favoritos.', 'info');
            return;
        }

        boton.disabled = true;
        try {
            const res = await API.post('/favorites/toggle', { productId: producto.id });
            const agregado = Boolean(res?.data?.added);
            const idClave = String(producto.id);

            if (agregado) {
                favoritosIds.add(idClave);
            } else {
                favoritosIds.delete(idClave);
            }

            actualizarBotonFavorito(boton, agregado);
            notificar(
                res?.data?.message || (agregado ? 'Producto agregado a favoritos.' : 'Producto eliminado de favoritos.'),
                'success'
            );
        } catch (error) {
            notificar(error.message || 'No se pudo actualizar favoritos.', 'error');
        } finally {
            boton.disabled = false;
        }
    };

    const crearTarjetaProducto = (producto) => {
        const card = document.createElement('article');
        card.className = 'product-card';

        const stock = Number(producto.stock) || 0;
        const disponible = stock > 0;
        const categoriaNombre = obtenerCategoriaProducto(producto);

        // Media
        const media = document.createElement('div');
        media.className = 'product-card-media';

        if (UI && typeof UI.aplicarImagenSegura === 'function') {
            const img = document.createElement('img');
            img.className = 'product-card-image';
            img.alt = producto.name || 'Producto Bike Store MX';
            img.loading = 'lazy';
            img.decoding = 'async';
            UI.aplicarImagenSegura(img, producto.image_url, categoriaNombre);
            media.appendChild(img);
        } else if (producto.image_url && typeof producto.image_url === 'string' && producto.image_url.trim()) {
            const img = document.createElement('img');
            img.className = 'product-card-image';
            img.src = producto.image_url.trim();
            img.alt = producto.name || 'Producto Bike Store MX';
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
        catBadge.textContent = categoriaNombre;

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
        title.textContent = producto.name || 'Producto sin nombre';
        body.appendChild(title);

        const description = document.createElement('p');
        description.className = 'product-description';
        description.textContent = producto.description || 'Producto seleccionado del catálogo Bike Store MX.';
        body.appendChild(description);

        const meta = document.createElement('div');
        meta.className = 'product-meta';

        const price = document.createElement('span');
        price.className = 'product-price';
        price.textContent = formateadorPrecio.format(Number(producto.price) || 0);

        const stockText = document.createElement('span');
        stockText.className = 'product-stock-text';
        stockText.textContent = disponible
            ? `${stock} ${stock === 1 ? 'disponible' : 'disponibles'}`
            : 'Sin existencias';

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

        const btnFav = document.createElement('button');
        btnFav.type = 'button';
        btnFav.className = 'btn-favorite';
        btnFav.setAttribute('aria-label', `Guardar ${producto.name || 'producto'} en favoritos`);
        actualizarBotonFavorito(btnFav, favoritosIds.has(String(producto.id)));
        btnFav.addEventListener('click', () => manejarToggleFavorito(producto, btnFav));

        const linkDetail = document.createElement('a');
        linkDetail.className = 'btn-detail';
        linkDetail.href = Auth.resolverRutaVista(`product.html?id=${encodeURIComponent(producto.id)}`);
        linkDetail.textContent = 'Ver detalle';

        actions.append(btnCart, btnFav, linkDetail);

        card.append(media, body, actions);
        return card;
    };

    const obtenerProductosFiltrados = () => {
        const termino = normalizarTexto(searchInput.value);
        const categoriaSeleccionada = normalizarTexto(categorySelect.value);
        const marcaSeleccionada = normalizarTexto(brandSelect ? brandSelect.value : '');
        const minPrice = minPriceInput && minPriceInput.value !== '' ? Number(minPriceInput.value) : null;
        const maxPrice = maxPriceInput && maxPriceInput.value !== '' ? Number(maxPriceInput.value) : null;
        const soloDisponibles = Boolean(inStockCheckbox && inStockCheckbox.checked);
        const orden = sortSelect.value;

        const filtrados = productos.filter((producto) => {
            if (categoriaSeleccionada) {
                const categoriaProducto = normalizarTexto(obtenerCategoriaProducto(producto));
                if (categoriaProducto !== categoriaSeleccionada && !categoriaProducto.includes(categoriaSeleccionada)) {
                    return false;
                }
            }

            if (marcaSeleccionada) {
                const marcaProducto = normalizarTexto(producto.brand);
                if (marcaProducto !== marcaSeleccionada) {
                    return false;
                }
            }

            const precio = Number(producto.price) || 0;
            if (minPrice !== null && !Number.isNaN(minPrice) && precio < minPrice) {
                return false;
            }
            if (maxPrice !== null && !Number.isNaN(maxPrice) && precio > maxPrice) {
                return false;
            }

            if (soloDisponibles && (Number(producto.stock) || 0) <= 0) {
                return false;
            }

            if (termino) {
                const nombre = normalizarTexto(producto.name);
                const descripcion = normalizarTexto(producto.description);
                const marca = normalizarTexto(producto.brand);
                if (!nombre.includes(termino) && !descripcion.includes(termino) && !marca.includes(termino)) {
                    return false;
                }
            }

            return true;
        });

        filtrados.sort((a, b) => {
            if (orden === 'price-asc') {
                return (Number(a.price) || 0) - (Number(b.price) || 0);
            }
            if (orden === 'price-desc') {
                return (Number(b.price) || 0) - (Number(a.price) || 0);
            }
            if (orden === 'name-asc') {
                return String(a.name || '').localeCompare(String(b.name || ''), 'es');
            }
            const fechaA = a.created_at ? new Date(a.created_at).getTime() : 0;
            const fechaB = b.created_at ? new Date(b.created_at).getTime() : 0;
            return fechaB - fechaA;
        });

        return filtrados;
    };

    const sincronizarUrlFiltros = () => {
        if (!window.history || typeof window.history.replaceState !== 'function') return;
        const params = new URLSearchParams();
        if (searchInput.value.trim()) params.set('q', searchInput.value.trim());
        if (categorySelect.value) params.set('category', categorySelect.value);
        if (brandSelect && brandSelect.value) params.set('brand', brandSelect.value);
        if (minPriceInput && minPriceInput.value.trim() !== '') params.set('min_price', minPriceInput.value.trim());
        if (maxPriceInput && maxPriceInput.value.trim() !== '') params.set('max_price', maxPriceInput.value.trim());
        if (inStockCheckbox && inStockCheckbox.checked) params.set('stock', '1');
        if (sortSelect.value && sortSelect.value !== 'recent') params.set('sort', sortSelect.value);
        if (paginaActual > 1) params.set('page', String(paginaActual));

        const query = params.toString();
        const nuevaUrl = query ? `${window.location.pathname}?${query}` : window.location.pathname;
        window.history.replaceState(null, '', nuevaUrl);
    };

    const renderizarCatalogo = () => {
        const filtrados = obtenerProductosFiltrados();
        const total = productos.length;

        if (total === 0) {
            countEl.textContent = '0 productos disponibles';
            emptyMsgEl.textContent = 'No encontramos productos con los criterios seleccionados.';
            emptyEl.hidden = false;
            gridEl.replaceChildren();
            if (paginationEl) {
                paginationEl.hidden = true;
                paginationEl.replaceChildren();
            }
            window.StoreMX?.Charts?.renderizarCatalogo([]);
            sincronizarUrlFiltros();
            return;
        }

        countEl.textContent = `Mostrando ${filtrados.length} de ${total} ${total === 1 ? 'producto' : 'productos'}`;

        if (filtrados.length === 0) {
            emptyMsgEl.textContent = 'Intenta con otra búsqueda o restablece los filtros para ver todo el catálogo.';
            emptyEl.hidden = false;
            gridEl.replaceChildren();
            if (paginationEl) {
                paginationEl.hidden = true;
                paginationEl.replaceChildren();
            }
            window.StoreMX?.Charts?.renderizarCatalogo([]);
            sincronizarUrlFiltros();
            return;
        }

        emptyEl.hidden = true;
        const paginado = UI && typeof UI.renderizarPaginacion === 'function'
            ? UI.renderizarPaginacion(paginationEl, {
                paginaActual,
                totalElementos: filtrados.length,
                porPagina: POR_PAGINA,
                onCambiarPagina: (nuevaPagina) => {
                    paginaActual = nuevaPagina;
                    renderizarCatalogo();
                    gridEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            })
            : { inicio: 0, fin: filtrados.length, pagina: 1 };

        paginaActual = paginado.pagina;
        const fragmento = document.createDocumentFragment();
        filtrados.slice(paginado.inicio, paginado.fin).forEach((producto) => {
            fragmento.appendChild(crearTarjetaProducto(producto));
        });
        gridEl.replaceChildren(fragmento);
        window.StoreMX?.Charts?.renderizarCatalogo(filtrados);
        sincronizarUrlFiltros();
    };

    const sincronizarCategoriasDisponibles = () => {
        const valorPrevio = categorySelect.value;
        const existentes = new Set(
            Array.from(categorySelect.options).map((opt) => normalizarTexto(opt.value))
        );

        categoriasCatalogo.forEach((cat) => {
            const nombreCategoria = String(cat?.name || '').trim();
            const clave = normalizarTexto(nombreCategoria);
            if (!clave || existentes.has(clave)) return;
            existentes.add(clave);
            const option = document.createElement('option');
            option.value = nombreCategoria;
            option.textContent = nombreCategoria;
            categorySelect.appendChild(option);
        });

        productos.forEach((producto) => {
            const nombreCategoria = obtenerCategoriaProducto(producto);
            const clave = normalizarTexto(nombreCategoria);
            if (!clave || clave === 'sin categoria' || existentes.has(clave)) return;

            existentes.add(clave);
            const option = document.createElement('option');
            option.value = nombreCategoria;
            option.textContent = nombreCategoria;
            categorySelect.appendChild(option);
        });

        if (valorPrevio) {
            categorySelect.value = valorPrevio;
        }
    };

    const sincronizarMarcasDisponibles = () => {
        if (!brandSelect) return;
        const valorPrevio = brandSelect.value;
        const existentes = new Set(
            Array.from(brandSelect.options).map((opt) => normalizarTexto(opt.value))
        );

        productos.forEach((producto) => {
            const marca = String(producto?.brand || '').trim();
            const clave = normalizarTexto(marca);
            if (!clave || existentes.has(clave)) return;
            existentes.add(clave);
            const option = document.createElement('option');
            option.value = marca;
            option.textContent = marca;
            brandSelect.appendChild(option);
        });

        if (valorPrevio) {
            brandSelect.value = valorPrevio;
        }
    };

    const seleccionarCategoriaDesdeUrl = (categoriaParam) => {
        const objetivo = normalizarTexto(categoriaParam);
        if (!objetivo) return;
        const opciones = Array.from(categorySelect.options);
        const exacta = opciones.find((opt) => normalizarTexto(opt.value) === objetivo);
        if (exacta) {
            categorySelect.value = exacta.value;
            return;
        }
        const parcial = opciones.find((opt) => opt.value && normalizarTexto(opt.value).includes(objetivo));
        if (parcial) {
            categorySelect.value = parcial.value;
        }
    };

    const cargarFavoritosUsuario = async () => {
        favoritosIds = new Set();
        if (!Auth.estaAutenticado() || Auth.obtenerRolUsuario().id !== 2) {
            return;
        }

        try {
            const res = await API.get('/favorites');
            const lista = Array.isArray(res?.data) ? res.data : [];
            lista.forEach((item) => {
                if (item?.product_id !== undefined && item?.product_id !== null) {
                    favoritosIds.add(String(item.product_id));
                }
            });
        } catch {
            // Si falla la carga de favoritos, no bloqueamos el catálogo público
        }
    };

    const construirEndpointProductos = () => {
        const params = new URLSearchParams();
        if (brandSelect && brandSelect.value) {
            params.set('brand', brandSelect.value);
        }
        if (minPriceInput && minPriceInput.value.trim() !== '') {
            params.set('min_price', minPriceInput.value.trim());
        }
        if (maxPriceInput && maxPriceInput.value.trim() !== '') {
            params.set('max_price', maxPriceInput.value.trim());
        }
        const qs = params.toString();
        return qs ? `/products?${qs}` : '/products';
    };

    const cargarCatalogo = async ({ filtrosIniciales = null, usarCacheBase = true } = {}) => {
        loadingEl.hidden = false;
        emptyEl.hidden = true;
        limpiarFeedback();

        try {
            const endpointProductos = construirEndpointProductos();
            const esBase = endpointProductos === '/products';

            const promesas = [
                API.get(endpointProductos, {
                    conAuth: false,
                    cacheTtlMs: esBase && usarCacheBase ? 60000 : 0
                }),
                cargarFavoritosUsuario()
            ];
            if (categoriasCatalogo.length === 0) {
                promesas.push(
                    API.get('/products/categories', { conAuth: false, cacheTtlMs: 60000 }).catch(() => ({ data: [] }))
                );
            }

            const resultados = await Promise.all(promesas);
            const resProductos = resultados[0];
            if (resultados[2]) {
                categoriasCatalogo = Array.isArray(resultados[2]?.data) ? resultados[2].data : [];
            }

            productos = Array.isArray(resProductos?.data) ? resProductos.data : [];
            sincronizarCategoriasDisponibles();
            sincronizarMarcasDisponibles();

            if (filtrosIniciales) {
                if (filtrosIniciales.q) searchInput.value = filtrosIniciales.q;
                if (filtrosIniciales.category) seleccionarCategoriaDesdeUrl(filtrosIniciales.category);
                if (filtrosIniciales.brand && brandSelect) brandSelect.value = filtrosIniciales.brand;
                if (filtrosIniciales.min_price && minPriceInput) minPriceInput.value = filtrosIniciales.min_price;
                if (filtrosIniciales.max_price && maxPriceInput) maxPriceInput.value = filtrosIniciales.max_price;
                if (filtrosIniciales.stock === '1' && inStockCheckbox) inStockCheckbox.checked = true;
                if (filtrosIniciales.sort) sortSelect.value = filtrosIniciales.sort;
                if (filtrosIniciales.page) paginaActual = Math.max(1, Number(filtrosIniciales.page) || 1);
            }

            renderizarCatalogo();
        } catch (error) {
            productos = [];
            countEl.textContent = 'No se pudo cargar el catálogo';
            gridEl.replaceChildren();
            if (paginationEl) {
                paginationEl.hidden = true;
                paginationEl.replaceChildren();
            }
            const mensaje = error instanceof TypeError
                ? 'No pudimos conectar con el servidor. Verifica que la API esté activa en el puerto 3000.'
                : (error.message || 'Ocurrió un error al consultar el catálogo.');
            mostrarFeedback(mensaje, 'error');
        } finally {
            loadingEl.hidden = true;
        }
    };

    const recargarDesdeServidor = () => {
        paginaActual = 1;
        clearTimeout(temporizadorConsulta);
        temporizadorConsulta = setTimeout(() => {
            cargarCatalogo({ usarCacheBase: false });
        }, 220);
    };

    const limpiarFiltros = () => {
        const habiaFiltroServidor = Boolean(
            (brandSelect && brandSelect.value) ||
            (minPriceInput && minPriceInput.value.trim() !== '') ||
            (maxPriceInput && maxPriceInput.value.trim() !== '')
        );
        searchInput.value = '';
        categorySelect.value = '';
        if (brandSelect) brandSelect.value = '';
        if (minPriceInput) minPriceInput.value = '';
        if (maxPriceInput) maxPriceInput.value = '';
        if (inStockCheckbox) inStockCheckbox.checked = false;
        sortSelect.value = 'recent';
        paginaActual = 1;

        if (habiaFiltroServidor) {
            cargarCatalogo({ usarCacheBase: true });
        } else {
            renderizarCatalogo();
        }
    };

    // Eventos de filtros
    filtersForm.addEventListener('submit', (event) => {
        event.preventDefault();
        paginaActual = 1;
        cargarCatalogo({ usarCacheBase: false });
    });
    searchInput.addEventListener('input', () => {
        paginaActual = 1;
        renderizarCatalogo();
    });
    categorySelect.addEventListener('change', () => {
        paginaActual = 1;
        renderizarCatalogo();
    });
    if (brandSelect) {
        brandSelect.addEventListener('change', recargarDesdeServidor);
    }
    if (minPriceInput) {
        minPriceInput.addEventListener('input', recargarDesdeServidor);
    }
    if (maxPriceInput) {
        maxPriceInput.addEventListener('input', recargarDesdeServidor);
    }
    if (inStockCheckbox) {
        inStockCheckbox.addEventListener('change', () => {
            paginaActual = 1;
            renderizarCatalogo();
        });
    }
    sortSelect.addEventListener('change', () => {
        paginaActual = 1;
        renderizarCatalogo();
    });
    clearFiltersBtn.addEventListener('click', limpiarFiltros);
    resetEmptyBtn.addEventListener('click', limpiarFiltros);

    window.addEventListener('storemx:session-changed', async () => {
        await cargarFavoritosUsuario();
        renderizarCatalogo();
    });

    // Aplicar filtros iniciales desde query params tras cargar categorías/marcas
    const paramsUrl = new URLSearchParams(window.location.search);
    const filtrosUrl = {
        q: paramsUrl.get('q') || '',
        category: paramsUrl.get('category') || '',
        brand: paramsUrl.get('brand') || '',
        min_price: paramsUrl.get('min_price') || '',
        max_price: paramsUrl.get('max_price') || '',
        stock: paramsUrl.get('stock') || '',
        sort: paramsUrl.get('sort') || '',
        page: paramsUrl.get('page') || ''
    };

    cargarCatalogo({ filtrosIniciales: filtrosUrl });
});
