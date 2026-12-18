// Bike Store MX-frontend/js/product.js
// Lógica de detalle de producto: consulta por ID, selector de cantidad, carrito, favoritos y reseñas.

document.addEventListener('DOMContentLoaded', () => {
    'use strict';

    const CLAVE_CARRITO_INVITADO = 'storemx_cart_guest';
    const Auth = window.StoreMX?.Auth;
    const API = window.StoreMX?.API;
    const UI = window.StoreMX?.UI;

    const feedbackEl = document.getElementById('product-feedback');
    const loadingEl = document.getElementById('product-loading');
    const notFoundEl = document.getElementById('product-not-found');
    const notFoundMsgEl = document.getElementById('product-not-found-message');
    const detailCardEl = document.getElementById('product-detail-card');

    const mediaEl = document.getElementById('product-media');
    const galleryThumbsEl = document.getElementById('product-gallery-thumbs');
    const breadcrumbCategoryEl = document.getElementById('breadcrumb-category');
    const breadcrumbProductEl = document.getElementById('breadcrumb-product');
    const categoryEl = document.getElementById('product-category');
    const stockBadgeEl = document.getElementById('product-stock-badge');
    const brandEl = document.getElementById('product-brand');
    const titleEl = document.getElementById('product-title');
    const priceEl = document.getElementById('product-price');
    const stockTextEl = document.getElementById('product-stock-text');
    const descriptionEl = document.getElementById('product-description');
    const variantsEl = document.getElementById('product-variants');
    const variantSummaryEl = document.getElementById('product-variant-summary');
    const specsEl = document.getElementById('product-specs');
    const relatedSectionEl = document.getElementById('product-related-section');
    const relatedGridEl = document.getElementById('product-related-grid');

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
    let variantesSeleccionadas = {};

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
        marca.textContent = producto.brand || 'Bike Store MX';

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
        if (relatedSectionEl) relatedSectionEl.hidden = true;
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

    const normalizarClaveCategoria = (texto = '') => String(texto || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();

    const obtenerImagenesGaleria = (producto, categoriaNombre) => {
        const attrs = producto?.attributes && typeof producto.attributes === 'object'
            ? producto.attributes
            : {};
        const principal = typeof producto.image_url === 'string' && producto.image_url.trim()
            ? producto.image_url.trim()
            : (UI && typeof UI.obtenerImagenPorCategoria === 'function'
                ? UI.obtenerImagenPorCategoria(categoriaNombre)
                : '../assets/img/hero-bike.webp');

        const candidatas = [principal];
        if (Array.isArray(attrs.gallery)) {
            attrs.gallery.forEach((src) => {
                if (typeof src === 'string' && src.trim()) candidatas.push(src.trim());
            });
        }

        const catNorm = normalizarClaveCategoria(categoriaNombre);
        const esBicicleta = catNorm.includes('bicicleta') || catNorm.includes('montana') || catNorm.includes('ruta');
        const extrasLocales = esBicicleta
            ? ['assets/img/cat-bicicletas.webp', 'assets/img/blog-montana.jpg', 'assets/img/banner-taller.jpg', 'assets/img/blog-ruta.jpg']
            : ['assets/img/banner-taller.jpg', 'assets/img/cat-refacciones.webp', 'assets/img/cat-accesorios.webp'];

        extrasLocales.forEach((ruta) => {
            const urlResuelta = UI && typeof UI.resolverRutaAsset === 'function'
                ? UI.resolverRutaAsset(ruta)
                : `../${ruta}`;
            candidatas.push(urlResuelta);
        });

        const unicas = [];
        const vistas = new Set();
        candidatas.forEach((url) => {
            if (!url || vistas.has(url)) return;
            vistas.add(url);
            unicas.push(url);
        });
        return unicas.slice(0, 4);
    };

    const renderizarGaleria = (producto, categoriaNombre) => {
        const imagenes = obtenerImagenesGaleria(producto, categoriaNombre);
        const imgPrincipal = document.createElement('img');
        imgPrincipal.className = 'product-detail-image';
        imgPrincipal.alt = producto.name || 'Producto Bike Store MX';
        imgPrincipal.decoding = 'async';

        const aplicarSrcPrincipal = (url) => {
            delete imgPrincipal.dataset.fallbackApplied;
            if (UI && typeof UI.aplicarImagenSegura === 'function') {
                UI.aplicarImagenSegura(imgPrincipal, url, categoriaNombre);
            } else {
                imgPrincipal.addEventListener('error', () => {
                    imgPrincipal.replaceWith(crearFallbackImagen(producto));
                }, { once: true });
                imgPrincipal.src = url;
            }
        };

        aplicarSrcPrincipal(imagenes[0]);
        mediaEl.replaceChildren(imgPrincipal);

        if (!galleryThumbsEl) return;
        if (imagenes.length <= 1) {
            galleryThumbsEl.hidden = true;
            galleryThumbsEl.replaceChildren();
            return;
        }

        const botones = [];
        imagenes.forEach((url, idx) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `product-thumb-btn${idx === 0 ? ' is-active' : ''}`;
            btn.setAttribute('aria-label', `Ver imagen ${idx + 1} de ${producto.name || 'producto'}`);
            btn.setAttribute('aria-pressed', String(idx === 0));

            const thumb = document.createElement('img');
            thumb.alt = `${producto.name || 'Producto'} vista ${idx + 1}`;
            thumb.loading = 'lazy';
            thumb.decoding = 'async';
            if (UI && typeof UI.aplicarImagenSegura === 'function') {
                UI.aplicarImagenSegura(thumb, url, categoriaNombre);
            } else {
                thumb.src = url;
            }

            btn.appendChild(thumb);
            btn.addEventListener('click', () => {
                aplicarSrcPrincipal(url);
                botones.forEach((b) => {
                    const activo = b === btn;
                    b.classList.toggle('is-active', activo);
                    b.setAttribute('aria-pressed', String(activo));
                });
            });

            botones.push(btn);
        });

        galleryThumbsEl.replaceChildren(...botones);
        galleryThumbsEl.hidden = false;
    };

    const actualizarResumenVariantes = () => {
        if (!variantSummaryEl) return;
        const partes = Object.entries(variantesSeleccionadas)
            .filter(([, val]) => Boolean(val))
            .map(([grupo, val]) => `${grupo}: ${val}`);
        if (partes.length === 0) {
            variantSummaryEl.hidden = true;
            variantSummaryEl.textContent = '';
            return;
        }
        variantSummaryEl.textContent = `Configuración seleccionada — ${partes.join(' · ')}`;
        variantSummaryEl.hidden = false;
    };

    const renderizarVariantes = (producto, categoriaNombre) => {
        if (!variantsEl) return;
        const attrs = producto?.attributes && typeof producto.attributes === 'object'
            ? producto.attributes
            : {};
        const catNorm = normalizarClaveCategoria(categoriaNombre);
        const esBicicleta = catNorm.includes('bicicleta') || catNorm.includes('montana') || catNorm.includes('ruta');
        const esRopa = catNorm.includes('ropa') || catNorm.includes('casco') || catNorm.includes('accesorio');

        const grupos = [];
        if (Array.isArray(attrs.sizes) && attrs.sizes.length > 0) {
            grupos.push({ nombre: 'Talla', opciones: attrs.sizes.map(String) });
        } else if (esBicicleta || esRopa) {
            grupos.push({ nombre: 'Talla', opciones: ['S', 'M', 'L'] });
        }

        if (Array.isArray(attrs.wheel_sizes) && attrs.wheel_sizes.length > 0) {
            grupos.push({ nombre: 'Rodada', opciones: attrs.wheel_sizes.map(String) });
        } else if (esBicicleta) {
            grupos.push({ nombre: 'Rodada', opciones: ['27.5"', '29"'] });
        }

        if (Array.isArray(attrs.colors) && attrs.colors.length > 0) {
            grupos.push({ nombre: 'Color', opciones: attrs.colors.map(String) });
        } else {
            grupos.push({
                nombre: 'Color',
                opciones: esBicicleta
                    ? ['Verde Bosque', 'Negro Carbón', 'Café Cuero']
                    : ['Negro Carbón', 'Verde Bosque']
            });
        }

        variantesSeleccionadas = {};
        if (grupos.length === 0) {
            variantsEl.hidden = true;
            variantsEl.replaceChildren();
            actualizarResumenVariantes();
            return;
        }

        const frag = document.createDocumentFragment();
        grupos.forEach((grupo) => {
            const box = document.createElement('div');
            box.className = 'product-variant-group';

            const label = document.createElement('span');
            label.className = 'product-variant-label';
            label.textContent = grupo.nombre;

            const optsWrap = document.createElement('div');
            optsWrap.className = 'product-variant-options';
            optsWrap.setAttribute('role', 'group');
            optsWrap.setAttribute('aria-label', `Seleccionar ${grupo.nombre}`);

            const pills = [];
            grupo.opciones.forEach((opcion, idx) => {
                const pill = document.createElement('button');
                pill.type = 'button';
                pill.className = `product-variant-pill${idx === 0 ? ' is-active' : ''}`;
                pill.textContent = opcion;
                pill.setAttribute('aria-pressed', String(idx === 0));
                if (idx === 0) {
                    variantesSeleccionadas[grupo.nombre] = opcion;
                }

                pill.addEventListener('click', () => {
                    variantesSeleccionadas[grupo.nombre] = opcion;
                    pills.forEach((p) => {
                        const activo = p === pill;
                        p.classList.toggle('is-active', activo);
                        p.setAttribute('aria-pressed', String(activo));
                    });
                    actualizarResumenVariantes();
                });

                pills.push(pill);
                optsWrap.appendChild(pill);
            });

            box.append(label, optsWrap);
            frag.appendChild(box);
        });

        variantsEl.replaceChildren(frag);
        variantsEl.hidden = false;
        actualizarResumenVariantes();
    };

    const renderizarEspecificaciones = (producto, categoriaNombre) => {
        const attrs = producto?.attributes && typeof producto.attributes === 'object'
            ? producto.attributes
            : {};
        const catNorm = normalizarClaveCategoria(categoriaNombre);
        const esBicicleta = catNorm.includes('bicicleta') || catNorm.includes('montana') || catNorm.includes('ruta');

        const campos = [
            { etiqueta: 'SKU', valor: producto.sku },
            { etiqueta: 'Marca', valor: producto.brand },
            { etiqueta: 'Categoría', valor: categoriaNombre },
            { etiqueta: 'Tipo', valor: producto.type || attrs.type },
            { etiqueta: 'Cuadro / Material', valor: attrs.cuadro || attrs.frame || attrs.material || (esBicicleta ? 'Aluminio ligero hidroformado' : '') },
            { etiqueta: 'Transmisión', valor: attrs.transmision || attrs.drivetrain || (esBicicleta ? 'Cambios de precisión multipaso' : '') },
            { etiqueta: 'Frenos', valor: attrs.frenos || attrs.brakes || (esBicicleta ? 'Disco hidráulico / mecánico' : '') },
            { etiqueta: 'Rodada / Medida', valor: attrs.rodada || attrs.wheel_size || producto.size || attrs.size },
            { etiqueta: 'Peso aproximado', valor: attrs.peso || attrs.weight },
            { etiqueta: 'Garantía', valor: attrs.garantia || '12 meses Bike Store MX' }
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

    const renderizarRelacionados = (relacionados = []) => {
        if (!relatedSectionEl || !relatedGridEl) return;
        if (!Array.isArray(relacionados) || relacionados.length === 0) {
            relatedSectionEl.hidden = true;
            relatedGridEl.replaceChildren();
            return;
        }

        const frag = document.createDocumentFragment();
        relacionados.forEach((item) => {
            const card = document.createElement('article');
            card.className = 'product-related-card';

            const media = document.createElement('div');
            media.className = 'product-related-media';
            const img = document.createElement('img');
            img.alt = item.name || 'Producto relacionado';
            img.loading = 'lazy';
            img.decoding = 'async';
            const cat = item?.categories?.name || item?.category_name || 'Catálogo';
            if (UI && typeof UI.aplicarImagenSegura === 'function') {
                UI.aplicarImagenSegura(img, item.image_url, cat);
            } else if (item.image_url) {
                img.src = item.image_url;
            }
            media.appendChild(img);

            const body = document.createElement('div');
            body.className = 'product-related-body';

            const brand = document.createElement('span');
            brand.className = 'product-related-brand';
            brand.textContent = item.brand || cat;

            const title = document.createElement('h3');
            title.className = 'product-related-title';
            title.textContent = item.name || 'Producto Bike Store MX';

            const price = document.createElement('span');
            price.className = 'product-related-price';
            price.textContent = `${formateadorPrecio.format(Number(item.price) || 0)} MXN`;

            const link = document.createElement('a');
            link.className = 'btn-nav product-related-link';
            link.href = Auth.resolverRutaVista(`product.html?id=${encodeURIComponent(item.id)}`);
            link.textContent = 'Ver detalle';

            body.append(brand, title, price, link);
            card.append(media, body);
            frag.appendChild(card);
        });

        relatedGridEl.replaceChildren(frag);
        relatedSectionEl.hidden = false;
    };

    const actualizarMetaTag = (selector, attr, valor) => {
        const el = document.querySelector(selector);
        if (el && valor) {
            el.setAttribute(attr, String(valor));
        }
    };

    const actualizarSeoProducto = (producto, categoriaNombre, resenas = []) => {
        if (!producto) return;
        const titulo = `${producto.name || 'Producto'} | Bike Store MX`;
        const descripcion = (producto.description && String(producto.description).trim()) ||
            `${producto.name || 'Producto'} de ${producto.brand || 'Bike Store MX'} en categoría ${categoriaNombre}.`;

        document.title = titulo;
        actualizarMetaTag('meta[name="description"]', 'content', descripcion);
        actualizarMetaTag('meta[property="og:title"]', 'content', titulo);
        actualizarMetaTag('meta[property="og:description"]', 'content', descripcion);
        actualizarMetaTag('link[rel="canonical"]', 'href', window.location.href);

        const imagenFallback = UI && typeof UI.obtenerImagenPorCategoria === 'function'
            ? UI.obtenerImagenPorCategoria(categoriaNombre)
            : '../assets/img/hero-bike.webp';
        let imagenAbsoluta = imagenFallback;
        try {
            imagenAbsoluta = new URL((producto.image_url || '').trim() || imagenFallback, window.location.href).href;
        } catch {
            imagenAbsoluta = imagenFallback;
        }

        const stockNum = Math.max(0, Number(producto.stock) || 0);
        const schema = {
            '@context': 'https://schema.org',
            '@type': 'Product',
            name: producto.name || 'Producto Bike Store MX',
            sku: producto.sku || String(producto.id || ''),
            description: descripcion,
            image: [imagenAbsoluta],
            brand: {
                '@type': 'Brand',
                name: producto.brand || 'Bike Store MX'
            },
            category: categoriaNombre,
            offers: {
                '@type': 'Offer',
                priceCurrency: 'MXN',
                price: Number(producto.price) || 0,
                availability: stockNum > 0
                    ? 'https://schema.org/InStock'
                    : 'https://schema.org/OutOfStock',
                url: window.location.href
            }
        };

        if (Array.isArray(resenas) && resenas.length > 0) {
            const suma = resenas.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
            schema.aggregateRating = {
                '@type': 'AggregateRating',
                ratingValue: Number((suma / resenas.length).toFixed(1)),
                reviewCount: resenas.length
            };
        }

        let scriptJsonLd = document.getElementById('product-jsonld');
        if (!scriptJsonLd) {
            scriptJsonLd = document.createElement('script');
            scriptJsonLd.id = 'product-jsonld';
            scriptJsonLd.type = 'application/ld+json';
            document.head.appendChild(scriptJsonLd);
        }
        scriptJsonLd.textContent = JSON.stringify(schema);
    };

    const renderizarProducto = (producto) => {
        productoActual = producto;
        const stock = obtenerStockDisponible();
        const disponible = stock > 0;
        const categoriaNombre = producto?.categories?.name || producto?.category_name || 'Catálogo';

        actualizarSeoProducto(producto, categoriaNombre, resenasActuales);

        if (breadcrumbCategoryEl) {
            breadcrumbCategoryEl.textContent = categoriaNombre;
            breadcrumbCategoryEl.href = Auth.resolverRutaVista(
                `catalog.html?category=${encodeURIComponent(categoriaNombre)}`
            );
        }
        if (breadcrumbProductEl) {
            breadcrumbProductEl.textContent = producto.name || 'Producto';
        }

        renderizarGaleria(producto, categoriaNombre);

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
        priceEl.textContent = `${formateadorPrecio.format(Number(producto.price) || 0)} MXN`;
        stockTextEl.textContent = disponible
            ? `${stock} ${stock === 1 ? 'unidad disponible' : 'unidades disponibles'}`
            : 'Sin existencias';
        descriptionEl.textContent = producto.description || 'Producto seleccionado del catálogo Bike Store MX.';

        renderizarVariantes(producto, categoriaNombre);
        renderizarEspecificaciones(producto, categoriaNombre);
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
            autor.textContent = resena.author || 'Cliente Bike Store MX';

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

    const cargarResenas = async (producto) => {
        try {
            const res = await API.get(`/products/${encodeURIComponent(producto.id)}/reviews`, {
                conAuth: false
            });
            resenasActuales = Array.isArray(res?.data) ? res.data : [];
        } catch {
            resenasActuales = Array.isArray(producto?.reviews) ? producto.reviews : [];
        }
        renderizarResenas();
        actualizarFormularioResena();
        const categoriaNombre = producto?.categories?.name || producto?.category_name || 'Catálogo';
        actualizarSeoProducto(producto, categoriaNombre, resenasActuales);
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
        if (relatedSectionEl) relatedSectionEl.hidden = true;
        limpiarBanner(feedbackEl);

        try {
            const resProducto = await API.get(`/products/${encodeURIComponent(productId)}`, {
                conAuth: false,
                cacheTtlMs: 60000
            });
            const producto = resProducto?.data || null;

            if (!producto) {
                mostrarNoEncontrado('No encontramos el producto solicitado o ya no está disponible.');
                return;
            }

            renderizarProducto(producto);
            renderizarRelacionados(producto.related_products || []);
            window.StoreMX?.Charts?.renderizarProducto(producto, []);
            await cargarEstadoFavorito();
            await cargarResenas(producto);
        } catch (error) {
            if (error.status === 404) {
                mostrarNoEncontrado('No encontramos el producto solicitado o ya no está disponible.');
                return;
            }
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
            window.dispatchEvent(new CustomEvent('storemx:cart-updated'));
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
            window.dispatchEvent(new CustomEvent('storemx:cart-updated'));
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
            'Cliente Bike Store MX';

        submitReviewBtn.disabled = true;
        submitReviewBtn.textContent = 'Publicando...';

        try {
            const res = await API.post(`/products/${encodeURIComponent(productoActual.id)}/reviews`, {
                rating,
                comment
            });
            const nuevaResena = {
                author: autor,
                rating,
                comment,
                created_at: new Date().toISOString(),
                ...(res?.data || {})
            };

            resenasActuales.unshift(nuevaResena);
            renderizarResenas();
            if (productoActual) {
                const catNombre = productoActual?.categories?.name || productoActual?.category_name || 'Catálogo';
                actualizarSeoProducto(productoActual, catNombre, resenasActuales);
            }
            reviewFormEl.reset();
            mostrarBanner(reviewFeedbackEl, res?.message || '¡Gracias! Tu reseña fue publicada.', 'success');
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
