// Bike Store MX-frontend/js/blog.js
// Lógica del blog comunitario: listado público, filtros, lector completo en modal, comentarios y creación para vendedores.

document.addEventListener('DOMContentLoaded', () => {
    'use strict';

    const Auth = window.StoreMX?.Auth;
    const API = window.StoreMX?.API;
    const UI = window.StoreMX?.UI;
    const Editor = window.StoreMX?.Editor;

    const filtersForm = document.getElementById('blog-filters');
    const searchInput = document.getElementById('blog-search');
    const topicSelect = document.getElementById('blog-topic');
    const sortSelect = document.getElementById('blog-sort');
    const clearFiltersBtn = document.getElementById('blog-clear-filters');
    const resetEmptyBtn = document.getElementById('blog-reset-empty');

    const sellerBox = document.getElementById('blog-seller-box');
    const toggleSellerFormBtn = document.getElementById('btn-toggle-seller-form');
    const editorModalBackdrop = document.getElementById('blog-editor-modal-backdrop');
    const editorModal = document.getElementById('blog-editor-modal');
    const editorModalCloseBtn = document.getElementById('blog-editor-modal-close');
    const cancelPostModalBtn = document.getElementById('btn-cancel-post-modal');
    const sellerForm = document.getElementById('blog-seller-form');
    const sellerFeedback = document.getElementById('blog-seller-feedback');
    const postTitleInput = document.getElementById('post-title');
    const blogEditorHost = document.getElementById('blog-editor-host');
    const blogDocInput = document.getElementById('blog-doc-input');
    const blogImportDocBtn = document.getElementById('btn-blog-import-doc');
    const submitPostBtn = document.getElementById('btn-submit-post');

    const CLAVE_RECUPERACION_BLOG = 'blog_seller';

    const blogEditor = Editor
        ? Editor.crearEditor({
            hostEl: blogEditorHost,
            fileInputEl: blogDocInput,
            importBtnEl: blogImportDocBtn,
            submitBtnEl: submitPostBtn,
            onImportar: (res) => {
                if (res.ok) {
                    const partes = [`Documento "${res.nombre}" importado al editor.`];
                    if (res.imagenesOptimizadas > 0) {
                        partes.push(`${res.imagenesOptimizadas} imagen(es) optimizada(s).`);
                    }
                    if (res.imagenesOmitidas > 0) {
                        partes.push(`${res.imagenesOmitidas} imagen(es) omitida(s) por superar el límite.`);
                    }
                    mostrarBanner(sellerFeedback, partes.join(' '), 'info');
                    notificar('Documento importado correctamente.', 'success');
                } else {
                    mostrarBanner(sellerFeedback, res.error, 'error');
                    notificar(res.error, 'error');
                }
            },
            onLimiteCambio: (stats) => {
                if (stats.excedeLimite) {
                    mostrarBanner(sellerFeedback, stats.motivoExceso, 'error');
                }
            }
        })
        : null;

    const countEl = document.getElementById('blog-count');
    const feedbackEl = document.getElementById('blog-feedback');
    const loadingEl = document.getElementById('blog-loading');
    const emptyEl = document.getElementById('blog-empty');
    const emptyMsgEl = document.getElementById('blog-empty-message');
    const gridEl = document.getElementById('blog-grid');
    const blogPaginationEl = document.getElementById('blog-pagination');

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

    const confirmModalBackdrop = document.getElementById('blog-confirm-modal-backdrop');
    const confirmModal = document.getElementById('blog-confirm-modal');
    const confirmTitleEl = document.getElementById('blog-confirm-title');
    const confirmTextEl = document.getElementById('blog-confirm-text');
    const confirmCancelBtn = document.getElementById('btn-blog-confirm-cancel');
    const confirmOkBtn = document.getElementById('btn-blog-confirm-ok');

    if (!gridEl || !API || !Auth) return;

    const POR_PAGINA_BLOG = 6;
    const MAX_COMENTARIOS_POR_POST = 3;
    const COOLDOWN_COMENTARIO_MS = 30 * 1000;

    let articulos = [];
    let paginaActualBlog = 1;
    let articuloActivo = null;
    let comentariosActivos = [];
    let comentarioEnEdicionId = null;
    let accionConfirmacionPendiente = null;
    let ultimoElementoEnfocado = null;
    let ultimoFocoConfirmacion = null;
    let ultimoFocoEditor = null;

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

    const mostrarBannerConEnlaceLogin = (contenedor, mensaje, redirectArchivo) => {
        contenedor.className = 'alert-banner is-visible alert-error';
        contenedor.setAttribute('role', 'alert');
        contenedor.replaceChildren(document.createTextNode(`${mensaje} `));
        const link = document.createElement('a');
        link.className = 'home-inline-link';
        link.href = Auth.resolverRutaVista(`login.html?redirect=${encodeURIComponent(redirectArchivo)}`);
        link.textContent = 'Iniciar sesión';
        contenedor.appendChild(link);
    };

    const abrirModalEditor = (botonOrigen = null) => {
        if (!editorModalBackdrop || !editorModal) return;
        ultimoFocoEditor = botonOrigen || document.activeElement;
        limpiarBanner(sellerFeedback);
        editorModalBackdrop.hidden = false;
        document.body.classList.add('modal-open');
        editorModal.focus();
        if (postTitleInput) postTitleInput.focus();
    };

    const cerrarModalEditor = () => {
        if (!editorModalBackdrop || editorModalBackdrop.hidden) return;
        editorModalBackdrop.hidden = true;
        if (modalBackdrop.hidden && (!confirmModalBackdrop || confirmModalBackdrop.hidden)) {
            document.body.classList.remove('modal-open');
        }
        if (ultimoFocoEditor && typeof ultimoFocoEditor.focus === 'function') {
            ultimoFocoEditor.focus();
        }
        ultimoFocoEditor = null;
    };

    const restaurarBorradorRecuperacion = () => {
        if (!Editor || !blogEditor) return false;
        const recuperado = Editor.leerBorradorRecuperacion(CLAVE_RECUPERACION_BLOG);
        if (!recuperado || (!recuperado.title && !recuperado.content)) return false;
        postTitleInput.value = recuperado.title || '';
        blogEditor.establecerHtml(recuperado.content || '');
        abrirModalEditor(toggleSellerFormBtn);
        mostrarBanner(
            sellerFeedback,
            'Recuperamos tu borrador guardado tras una sesión expirada. Ya puedes enviarlo a revisión.',
            'info'
        );
        notificar('Borrador recuperado en el editor.', 'info');
        return true;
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

    const extraerTexto = (contenido) => {
        if (Editor && typeof Editor.extraerTextoPlano === 'function') {
            return Editor.extraerTextoPlano(contenido);
        }
        return String(contenido || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    };

    const calcularTiempoLectura = (contenido) => {
        const palabras = extraerTexto(contenido).split(/\s+/).filter(Boolean).length;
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
        const textoLimpio = extraerTexto(contenido);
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
            cerrarModalEditor();
        } else {
            restaurarBorradorRecuperacion();
        }
    };

    const abrirConfirmacion = (titulo, mensaje, textoBoton, onConfirmar, triggerEl = null) => {
        if (!confirmModalBackdrop || !confirmModal) return;
        ultimoFocoConfirmacion = triggerEl || document.activeElement;
        confirmTitleEl.textContent = titulo;
        confirmTextEl.textContent = mensaje;
        confirmOkBtn.textContent = textoBoton || 'Confirmar';
        accionConfirmacionPendiente = onConfirmar;
        confirmModalBackdrop.hidden = false;
        document.body.classList.add('modal-open');
        confirmModal.focus();
    };

    const cerrarConfirmacion = () => {
        if (!confirmModalBackdrop || confirmModalBackdrop.hidden) return;
        confirmModalBackdrop.hidden = true;
        accionConfirmacionPendiente = null;
        if (modalBackdrop.hidden) {
            document.body.classList.remove('modal-open');
        }
        if (ultimoFocoConfirmacion && typeof ultimoFocoConfirmacion.focus === 'function') {
            ultimoFocoConfirmacion.focus();
        }
        ultimoFocoConfirmacion = null;
    };

    const actualizarEstadoComentarios = () => {
        limpiarBanner(commentFeedbackEl);

        if (!Auth.estaAutenticado()) {
            commentFormEl.hidden = true;
            commentAuthNoticeEl.hidden = false;
            commentAuthNoticeEl.replaceChildren(
                document.createTextNode('Para comentar en este artículo debes iniciar sesión. ')
            );
            const link = document.createElement('a');
            link.className = 'home-inline-link';
            const destinoBlog = articuloActivo
                ? `blog.html?post=${encodeURIComponent(articuloActivo.slug || articuloActivo.id)}`
                : 'blog.html';
            link.href = Auth.resolverRutaVista(`login.html?redirect=${encodeURIComponent(destinoBlog)}`);
            link.textContent = 'Iniciar sesión';
            commentAuthNoticeEl.appendChild(link);
            return;
        }

        const rol = Auth.obtenerRolUsuario();
        if (![2, 3, 4].includes(rol.id)) {
            commentFormEl.hidden = true;
            commentAuthNoticeEl.hidden = false;
            commentAuthNoticeEl.textContent = 'Tu rol técnico actual es de solo lectura en los comentarios del blog.';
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

        const autenticado = Auth.estaAutenticado();
        const usuarioActual = autenticado ? Auth.obtenerUsuario() : null;
        const rolId = autenticado ? Auth.obtenerRolUsuario().id : 1;
        const esAdmin = rolId === 4;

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
            item.appendChild(header);

            const esAutor = autenticado &&
                usuarioActual?.id !== undefined &&
                comentario.user_id !== undefined &&
                String(comentario.user_id) === String(usuarioActual.id);
            const puedeEditar = Boolean(comentario.id) && esAutor && !esAdmin;
            const puedeEliminar = Boolean(comentario.id) && (esAutor || esAdmin);

            if (puedeEditar && comentarioEnEdicionId && String(comentarioEnEdicionId) === String(comentario.id)) {
                const editForm = document.createElement('form');
                editForm.className = 'comment-edit-form';
                editForm.noValidate = true;

                const textarea = document.createElement('textarea');
                textarea.className = 'form-control';
                textarea.rows = 3;
                textarea.minLength = 3;
                textarea.maxLength = 500;
                textarea.required = true;
                textarea.value = comentario.content || '';
                textarea.setAttribute('aria-label', 'Editar comentario');

                const errorEl = document.createElement('small');
                errorEl.className = 'field-error';

                const actions = document.createElement('div');
                actions.className = 'comment-actions';

                const saveBtn = document.createElement('button');
                saveBtn.type = 'submit';
                saveBtn.className = 'btn-nav btn-nav-primary';
                saveBtn.textContent = 'Guardar';

                const cancelBtn = document.createElement('button');
                cancelBtn.type = 'button';
                cancelBtn.className = 'btn-nav';
                cancelBtn.textContent = 'Cancelar';
                cancelBtn.addEventListener('click', () => {
                    comentarioEnEdicionId = null;
                    renderizarComentarios();
                });

                actions.append(saveBtn, cancelBtn);
                editForm.append(textarea, errorEl, actions);

                editForm.addEventListener('submit', async (event) => {
                    event.preventDefault();
                    if (!articuloActivo) return;
                    const nuevoTexto = textarea.value.trim();
                    if (nuevoTexto.length < 3) {
                        textarea.classList.add('is-invalid');
                        errorEl.textContent = 'El comentario debe tener al menos 3 caracteres.';
                        textarea.focus();
                        return;
                    }

                    textarea.classList.remove('is-invalid');
                    errorEl.textContent = '';
                    saveBtn.disabled = true;
                    saveBtn.textContent = 'Guardando...';

                    try {
                        const res = await API.put(
                            `/blog/${encodeURIComponent(articuloActivo.id)}/comments/${encodeURIComponent(comentario.id)}`,
                            { content: nuevoTexto }
                        );
                        const actualizado = res?.data;
                        comentariosActivos = comentariosActivos.map((c) => {
                            if (String(c.id) !== String(comentario.id)) return c;
                            return {
                                ...c,
                                ...(actualizado || {}),
                                content: actualizado?.content || nuevoTexto
                            };
                        });
                        comentarioEnEdicionId = null;
                        renderizarComentarios();
                        notificar('Comentario actualizado.', 'success');
                    } catch (error) {
                        errorEl.textContent = error.message || 'No se pudo actualizar el comentario.';
                        notificar(error.message || 'Error al actualizar comentario.', 'error');
                        saveBtn.disabled = false;
                        saveBtn.textContent = 'Guardar';
                    }
                });

                item.appendChild(editForm);
            } else {
                const texto = document.createElement('p');
                texto.className = 'review-comment';
                texto.textContent = comentario.content || '';
                item.appendChild(texto);

                if (puedeEditar || puedeEliminar) {
                    const actions = document.createElement('div');
                    actions.className = 'comment-actions';

                    if (puedeEditar) {
                        const editBtn = document.createElement('button');
                        editBtn.type = 'button';
                        editBtn.className = 'panel-action-btn';
                        editBtn.textContent = 'Editar';
                        editBtn.addEventListener('click', () => {
                            comentarioEnEdicionId = String(comentario.id);
                            renderizarComentarios();
                        });
                        actions.appendChild(editBtn);
                    }

                    if (puedeEliminar) {
                        const delBtn = document.createElement('button');
                        delBtn.type = 'button';
                        delBtn.className = 'btn-nav btn-nav-logout';
                        delBtn.textContent = 'Eliminar';
                        delBtn.addEventListener('click', () => {
                            abrirConfirmacion(
                                '¿Eliminar comentario?',
                                'Este comentario se eliminará permanentemente de la publicación.',
                                'Sí, eliminar',
                                async () => {
                                    if (!articuloActivo) return;
                                    await API.delete(
                                        `/blog/${encodeURIComponent(articuloActivo.id)}/comments/${encodeURIComponent(comentario.id)}`
                                    );
                                    comentariosActivos = comentariosActivos.filter(
                                        (c) => String(c.id) !== String(comentario.id)
                                    );
                                    if (String(comentarioEnEdicionId) === String(comentario.id)) {
                                        comentarioEnEdicionId = null;
                                    }
                                    renderizarComentarios();
                                    notificar('Comentario eliminado.', 'success');
                                },
                                delBtn
                            );
                        });
                        actions.appendChild(delBtn);
                    }

                    item.appendChild(actions);
                }
            }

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

    const TITULO_BASE_BLOG = 'Blog de Ciclismo | Bike Store MX';
    const DESCRIPCION_BASE_BLOG = 'Blog de ciclismo Bike Store MX: rutas, mecánica, consejos y novedades de la comunidad.';

    const actualizarMetaTag = (selector, attr, valor) => {
        const el = document.querySelector(selector);
        if (el && valor) {
            el.setAttribute(attr, String(valor));
        }
    };

    const limpiarSeoArticulo = () => {
        document.title = TITULO_BASE_BLOG;
        actualizarMetaTag('meta[name="description"]', 'content', DESCRIPCION_BASE_BLOG);
        actualizarMetaTag('meta[property="og:title"]', 'content', TITULO_BASE_BLOG);
        actualizarMetaTag('meta[property="og:description"]', 'content', DESCRIPCION_BASE_BLOG);
        actualizarMetaTag('link[rel="canonical"]', 'href', 'https://bikestoremx.com/views/blog.html');
        const existing = document.getElementById('article-jsonld');
        if (existing) existing.remove();
    };

    const actualizarSeoArticulo = (post, tema) => {
        if (!post) return;
        const titulo = `${post.title || 'Artículo'} | Bike Store MX`;
        const textoLimpio = extraerTexto(post.content);
        const descripcion = (textoLimpio ? textoLimpio.slice(0, 155) : DESCRIPCION_BASE_BLOG);

        document.title = titulo;
        actualizarMetaTag('meta[name="description"]', 'content', descripcion);
        actualizarMetaTag('meta[property="og:title"]', 'content', titulo);
        actualizarMetaTag('meta[property="og:description"]', 'content', descripcion);
        actualizarMetaTag('link[rel="canonical"]', 'href', window.location.href);

        const imagenFallback = UI && typeof UI.obtenerImagenPorCategoria === 'function'
            ? UI.obtenerImagenPorCategoria(tema)
            : '../assets/img/banner-taller.jpg';
        let imagenAbsoluta = imagenFallback;
        try {
            imagenAbsoluta = new URL((post.image_url || '').trim() || imagenFallback, window.location.href).href;
        } catch {
            imagenAbsoluta = imagenFallback;
        }

        const schema = {
            '@context': 'https://schema.org',
            '@type': 'Article',
            headline: post.title || 'Artículo de ciclismo',
            description: descripcion,
            image: [imagenAbsoluta],
            datePublished: post.created_at || new Date().toISOString(),
            author: {
                '@type': 'Person',
                name: obtenerAutor(post)
            },
            publisher: {
                '@type': 'Organization',
                name: 'Bike Store MX'
            },
            mainEntityOfPage: window.location.href
        };

        let scriptJsonLd = document.getElementById('article-jsonld');
        if (!scriptJsonLd) {
            scriptJsonLd = document.createElement('script');
            scriptJsonLd.id = 'article-jsonld';
            scriptJsonLd.type = 'application/ld+json';
            document.head.appendChild(scriptJsonLd);
        }
        scriptJsonLd.textContent = JSON.stringify(schema);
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

        if (Editor && typeof Editor.renderizarContenidoSeguro === 'function') {
            Editor.renderizarContenidoSeguro(modalContentEl, post.content);
        } else {
            const p = document.createElement('p');
            p.textContent = extraerTexto(post.content) || 'Sin contenido disponible.';
            modalContentEl.replaceChildren(p);
        }

        commentFormEl.reset();
        actualizarEstadoComentarios();

        modalBackdrop.hidden = false;
        document.body.classList.add('modal-open');
        modalEl.focus();

        if (window.history && typeof window.history.replaceState === 'function') {
            const url = new URL(window.location.href);
            url.searchParams.set('post', String(post.slug || post.id));
            window.history.replaceState(null, '', `${url.pathname}${url.search}`);
        }

        actualizarSeoArticulo(post, tema);
        await cargarComentarios(post.id);
    };

    const cerrarModal = () => {
        if (modalBackdrop.hidden) return;
        modalBackdrop.hidden = true;
        document.body.classList.remove('modal-open');
        articuloActivo = null;
        comentarioEnEdicionId = null;
        limpiarSeoArticulo();

        if (window.history && typeof window.history.replaceState === 'function') {
            const url = new URL(window.location.href);
            if (url.searchParams.has('post')) {
                url.searchParams.delete('post');
                window.history.replaceState(null, '', `${url.pathname}${url.search}`);
            }
        }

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
            if (blogPaginationEl) {
                blogPaginationEl.hidden = true;
                blogPaginationEl.replaceChildren();
            }
            return;
        }

        countEl.textContent = `Mostrando ${filtrados.length} de ${total} ${total === 1 ? 'artículo' : 'artículos'}`;

        if (filtrados.length === 0) {
            emptyMsgEl.textContent = 'Intenta con otra búsqueda o restablece los filtros para ver todos los artículos.';
            emptyEl.hidden = false;
            gridEl.replaceChildren();
            if (blogPaginationEl) {
                blogPaginationEl.hidden = true;
                blogPaginationEl.replaceChildren();
            }
            return;
        }

        emptyEl.hidden = true;
        const paginado = UI && typeof UI.renderizarPaginacion === 'function'
            ? UI.renderizarPaginacion(blogPaginationEl, {
                paginaActual: paginaActualBlog,
                totalElementos: filtrados.length,
                porPagina: POR_PAGINA_BLOG,
                onCambiarPagina: (nuevaPagina) => {
                    paginaActualBlog = nuevaPagina;
                    renderizarBlog();
                }
            })
            : { inicio: 0, fin: filtrados.length, pagina: 1 };

        paginaActualBlog = paginado.pagina;
        const fragmento = document.createDocumentFragment();
        filtrados.slice(paginado.inicio, paginado.fin).forEach((post) => {
            fragmento.appendChild(crearTarjetaArticulo(post));
        });
        gridEl.replaceChildren(fragmento);
    };

    const cargarArticulos = async () => {
        loadingEl.hidden = false;
        emptyEl.hidden = true;
        limpiarBanner(feedbackEl);

        try {
            const res = await API.get('/blog', { conAuth: false, cacheTtlMs: 60000 });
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
        paginaActualBlog = 1;
        renderizarBlog();
    };

    // Eventos de filtros
    filtersForm.addEventListener('submit', (event) => {
        event.preventDefault();
        paginaActualBlog = 1;
        renderizarBlog();
    });
    searchInput.addEventListener('input', () => {
        paginaActualBlog = 1;
        renderizarBlog();
    });
    topicSelect.addEventListener('change', () => {
        paginaActualBlog = 1;
        renderizarBlog();
    });
    sortSelect.addEventListener('change', () => {
        paginaActualBlog = 1;
        renderizarBlog();
    });
    clearFiltersBtn.addEventListener('click', limpiarFiltros);
    resetEmptyBtn.addEventListener('click', limpiarFiltros);

    // Eventos de modal
    modalCloseBtn.addEventListener('click', cerrarModal);
    modalBackdrop.addEventListener('click', (event) => {
        if (event.target === modalBackdrop) {
            cerrarModal();
        }
    });

    if (confirmCancelBtn) {
        confirmCancelBtn.addEventListener('click', cerrarConfirmacion);
    }
    if (confirmModalBackdrop) {
        confirmModalBackdrop.addEventListener('click', (event) => {
            if (event.target === confirmModalBackdrop) {
                cerrarConfirmacion();
            }
        });
    }
    if (confirmOkBtn) {
        confirmOkBtn.addEventListener('click', async () => {
            const fn = accionConfirmacionPendiente;
            if (typeof fn !== 'function') {
                cerrarConfirmacion();
                return;
            }
            const textoPrevio = confirmOkBtn.textContent;
            confirmOkBtn.disabled = true;
            confirmOkBtn.textContent = 'Procesando...';
            try {
                await fn();
                cerrarConfirmacion();
            } catch (error) {
                cerrarConfirmacion();
                mostrarBanner(commentFeedbackEl, error.message || 'No se pudo completar la acción.', 'error');
                notificar(error.message || 'Error al procesar la acción.', 'error');
            } finally {
                confirmOkBtn.disabled = false;
                confirmOkBtn.textContent = textoPrevio;
            }
        });
    }

    document.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape') return;
        if (confirmModalBackdrop && !confirmModalBackdrop.hidden) {
            cerrarConfirmacion();
            return;
        }
        if (editorModalBackdrop && !editorModalBackdrop.hidden) {
            cerrarModalEditor();
            return;
        }
        if (!modalBackdrop.hidden) {
            cerrarModal();
        }
    });

    // Publicar comentario (cliente, vendedor o administrador autenticado)
    commentFormEl.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (!articuloActivo) return;
        limpiarBanner(commentFeedbackEl);

        if (!Auth.estaAutenticado() || ![2, 3, 4].includes(Auth.obtenerRolUsuario().id)) {
            actualizarEstadoComentarios();
            return;
        }

        const content = commentInputEl.value.trim();
        if (content.length < 3) {
            mostrarBanner(commentFeedbackEl, 'Escribe un comentario de al menos 3 caracteres.', 'error');
            commentInputEl.focus();
            return;
        }

        const usuarioActual = Auth.obtenerUsuario();
        const userIdActual = usuarioActual?.id;
        if (
            userIdActual !== undefined &&
            comentariosActivos.length > 0 &&
            String(comentariosActivos[0].user_id) === String(userIdActual)
        ) {
            const msg = 'No puedes responderte a ti mismo de forma consecutiva. Edita tu último comentario o espera otra participación.';
            mostrarBanner(commentFeedbackEl, msg, 'error');
            notificar(msg, 'error');
            return;
        }

        const propios = userIdActual !== undefined
            ? comentariosActivos.filter((c) => String(c.user_id) === String(userIdActual))
            : [];

        if (propios.length >= MAX_COMENTARIOS_POR_POST) {
            const msg = `Alcanzaste el límite de ${MAX_COMENTARIOS_POR_POST} comentarios en este artículo.`;
            mostrarBanner(commentFeedbackEl, msg, 'error');
            notificar(msg, 'error');
            return;
        }

        const textoNormalizado = normalizarTexto(content).replace(/\s+/g, ' ');
        if (propios.some((c) => normalizarTexto(c.content).replace(/\s+/g, ' ') === textoNormalizado)) {
            const msg = 'Ya publicaste este mismo comentario en este artículo.';
            mostrarBanner(commentFeedbackEl, msg, 'error');
            notificar(msg, 'error');
            return;
        }

        if (propios.length > 0 && propios[0].created_at) {
            const transcurridoMs = Date.now() - new Date(propios[0].created_at).getTime();
            if (!Number.isNaN(transcurridoMs) && transcurridoMs < COOLDOWN_COMENTARIO_MS) {
                const msg = 'Espera unos segundos antes de publicar otro comentario.';
                mostrarBanner(commentFeedbackEl, msg, 'error');
                notificar(msg, 'error');
                return;
            }
        }

        submitCommentBtn.disabled = true;
        submitCommentBtn.textContent = 'Publicando...';

        try {
            const res = await API.post(`/blog/${encodeURIComponent(articuloActivo.id)}/comments`, {
                content
            });
            const usuario = Auth.obtenerUsuario();
            const creado = res?.data || {};
            const nuevoComentario = {
                id: creado.id,
                post_id: creado.post_id || articuloActivo.id,
                user_id: creado.user_id || usuario?.id,
                content: creado.content || content,
                created_at: creado.created_at || new Date().toISOString(),
                users: creado.users || { first_name: usuario?.first_name || 'Cliente' }
            };
            comentariosActivos.unshift(nuevoComentario);
            renderizarComentarios();
            commentFormEl.reset();
            mostrarBanner(commentFeedbackEl, res?.message || 'Comentario publicado.', 'success');
            notificar('Comentario publicado.', 'success');
        } catch (error) {
            const msg = error.message || 'No se pudo publicar el comentario.';
            mostrarBanner(commentFeedbackEl, msg, 'error');
            notificar(msg, 'error');
        } finally {
            submitCommentBtn.disabled = false;
            submitCommentBtn.textContent = 'Publicar comentario';
        }
    });

    // Crear artículo en modal (solo vendedor)
    toggleSellerFormBtn.addEventListener('click', () => abrirModalEditor(toggleSellerFormBtn));

    if (editorModalCloseBtn) {
        editorModalCloseBtn.addEventListener('click', cerrarModalEditor);
    }
    if (cancelPostModalBtn) {
        cancelPostModalBtn.addEventListener('click', () => {
            if (Editor) Editor.limpiarBorradorRecuperacion(CLAVE_RECUPERACION_BLOG);
            cerrarModalEditor();
        });
    }
    if (editorModalBackdrop) {
        editorModalBackdrop.addEventListener('click', (event) => {
            if (event.target === editorModalBackdrop) cerrarModalEditor();
        });
    }

    sellerForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        limpiarBanner(sellerFeedback);

        if (!Auth.estaAutenticado() || Auth.obtenerRolUsuario().id !== 3) {
            actualizarPanelVendedor();
            return;
        }

        const title = postTitleInput.value.trim();
        const textoPlano = blogEditor ? blogEditor.obtenerTexto() : '';
        const content = blogEditor ? blogEditor.obtenerHtml() : '';
        const stats = blogEditor && typeof blogEditor.obtenerEstadisticas === 'function'
            ? blogEditor.obtenerEstadisticas()
            : null;

        if (title.length < 5) {
            mostrarBanner(sellerFeedback, 'El título debe tener al menos 5 caracteres.', 'error');
            postTitleInput.focus();
            return;
        }

        if (textoPlano.length < 20) {
            mostrarBanner(sellerFeedback, 'El contenido debe tener al menos 20 caracteres.', 'error');
            return;
        }

        if (stats && stats.excedeLimite) {
            mostrarBanner(sellerFeedback, stats.motivoExceso, 'error');
            notificar(stats.motivoExceso, 'error');
            return;
        }

        submitPostBtn.disabled = true;
        submitPostBtn.textContent = 'Enviando...';

        try {
            const res = await API.post('/blog', { title, content }, { manejarNoAutorizado: false });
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
            if (Editor) Editor.limpiarBorradorRecuperacion(CLAVE_RECUPERACION_BLOG);
            sellerForm.reset();
            if (blogEditor) blogEditor.limpiar();
            cerrarModalEditor();
            const idTexto = creado?.id ? ` ID de blog: ${creado.id}.` : '';
            mostrarBanner(
                feedbackEl,
                `${res?.message || 'Publicación enviada a revisión.'}${idTexto} Un administrador debe aprobarla para que sea visible.`,
                'success'
            );
            notificar(creado?.id ? `Artículo #${creado.id} enviado a revisión.` : 'Artículo enviado a revisión.', 'success');
        } catch (error) {
            if (error?.status === 401) {
                if (Editor) {
                    Editor.guardarBorradorRecuperacion(CLAVE_RECUPERACION_BLOG, {
                        title,
                        content,
                        savedAt: new Date().toISOString()
                    });
                }
                mostrarBannerConEnlaceLogin(
                    sellerFeedback,
                    'Tu sesión expiró (401). Guardamos tu borrador automáticamente; inicia sesión para recuperarlo y publicar.',
                    'blog.html'
                );
                notificar('Sesión expirada. Tu borrador se respaldó localmente.', 'error');
            } else if (error?.status === 413) {
                const msg = error.message || 'El artículo supera el límite máximo permitido. Reduce o comprime las imágenes.';
                mostrarBanner(sellerFeedback, msg, 'error');
                notificar(msg, 'error');
            } else {
                mostrarBanner(sellerFeedback, error.message || 'No se pudo enviar el artículo.', 'error');
            }
        } finally {
            const statsActual = blogEditor && typeof blogEditor.obtenerEstadisticas === 'function'
                ? blogEditor.obtenerEstadisticas()
                : null;
            submitPostBtn.disabled = Boolean(statsActual?.excedeLimite);
            submitPostBtn.textContent = 'Enviar a revisión';
        }
    });

    window.addEventListener('storemx:session-changed', () => {
        actualizarPanelVendedor();
        if (!modalBackdrop.hidden) {
            actualizarEstadoComentarios();
            renderizarComentarios();
        }
    });

    actualizarPanelVendedor();
    cargarArticulos();
});
