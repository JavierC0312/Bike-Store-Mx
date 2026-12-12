// Bike Store MX-frontend/js/blog.js
// Lógica del blog comunitario: listado público, filtros, lector completo en modal, comentarios y creación para vendedores.

document.addEventListener('DOMContentLoaded', () => {
    'use strict';

    const Auth = window.StoreMX?.Auth;
    const API = window.StoreMX?.API;
    const UI = window.StoreMX?.UI;

    const filtersForm = document.getElementById('blog-filters');
    const searchInput = document.getElementById('blog-search');
    const topicSelect = document.getElementById('blog-topic');
    const sortSelect = document.getElementById('blog-sort');
    const clearFiltersBtn = document.getElementById('blog-clear-filters');
    const resetEmptyBtn = document.getElementById('blog-reset-empty');

    const sellerBox = document.getElementById('blog-seller-box');
    const toggleSellerFormBtn = document.getElementById('btn-toggle-seller-form');
    const sellerForm = document.getElementById('blog-seller-form');
    const sellerFeedback = document.getElementById('blog-seller-feedback');
    const postTitleInput = document.getElementById('post-title');
    const postContentInput = document.getElementById('post-content');
    const submitPostBtn = document.getElementById('btn-submit-post');

    const countEl = document.getElementById('blog-count');
    const feedbackEl = document.getElementById('blog-feedback');
    const loadingEl = document.getElementById('blog-loading');
    const emptyEl = document.getElementById('blog-empty');
    const emptyMsgEl = document.getElementById('blog-empty-message');
    const gridEl = document.getElementById('blog-grid');

    const modalBackdrop = document.getElementById('blog-modal-backdrop');
    const modalEl = document.getElementById('blog-modal');
    const modalCloseBtn = document.getElementById('blog-modal-close');
    const modalTopicEl = document.getElementById('blog-modal-topic');
    const modalTitleEl = document.getElementById('blog-modal-title');
    const modalMetaEl = document.getElementById('blog-modal-meta');
    const modalMediaEl = document.getElementById('blog-modal-media');
    const modalContentEl = document.getElementById('blog-modal-content');

    const commentsLoadingEl = document.getElementById('blog-comments-loading');
    const commentsListEl = document.getElementById('blog-comments-list');
    const commentAuthNoticeEl = document.getElementById('blog-comment-auth-notice');
    const commentFormEl = document.getElementById('blog-comment-form');
    const commentFeedbackEl = document.getElementById('blog-comment-feedback');
    const commentInputEl = document.getElementById('blog-comment-input');
    const submitCommentBtn = document.getElementById('btn-submit-comment');

    if (!gridEl || !API || !Auth) return;

    let articulos = [];
    let articuloActivo = null;
    let comentariosActivos = [];
    let ultimoElementoEnfocado = null;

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

    const limpiarBanner = (contenedor) => {
        contenedor.className = 'alert-banner';
        contenedor.replaceChildren();
        contenedor.setAttribute('role', 'status');
    };

    const mostrarBanner = (contenedor, mensaje, tipo = 'info') => {
        contenedor.className = `alert-banner is-visible alert-${tipo}`;
        contenedor.setAttribute('role', tipo === 'error' ? 'alert' : 'status');
        contenedor.textContent = mensaje;
    };

    const obtenerAutor = (post) => {
        return post?.users?.first_name || post?.author_name || 'Equipo Bike Store MX';
    };

    const formatearFecha = (fechaIso) => {
        if (!fechaIso) return 'Publicación reciente';
        const fecha = new Date(fechaIso);
        if (Number.isNaN(fecha.getTime())) return 'Publicación reciente';
        return fecha.toLocaleDateString('es-MX', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    };

    const calcularTiempoLectura = (contenido) => {
        const palabras = String(contenido || '').trim().split(/\s+/).filter(Boolean).length;
        const minutos = Math.max(1, Math.ceil(palabras / 180));
        return `${minutos} min lectura`;
    };

    const inferirTema = (post) => {
        if (post?.topic || post?.category) {
            return String(post.topic || post.category).trim();
        }
        const texto = normalizarTexto(`${post?.title || ''} ${post?.content || ''}`);
        if (texto.includes('mecanica') || texto.includes('freno') || texto.includes('cadena') || texto.includes('ajuste') || texto.includes('taller')) {
            return 'Mecánica';
        }
        if (texto.includes('montana') || texto.includes('mtb') || texto.includes('trail') || texto.includes('sendero')) {
            return 'Montaña';
        }
        if (texto.includes('urbano') || texto.includes('ciudad') || texto.includes('ciclovia')) {
            return 'Urbano';
        }
        if (texto.includes('ruta') || texto.includes('carretera') || texto.includes('kilometro')) {
            return 'Ruta';
        }
        return 'Comunidad';
    };

    const crearResumen = (contenido, limite = 155) => {
        const textoLimpio = String(contenido || '').replace(/\s+/g, ' ').trim();
        if (textoLimpio.length <= limite) return textoLimpio;
        return `${textoLimpio.slice(0, limite).trimEnd()}...`;
    };

    const crearFallbackMedia = (post, tema) => {
        const fallback = document.createElement('div');
        fallback.className = 'blog-card-fallback';

        const eyebrow = document.createElement('span');
        eyebrow.className = 'blog-card-fallback-eyebrow';
        eyebrow.textContent = `Bike Store MX · ${tema}`;

        const titulo = document.createElement('span');
        titulo.className = 'blog-card-fallback-title';
        titulo.textContent = post.title || 'Artículo de ciclismo';

        fallback.append(eyebrow, titulo);
        return fallback;
    };

    const actualizarPanelVendedor = () => {
        const esVendedor = Auth.estaAutenticado() && Auth.obtenerRolUsuario().id === 3;
        sellerBox.hidden = !esVendedor;
        if (!esVendedor) {
            sellerForm.hidden = true;
            toggleSellerFormBtn.setAttribute('aria-expanded', 'false');
        }
    };

    const actualizarEstadoComentarios = () => {
        limpiarBanner(commentFeedbackEl);

        if (!Auth.estaAutenticado()) {
            commentFormEl.hidden = true;
            commentAuthNoticeEl.hidden = false;
            commentAuthNoticeEl.replaceChildren(
                document.createTextNode('Para comentar en este artículo debes iniciar sesión con una cuenta de cliente. ')
            );
            const link = document.createElement('a');
            link.className = 'home-inline-link';
            link.href = Auth.resolverRutaVista('login.html?redirect=blog.html');
            link.textContent = 'Iniciar sesión';
            commentAuthNoticeEl.appendChild(link);
            return;
        }

        const rol = Auth.obtenerRolUsuario();
        if (rol.id !== 2) {
            commentFormEl.hidden = true;
            commentAuthNoticeEl.hidden = false;
            commentAuthNoticeEl.textContent = 'Solo las cuentas con rol de cliente pueden publicar comentarios en el blog.';
            return;
        }

        commentAuthNoticeEl.hidden = true;
        commentFormEl.hidden = false;
    };

    const renderizarComentarios = () => {
        if (comentariosActivos.length === 0) {
            const empty = document.createElement('p');
            empty.className = 'review-empty';
            empty.textContent = 'Aún no hay comentarios en este artículo. ¡Sé el primero en opinar!';
            commentsListEl.replaceChildren(empty);
            return;
        }

        const fragmento = document.createDocumentFragment();
        comentariosActivos.forEach((comentario) => {
            const item = document.createElement('article');
            item.className = 'review-item';

            const header = document.createElement('div');
            header.className = 'review-item-header';

            const autor = document.createElement('span');
            autor.className = 'review-author';
            autor.textContent = comentario?.users?.first_name || comentario?.author || 'Cliente Bike Store MX';

            const fecha = document.createElement('time');
            fecha.className = 'review-date';
            fecha.textContent = formatearFecha(comentario.created_at);

            header.append(autor, fecha);

            const texto = document.createElement('p');
            texto.className = 'review-comment';
            texto.textContent = comentario.content || '';

            item.append(header, texto);
            fragmento.appendChild(item);
        });

        commentsListEl.replaceChildren(fragmento);
    };

    const cargarComentarios = async (postId) => {
        commentsLoadingEl.hidden = false;
        commentsListEl.replaceChildren();
        comentariosActivos = [];

        try {
            const res = await API.get(`/blog/${encodeURIComponent(postId)}/comments`, { conAuth: false });
            comentariosActivos = Array.isArray(res?.data) ? res.data : [];
            renderizarComentarios();
        } catch (error) {
            const errMsg = document.createElement('p');
            errMsg.className = 'review-empty';
            errMsg.textContent = error.message || 'No se pudieron cargar los comentarios.';
            commentsListEl.replaceChildren(errMsg);
        } finally {
            commentsLoadingEl.hidden = true;
        }
    };

    const abrirArticulo = async (post, botonOrigen = null) => {
        articuloActivo = post;
        ultimoElementoEnfocado = botonOrigen || document.activeElement;

        const tema = inferirTema(post);
        modalTopicEl.textContent = tema;
        modalTitleEl.textContent = post.title || 'Artículo sin título';

        const autorSpan = document.createElement('span');
        autorSpan.textContent = `Por ${obtenerAutor(post)}`;

        const fechaSpan = document.createElement('span');
        fechaSpan.textContent = formatearFecha(post.created_at);

        const lecturaSpan = document.createElement('span');
        lecturaSpan.textContent = calcularTiempoLectura(post.content);

        modalMetaEl.replaceChildren(autorSpan, fechaSpan, lecturaSpan);

        if (UI && typeof UI.aplicarImagenSegura === 'function') {
            const img = document.createElement('img');
            img.className = 'blog-modal-image';
            img.alt = post.title || 'Imagen del artículo';
            img.decoding = 'async';
            UI.aplicarImagenSegura(img, post.image_url, tema);
            modalMediaEl.replaceChildren(img);
            modalMediaEl.hidden = false;
        } else if (post.image_url && typeof post.image_url === 'string' && post.image_url.trim()) {
            const img = document.createElement('img');
            img.className = 'blog-modal-image';
            img.src = post.image_url.trim();
            img.alt = post.title || 'Imagen del artículo';
            img.addEventListener('error', () => {
                modalMediaEl.hidden = true;
                modalMediaEl.replaceChildren();
            });
            modalMediaEl.replaceChildren(img);
            modalMediaEl.hidden = false;
        } else {
            modalMediaEl.hidden = true;
            modalMediaEl.replaceChildren();
        }

        const parrafos = String(post.content || '')
            .split(/\n+/)
            .map((linea) => linea.trim())
            .filter(Boolean);

        const fragContenido = document.createDocumentFragment();
        if (parrafos.length === 0) {
            const p = document.createElement('p');
            p.textContent = 'Sin contenido disponible.';
            fragContenido.appendChild(p);
        } else {
            parrafos.forEach((textoParrafo) => {
                const p = document.createElement('p');
                p.textContent = textoParrafo;
                fragContenido.appendChild(p);
            });
        }
        modalContentEl.replaceChildren(fragContenido);

        commentFormEl.reset();
        actualizarEstadoComentarios();

        modalBackdrop.hidden = false;
        document.body.classList.add('modal-open');
        modalEl.focus();

        await cargarComentarios(post.id);
    };

    const cerrarModal = () => {
        if (modalBackdrop.hidden) return;
        modalBackdrop.hidden = true;
        document.body.classList.remove('modal-open');
        articuloActivo = null;

        if (ultimoElementoEnfocado && typeof ultimoElementoEnfocado.focus === 'function') {
            ultimoElementoEnfocado.focus();
        }
        ultimoElementoEnfocado = null;
    };

    const crearTarjetaArticulo = (post) => {
        const card = document.createElement('article');
        card.className = 'blog-card';

        const tema = inferirTema(post);

        const media = document.createElement('div');
        media.className = 'blog-card-media';

        if (UI && typeof UI.aplicarImagenSegura === 'function') {
            const img = document.createElement('img');
            img.className = 'blog-card-image';
            img.alt = post.title || 'Artículo Bike Store MX';
            img.loading = 'lazy';
            img.decoding = 'async';
            UI.aplicarImagenSegura(img, post.image_url, tema);
            media.appendChild(img);
        } else if (post.image_url && typeof post.image_url === 'string' && post.image_url.trim()) {
            const img = document.createElement('img');
            img.className = 'blog-card-image';
            img.src = post.image_url.trim();
            img.alt = post.title || 'Artículo Bike Store MX';
            img.loading = 'lazy';
            img.decoding = 'async';
            img.addEventListener('error', () => {
                img.replaceWith(crearFallbackMedia(post, tema));
            });
            media.appendChild(img);
        } else {
            media.appendChild(crearFallbackMedia(post, tema));
        }

        const badge = document.createElement('span');
        badge.className = 'blog-topic-badge';
        badge.textContent = tema;
        media.appendChild(badge);

        const body = document.createElement('div');
        body.className = 'blog-card-body';

        const meta = document.createElement('div');
        meta.className = 'blog-card-meta';
        const autor = document.createElement('span');
        autor.textContent = obtenerAutor(post);
        const fecha = document.createElement('span');
        fecha.textContent = formatearFecha(post.created_at);
        const lectura = document.createElement('span');
        lectura.textContent = calcularTiempoLectura(post.content);
        meta.append(autor, fecha, lectura);

        const title = document.createElement('h2');
        title.className = 'blog-card-title';
        title.textContent = post.title || 'Artículo sin título';

        const excerpt = document.createElement('p');
        excerpt.className = 'blog-card-excerpt';
        excerpt.textContent = crearResumen(post.summary || post.content || '');

        body.append(meta, title, excerpt);

        const footer = document.createElement('div');
        footer.className = 'blog-card-footer';

        const btnLeer = document.createElement('button');
        btnLeer.type = 'button';
        btnLeer.className = 'btn-detail blog-read-btn';
        btnLeer.textContent = 'Leer artículo completo';
        btnLeer.addEventListener('click', () => abrirArticulo(post, btnLeer));

        footer.appendChild(btnLeer);
        card.append(media, body, footer);
        return card;
    };

    const obtenerArticulosFiltrados = () => {
        const termino = normalizarTexto(searchInput.value);
        const temaSeleccionado = normalizarTexto(topicSelect.value);
        const orden = sortSelect.value;

        const filtrados = articulos.filter((post) => {
            const temaPost = normalizarTexto(inferirTema(post));
            if (temaSeleccionado && temaPost !== temaSeleccionado) {
                return false;
            }

            if (termino) {
                const titulo = normalizarTexto(post.title);
                const contenido = normalizarTexto(post.content);
                const autor = normalizarTexto(obtenerAutor(post));
                if (!titulo.includes(termino) && !contenido.includes(termino) && !autor.includes(termino)) {
                    return false;
                }
            }

            return true;
        });

        filtrados.sort((a, b) => {
            if (orden === 'title-asc') {
                return String(a.title || '').localeCompare(String(b.title || ''), 'es');
            }
            const fechaA = a.created_at ? new Date(a.created_at).getTime() : 0;
            const fechaB = b.created_at ? new Date(b.created_at).getTime() : 0;
            return orden === 'oldest' ? fechaA - fechaB : fechaB - fechaA;
        });

        return filtrados;
    };

    const renderizarBlog = () => {
        const filtrados = obtenerArticulosFiltrados();
        const total = articulos.length;

        if (total === 0) {
            countEl.textContent = '0 artículos publicados';
            emptyMsgEl.textContent = 'Aún no hay artículos aprobados en el blog comunitario.';
            emptyEl.hidden = false;
            gridEl.replaceChildren();
            return;
        }

        countEl.textContent = `Mostrando ${filtrados.length} de ${total} ${total === 1 ? 'artículo' : 'artículos'}`;

        if (filtrados.length === 0) {
            emptyMsgEl.textContent = 'Intenta con otra búsqueda o restablece los filtros para ver todos los artículos.';
            emptyEl.hidden = false;
            gridEl.replaceChildren();
            return;
        }

        emptyEl.hidden = true;
        const fragmento = document.createDocumentFragment();
        filtrados.forEach((post) => {
            fragmento.appendChild(crearTarjetaArticulo(post));
        });
        gridEl.replaceChildren(fragmento);
    };

    const cargarArticulos = async () => {
        loadingEl.hidden = false;
        emptyEl.hidden = true;
        limpiarBanner(feedbackEl);

        try {
            const res = await API.get('/blog', { conAuth: false });
            articulos = Array.isArray(res?.data) ? res.data : [];
            renderizarBlog();

            const postParam = new URLSearchParams(window.location.search).get('post');
            if (postParam) {
                const encontrado = articulos.find(
                    (p) => String(p.id) === postParam || String(p.slug) === postParam
                );
                if (encontrado) {
                    abrirArticulo(encontrado);
                }
            }
        } catch (error) {
            articulos = [];
            countEl.textContent = 'No se pudo cargar el blog';
            gridEl.replaceChildren();
            const mensaje = error instanceof TypeError
                ? 'Error de conexión con el servidor. Verifica que la API esté activa en el puerto 3000.'
                : (error.message || 'No se pudieron obtener las publicaciones.');
            mostrarBanner(feedbackEl, mensaje, 'error');
        } finally {
            loadingEl.hidden = true;
        }
    };

    const limpiarFiltros = () => {
        searchInput.value = '';
        topicSelect.value = '';
        sortSelect.value = 'recent';
        renderizarBlog();
    };

    // Eventos de filtros
    filtersForm.addEventListener('submit', (event) => {
        event.preventDefault();
        renderizarBlog();
    });
    searchInput.addEventListener('input', renderizarBlog);
    topicSelect.addEventListener('change', renderizarBlog);
    sortSelect.addEventListener('change', renderizarBlog);
    clearFiltersBtn.addEventListener('click', limpiarFiltros);
    resetEmptyBtn.addEventListener('click', limpiarFiltros);

    // Eventos de modal
    modalCloseBtn.addEventListener('click', cerrarModal);
    modalBackdrop.addEventListener('click', (event) => {
        if (event.target === modalBackdrop) {
            cerrarModal();
        }
    });
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && !modalBackdrop.hidden) {
            cerrarModal();
        }
    });

    // Publicar comentario (solo cliente autenticado)
    commentFormEl.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (!articuloActivo) return;
        limpiarBanner(commentFeedbackEl);

        if (!Auth.estaAutenticado() || Auth.obtenerRolUsuario().id !== 2) {
            actualizarEstadoComentarios();
            return;
        }

        const content = commentInputEl.value.trim();
        if (content.length < 3) {
            mostrarBanner(commentFeedbackEl, 'Escribe un comentario de al menos 3 caracteres.', 'error');
            commentInputEl.focus();
            return;
        }

        submitCommentBtn.disabled = true;
        submitCommentBtn.textContent = 'Publicando...';

        try {
            const res = await API.post(`/blog/${encodeURIComponent(articuloActivo.id)}/comments`, {
                content
            });
            const usuario = Auth.obtenerUsuario();
            const nuevoComentario = {
                content,
                created_at: res?.data?.created_at || new Date().toISOString(),
                users: { first_name: usuario?.first_name || 'Cliente' }
            };
            comentariosActivos.unshift(nuevoComentario);
            renderizarComentarios();
            commentFormEl.reset();
            mostrarBanner(commentFeedbackEl, res?.message || 'Comentario publicado.', 'success');
            notificar('Comentario publicado.', 'success');
        } catch (error) {
            mostrarBanner(commentFeedbackEl, error.message || 'No se pudo publicar el comentario.', 'error');
        } finally {
            submitCommentBtn.disabled = false;
            submitCommentBtn.textContent = 'Publicar comentario';
        }
    });

    // Crear artículo (solo vendedor)
    toggleSellerFormBtn.addEventListener('click', () => {
        const mostrar = sellerForm.hidden;
        sellerForm.hidden = !mostrar;
        toggleSellerFormBtn.setAttribute('aria-expanded', String(mostrar));
        toggleSellerFormBtn.textContent = mostrar ? 'Ocultar formulario' : 'Redactar artículo';
        if (mostrar) {
            postTitleInput.focus();
        }
    });

    sellerForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        limpiarBanner(sellerFeedback);

        if (!Auth.estaAutenticado() || Auth.obtenerRolUsuario().id !== 3) {
            actualizarPanelVendedor();
            return;
        }

        const title = postTitleInput.value.trim();
        const content = postContentInput.value.trim();

        if (title.length < 5) {
            mostrarBanner(sellerFeedback, 'El título debe tener al menos 5 caracteres.', 'error');
            postTitleInput.focus();
            return;
        }

        if (content.length < 20) {
            mostrarBanner(sellerFeedback, 'El contenido debe tener al menos 20 caracteres.', 'error');
            postContentInput.focus();
            return;
        }

        submitPostBtn.disabled = true;
        submitPostBtn.textContent = 'Enviando...';

        try {
            const res = await API.post('/blog', { title, content });
            const creado = res?.data;
            if (creado?.id !== undefined && creado?.id !== null) {
                try {
                    const rawCola = localStorage.getItem('storemx_blog_pending_queue');
                    const cola = rawCola ? JSON.parse(rawCola) : [];
                    const usuario = Auth.obtenerUsuario();
                    const listaCola = Array.isArray(cola) ? cola.filter((p) => String(p.id) !== String(creado.id)) : [];
                    listaCola.unshift({
                        id: creado.id,
                        slug: creado.slug || '',
                        title: creado.title || title,
                        author: usuario?.first_name || 'Vendedor',
                        created_at: creado.created_at || new Date().toISOString()
                    });
                    localStorage.setItem('storemx_blog_pending_queue', JSON.stringify(listaCola.slice(0, 25)));
                } catch {
                    // Ignorar si localStorage no está disponible
                }
            }
            sellerForm.reset();
            const idTexto = creado?.id ? ` ID de blog: ${creado.id}.` : '';
            mostrarBanner(
                sellerFeedback,
                `${res?.message || 'Publicación enviada a revisión.'}${idTexto} Un administrador debe aprobarla para que sea visible.`,
                'success'
            );
            notificar(creado?.id ? `Artículo #${creado.id} enviado a revisión.` : 'Artículo enviado a revisión.', 'success');
        } catch (error) {
            mostrarBanner(sellerFeedback, error.message || 'No se pudo enviar el artículo.', 'error');
        } finally {
            submitPostBtn.disabled = false;
            submitPostBtn.textContent = 'Enviar a revisión';
        }
    });

    window.addEventListener('storemx:session-changed', () => {
        actualizarPanelVendedor();
        if (!modalBackdrop.hidden) {
            actualizarEstadoComentarios();
        }
    });

    actualizarPanelVendedor();
    cargarArticulos();
});
