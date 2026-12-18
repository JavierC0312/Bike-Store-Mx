// Bike Store MX-frontend/js/seller.js
// Lógica del Panel de Vendedor (role_id === 3): tickets y chat con clientes, actualización de pedidos y publicaciones.

document.addEventListener('DOMContentLoaded', () => {
    'use strict';

    const Auth = window.StoreMX?.Auth;
    const API = window.StoreMX?.API;
    const UI = window.StoreMX?.UI;
    const Editor = window.StoreMX?.Editor;

    if (!Auth || !API) return;

    // Protección de ruta: solo vendedores autenticados (role_id === 3)
    if (!Auth.estaAutenticado()) {
        window.location.replace(Auth.resolverRutaVista('login.html?redirect=seller.html'));
        return;
    }
    if (Auth.obtenerRolUsuario().id !== 3) {
        window.location.replace(Auth.resolverRutaVista('index.html'));
        return;
    }

    const CLAVE_ORDENES_VENDEDOR = 'storemx_seller_updated_orders';
    const usuarioActual = Auth.obtenerUsuario();
    const CLAVE_POSTS_PENDIENTES = `storemx_seller_pending_posts_${usuarioActual?.id || 'vendedor'}`;
    const CLAVE_BORRADORES = `storemx_seller_drafts_${usuarioActual?.id || 'vendedor'}`;

    // KPIs
    const statTicketsTotal = document.getElementById('stat-tickets-total');
    const statTicketsOpen = document.getElementById('stat-tickets-open');
    const statClientsCount = document.getElementById('stat-clients-count');
    const statBlogCount = document.getElementById('stat-blog-count');

    // Pestañas
    const tabButtons = Array.from(document.querySelectorAll('.panel-tab'));
    const tabPanels = {
        tickets: document.getElementById('panel-seller-tickets'),
        orders: document.getElementById('panel-seller-orders'),
        blog: document.getElementById('panel-seller-blog')
    };

    // Tickets
    const ticketSearchInput = document.getElementById('seller-ticket-search');
    const refreshTicketsBtn = document.getElementById('btn-refresh-tickets');
    const ticketFilterBtns = Array.from(document.querySelectorAll('.orders-filter-btn'));
    const ticketsCountEl = document.getElementById('seller-tickets-count');
    const ticketsFeedbackEl = document.getElementById('seller-tickets-feedback');
    const ticketsLoadingEl = document.getElementById('seller-tickets-loading');
    const ticketsEmptyEl = document.getElementById('seller-tickets-empty');
    const ticketsListEl = document.getElementById('seller-tickets-list');
    const ticketsPaginationEl = document.getElementById('seller-tickets-pagination');

    // Modal de Chat
    const modalBackdrop = document.getElementById('seller-ticket-modal-backdrop');
    const modalEl = document.getElementById('seller-ticket-modal');
    const modalCloseBtn = document.getElementById('seller-modal-close');
    const modalStatusEl = document.getElementById('seller-modal-status');
    const modalTitleEl = document.getElementById('seller-modal-title');
    const modalMetaEl = document.getElementById('seller-modal-meta');
    const chatLoadingEl = document.getElementById('seller-chat-loading');
    const chatMessagesEl = document.getElementById('seller-chat-messages');
    const closedNoticeEl = document.getElementById('seller-ticket-closed-notice');
    const replyFormEl = document.getElementById('seller-reply-form');
    const replyFeedbackEl = document.getElementById('seller-reply-feedback');
    const replyInputEl = document.getElementById('seller-reply-input');
    const sendReplyBtn = document.getElementById('btn-seller-send-reply');

    // Pedidos
    const orderForm = document.getElementById('seller-order-form');
    const orderFeedbackEl = document.getElementById('seller-order-feedback');
    const orderIdInput = document.getElementById('seller-order-id');
    const orderIdError = document.getElementById('seller-order-id-error');
    const orderStatusSelect = document.getElementById('seller-order-status');
    const orderStatusError = document.getElementById('seller-order-status-error');
    const orderTrackingInput = document.getElementById('seller-order-tracking');
    const updateOrderBtn = document.getElementById('btn-update-order');
    const ordersEmptyEl = document.getElementById('seller-orders-empty');
    const ordersTableWrap = document.getElementById('seller-orders-table-wrap');
    const ordersHistoryBody = document.getElementById('seller-orders-history-body');

    // Blog
    const openBlogModalBtn = document.getElementById('btn-seller-open-blog-modal');
    const blogModalBackdrop = document.getElementById('seller-blog-modal-backdrop');
    const blogModal = document.getElementById('seller-blog-modal');
    const blogModalCloseBtn = document.getElementById('seller-blog-modal-close');
    const blogFormTitleEl = document.getElementById('seller-blog-form-title');
    const blogForm = document.getElementById('seller-blog-form');
    const blogFeedbackEl = document.getElementById('seller-blog-feedback');
    const blogFormFeedbackEl = document.getElementById('seller-blog-form-feedback');
    const postTitleInput = document.getElementById('seller-post-title');
    const postTitleError = document.getElementById('seller-post-title-error');
    const sellerEditorHost = document.getElementById('seller-editor-host');
    const sellerDocInput = document.getElementById('seller-doc-input');
    const sellerImportDocBtn = document.getElementById('btn-seller-import-doc');
    const postContentError = document.getElementById('seller-post-content-error');
    const cancelEditPostBtn = document.getElementById('btn-cancel-edit-post');
    const saveDraftBtn = document.getElementById('btn-save-draft');
    const publishPostBtn = document.getElementById('btn-publish-post');
    const refreshBlogBtn = document.getElementById('btn-seller-refresh-blog');
    const blogListEl = document.getElementById('seller-blog-list');
    const blogPaginationEl = document.getElementById('seller-blog-pagination');

    // Modal de confirmación reutilizable
    const confirmModalBackdrop = document.getElementById('seller-confirm-modal-backdrop');
    const confirmModal = document.getElementById('seller-confirm-modal');
    const confirmTitleEl = document.getElementById('seller-confirm-title');
    const confirmTextEl = document.getElementById('seller-confirm-text');
    const confirmCancelBtn = document.getElementById('btn-seller-confirm-cancel');
    const confirmOkBtn = document.getElementById('btn-seller-confirm-ok');

    const CLAVE_RECUPERACION_SELLER = 'seller_post';
    let accionConfirmacionPendiente = null;
    let borradorEnEdicionId = null;
    let postEnEdicionServidor = null;

    const sellerEditor = Editor
        ? Editor.crearEditor({
            hostEl: sellerEditorHost,
            fileInputEl: sellerDocInput,
            importBtnEl: sellerImportDocBtn,
            submitBtnEl: publishPostBtn,
            onImportar: (res) => {
                if (res.ok) {
                    postContentError.textContent = '';
                    const partes = [`Documento "${res.nombre}" importado al editor.`];
                    if (res.imagenesOptimizadas > 0) {
                        partes.push(`${res.imagenesOptimizadas} imagen(es) optimizada(s).`);
                    }
                    if (res.imagenesOmitidas > 0) {
                        partes.push(`${res.imagenesOmitidas} imagen(es) omitida(s) por superar el límite.`);
                    }
                    if (blogFormFeedbackEl) {
                        mostrarBanner(blogFormFeedbackEl, partes.join(' '), 'info');
                    }
                    notificar('Documento importado correctamente.', 'success');
                } else {
                    if (blogFormFeedbackEl) mostrarBanner(blogFormFeedbackEl, res.error, 'error');
                    notificar(res.error, 'error');
                }
            },
            onCambio: () => {
                postContentError.textContent = '';
                if (blogFormFeedbackEl) limpiarBanner(blogFormFeedbackEl);
            },
            onLimiteCambio: (stats) => {
                if (stats.excedeLimite) {
                    postContentError.textContent = stats.motivoExceso;
                    if (blogFormFeedbackEl) mostrarBanner(blogFormFeedbackEl, stats.motivoExceso, 'error');
                }
            }
        })
        : null;

    const ESTADOS_TICKET = {
        abierto: { etiqueta: 'Abierto', clase: 'ticket-status-abierto' },
        en_revision: { etiqueta: 'En revisión', clase: 'ticket-status-revision' },
        'en revision': { etiqueta: 'En revisión', clase: 'ticket-status-revision' },
        en_proceso: { etiqueta: 'En revisión', clase: 'ticket-status-revision' },
        respondido: { etiqueta: 'Respondido', clase: 'ticket-status-respondido' },
        cerrado: { etiqueta: 'Cerrado', clase: 'ticket-status-cerrado' }
    };

    const ESTADOS_PEDIDO = {
        pendiente: { etiqueta: 'Pendiente', clase: 'order-status-pendiente' },
        confirmado: { etiqueta: 'Confirmado', clase: 'order-status-confirmado' },
        preparacion: { etiqueta: 'En preparación', clase: 'order-status-preparacion' },
        enviado: { etiqueta: 'Enviado', clase: 'order-status-enviado' },
        entregado: { etiqueta: 'Entregado', clase: 'order-status-entregado' },
        cancelado: { etiqueta: 'Cancelado', clase: 'order-status-cancelado' }
    };

    const POR_PAGINA_TICKETS = 6;
    const POR_PAGINA_BLOG = 6;

    let tickets = [];
    let paginaTickets = 1;
    let filtroTicketActivo = 'todos';
    let ticketActivo = null;
    let mensajesActivos = [];
    let misPostsServidor = [];
    let paginaBlog = 1;
    let ultimoElementoEnfocado = null;
    let ultimoFocoBlogModal = null;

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

    const mostrarBanner = (contenedor, mensaje, tipo = 'error') => {
        contenedor.className = `alert-banner is-visible alert-${tipo}`;
        contenedor.setAttribute('role', tipo === 'error' ? 'alert' : 'status');
        contenedor.textContent = mensaje;
    };

    const marcarErrorCampo = (input, errorEl, mensaje) => {
        if (mensaje) {
            input.classList.add('is-invalid');
            input.setAttribute('aria-invalid', 'true');
            errorEl.textContent = mensaje;
            return false;
        }
        input.classList.remove('is-invalid');
        input.removeAttribute('aria-invalid');
        errorEl.textContent = '';
        return true;
    };

    const formatearFecha = (fechaIso) => {
        if (!fechaIso) return 'Reciente';
        const fecha = new Date(fechaIso);
        if (Number.isNaN(fecha.getTime())) return 'Reciente';
        return fecha.toLocaleDateString('es-MX', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const obtenerInfoTicket = (status) => {
        const clave = String(status || 'abierto').toLowerCase().trim();
        return ESTADOS_TICKET[clave] || { etiqueta: clave, clase: 'ticket-status-abierto' };
    };

    const obtenerInfoPedido = (status) => {
        const clave = String(status || 'pendiente').toLowerCase().trim();
        return ESTADOS_PEDIDO[clave] || { etiqueta: clave, clase: 'order-status-pendiente' };
    };

    const cambiarPestana = (nombrePanel) => {
        tabButtons.forEach((btn) => {
            const activo = btn.dataset.panel === nombrePanel;
            btn.classList.toggle('is-active', activo);
            btn.setAttribute('aria-selected', String(activo));
        });

        Object.entries(tabPanels).forEach(([clave, panel]) => {
            if (panel) {
                panel.hidden = clave !== nombrePanel;
            }
        });
    };

    const actualizarKPIs = () => {
        const abiertos = tickets.filter(
            (t) => String(t.status || '').toLowerCase().trim() === 'abierto'
        ).length;

        const clientesUnicos = new Set(
            tickets
                .map((t) => t.user_id || t.users?.email || t.users?.first_name)
                .filter(Boolean)
                .map(String)
        );

        statTicketsTotal.textContent = String(tickets.length);
        statTicketsOpen.textContent = String(abiertos);
        statClientsCount.textContent = String(clientesUnicos.size);
        statBlogCount.textContent = String(misPostsServidor.length);
    };

    // ================= TICKETS Y CHAT =================
    const renderizarMensajesChat = () => {
        if (mensajesActivos.length === 0) {
            const empty = document.createElement('p');
            empty.className = 'review-empty';
            empty.textContent = 'Este ticket aún no tiene mensajes.';
            chatMessagesEl.replaceChildren(empty);
            return;
        }

        const fragmento = document.createDocumentFragment();
        mensajesActivos.forEach((msg) => {
            const roleId = Number(msg?.users?.role_id);
            const esStaff = roleId === 3 || roleId === 4 ||
                (!roleId && String(msg.sender_id) === String(usuarioActual?.id));

            const bubble = document.createElement('div');
            bubble.className = `chat-bubble ${esStaff ? 'chat-bubble-client' : 'chat-bubble-support'}`;

            const meta = document.createElement('div');
            meta.className = 'chat-bubble-meta';

            const remitente = document.createElement('span');
            if (esStaff) {
                remitente.textContent = msg?.users?.first_name
                    ? `${msg.users.first_name} (Vendedor / Soporte)`
                    : 'Tú (Vendedor)';
            } else {
                remitente.textContent = msg?.users?.first_name
                    ? `Cliente: ${msg.users.first_name}`
                    : 'Cliente';
            }

            const fecha = document.createElement('time');
            fecha.textContent = formatearFecha(msg.created_at);

            meta.append(remitente, fecha);

            const texto = document.createElement('p');
            texto.className = 'chat-bubble-text';
            texto.textContent = msg.content || '';

            bubble.append(meta, texto);
            fragmento.appendChild(bubble);
        });

        chatMessagesEl.replaceChildren(fragmento);
        chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
    };

    const cargarConversacion = async (ticketId) => {
        chatLoadingEl.hidden = false;
        chatMessagesEl.replaceChildren();
        mensajesActivos = [];

        try {
            const res = await API.get(`/tickets/${encodeURIComponent(ticketId)}/messages`);
            mensajesActivos = Array.isArray(res?.data) ? res.data : [];
            renderizarMensajesChat();
        } catch (error) {
            const errEl = document.createElement('p');
            errEl.className = 'review-empty';
            errEl.textContent = error.message || 'No se pudo cargar la conversación.';
            chatMessagesEl.replaceChildren(errEl);
        } finally {
            chatLoadingEl.hidden = true;
        }
    };

    const abrirModalChat = async (ticket, botonOrigen) => {
        ticketActivo = ticket;
        ultimoElementoEnfocado = botonOrigen || document.activeElement;

        const infoEstado = obtenerInfoTicket(ticket.status);
        const estaCerrado = String(ticket.status || '').toLowerCase().trim() === 'cerrado';

        modalStatusEl.className = `order-status-badge ${infoEstado.clase}`;
        modalStatusEl.textContent = infoEstado.etiqueta;
        modalTitleEl.textContent = ticket.subject || `Ticket #${ticket.id}`;

        const nombreCliente = ticket?.users?.first_name || 'Cliente';
        const correoCliente = ticket?.users?.email || 'Sin correo';

        const folioSpan = document.createElement('span');
        folioSpan.textContent = `Folio #${ticket.id}`;
        const clienteSpan = document.createElement('span');
        clienteSpan.textContent = `Cliente: ${nombreCliente} (${correoCliente})`;
        const fechaSpan = document.createElement('span');
        fechaSpan.textContent = formatearFecha(ticket.created_at);
        modalMetaEl.replaceChildren(folioSpan, clienteSpan, fechaSpan);

        limpiarBanner(replyFeedbackEl);
        replyFormEl.reset();
        closedNoticeEl.hidden = !estaCerrado;
        replyFormEl.hidden = estaCerrado;

        modalBackdrop.hidden = false;
        document.body.classList.add('modal-open');
        modalEl.focus();

        await cargarConversacion(ticket.id);
    };

    const cerrarModalChat = () => {
        if (modalBackdrop.hidden) return;
        modalBackdrop.hidden = true;
        document.body.classList.remove('modal-open');
        ticketActivo = null;
        if (ultimoElementoEnfocado && typeof ultimoElementoEnfocado.focus === 'function') {
            ultimoElementoEnfocado.focus();
        }
        ultimoElementoEnfocado = null;
    };

    const crearTarjetaTicket = (ticket) => {
        const card = document.createElement('article');
        card.className = 'ticket-card';

        const infoEstado = obtenerInfoTicket(ticket.status);

        const header = document.createElement('div');
        header.className = 'ticket-card-header';

        const titleWrap = document.createElement('div');
        const folio = document.createElement('span');
        folio.className = 'ticket-card-folio';
        folio.textContent = `Ticket #${ticket.id}`;

        const subject = document.createElement('h3');
        subject.className = 'ticket-card-subject';
        subject.textContent = ticket.subject || 'Consulta de soporte';

        const clienteInfo = document.createElement('p');
        clienteInfo.className = 'ticket-client-info';
        const nombre = ticket?.users?.first_name || 'Cliente';
        const correo = ticket?.users?.email ? ` · ${ticket.users.email}` : '';
        clienteInfo.textContent = `Cliente: ${nombre}${correo}`;

        titleWrap.append(folio, subject, clienteInfo);

        const badge = document.createElement('span');
        badge.className = `order-status-badge ${infoEstado.clase}`;
        badge.textContent = infoEstado.etiqueta;

        header.append(titleWrap, badge);

        const footer = document.createElement('div');
        footer.className = 'ticket-card-footer';

        const fecha = document.createElement('time');
        fecha.className = 'ticket-card-date';
        fecha.textContent = `Creado: ${formatearFecha(ticket.created_at)}`;

        const replyBtn = document.createElement('button');
        replyBtn.type = 'button';
        replyBtn.className = 'order-detail-btn';
        replyBtn.textContent = 'Responder en chat';
        replyBtn.addEventListener('click', () => abrirModalChat(ticket, replyBtn));

        footer.append(fecha, replyBtn);
        card.append(header, footer);
        return card;
    };

    const renderizarTickets = () => {
        const termino = normalizarTexto(ticketSearchInput.value);

        const filtrados = tickets.filter((ticket) => {
            const status = String(ticket.status || 'abierto').toLowerCase().trim();
            if (filtroTicketActivo === 'abierto' && status !== 'abierto') return false;
            if (filtroTicketActivo === 'en-curso' && !['en_revision', 'en revision', 'en_proceso', 'respondido'].includes(status)) {
                return false;
            }
            if (filtroTicketActivo === 'cerrado' && status !== 'cerrado') return false;

            if (termino) {
                const asunto = normalizarTexto(ticket.subject);
                const nombre = normalizarTexto(ticket?.users?.first_name);
                const correo = normalizarTexto(ticket?.users?.email);
                const folio = normalizarTexto(ticket.id);
                if (!asunto.includes(termino) && !nombre.includes(termino) && !correo.includes(termino) && !folio.includes(termino)) {
                    return false;
                }
            }
            return true;
        });

        const filtradosOrdenados = [...filtrados].sort((a, b) => {
            const fechaA = a.created_at ? new Date(a.created_at).getTime() : 0;
            const fechaB = b.created_at ? new Date(b.created_at).getTime() : 0;
            return fechaB - fechaA;
        });

        ticketsCountEl.textContent = `Mostrando ${filtradosOrdenados.length} de ${tickets.length} ${tickets.length === 1 ? 'ticket' : 'tickets'}`;

        if (filtradosOrdenados.length === 0) {
            ticketsEmptyEl.hidden = false;
            ticketsListEl.replaceChildren();
            if (ticketsPaginationEl) {
                ticketsPaginationEl.hidden = true;
                ticketsPaginationEl.replaceChildren();
            }
            return;
        }

        ticketsEmptyEl.hidden = true;
        const paginado = UI && typeof UI.renderizarPaginacion === 'function'
            ? UI.renderizarPaginacion(ticketsPaginationEl, {
                paginaActual: paginaTickets,
                totalElementos: filtradosOrdenados.length,
                porPagina: POR_PAGINA_TICKETS,
                onCambiarPagina: (nuevaPagina) => {
                    paginaTickets = nuevaPagina;
                    renderizarTickets();
                }
            })
            : { inicio: 0, fin: filtradosOrdenados.length, pagina: 1 };

        paginaTickets = paginado.pagina;
        const fragmento = document.createDocumentFragment();
        filtradosOrdenados.slice(paginado.inicio, paginado.fin).forEach((ticket) => {
            fragmento.appendChild(crearTarjetaTicket(ticket));
        });
        ticketsListEl.replaceChildren(fragmento);
    };

    const cargarTickets = async () => {
        ticketsLoadingEl.hidden = false;
        ticketsEmptyEl.hidden = true;
        limpiarBanner(ticketsFeedbackEl);

        try {
            const res = await API.get('/tickets');
            tickets = Array.isArray(res?.data) ? res.data : [];
            actualizarKPIs();
            renderizarTickets();
        } catch (error) {
            tickets = [];
            actualizarKPIs();
            ticketsCountEl.textContent = 'Error al cargar tickets';
            ticketsListEl.replaceChildren();
            const mensaje = error instanceof TypeError
                ? 'Error de conexión con el servidor. Verifica que la API esté activa.'
                : (error.message || 'No se pudieron obtener los tickets.');
            mostrarBanner(ticketsFeedbackEl, mensaje, 'error');
        } finally {
            ticketsLoadingEl.hidden = true;
        }
    };

    // ================= PEDIDOS (ACTUALIZACIÓN DE ESTADO) =================
    const leerHistorialPedidos = () => {
        try {
            const raw = localStorage.getItem(CLAVE_ORDENES_VENDEDOR);
            const parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    };

    const guardarHistorialPedidos = (lista) => {
        localStorage.setItem(CLAVE_ORDENES_VENDEDOR, JSON.stringify(lista.slice(0, 20)));
    };

    const renderizarHistorialPedidos = () => {
        const historial = leerHistorialPedidos();
        if (historial.length === 0) {
            ordersEmptyEl.hidden = false;
            ordersTableWrap.hidden = true;
            ordersHistoryBody.replaceChildren();
            return;
        }

        ordersEmptyEl.hidden = true;
        ordersTableWrap.hidden = false;

        const fragmento = document.createDocumentFragment();
        historial.forEach((item) => {
            const tr = document.createElement('tr');
            const infoEstado = obtenerInfoPedido(item.status);

            const tdId = document.createElement('td');
            tdId.textContent = `#${item.id}`;

            const tdStatus = document.createElement('td');
            const badge = document.createElement('span');
            badge.className = `order-status-badge ${infoEstado.clase}`;
            badge.textContent = infoEstado.etiqueta;
            tdStatus.appendChild(badge);

            const tdTracking = document.createElement('td');
            tdTracking.textContent = item.trackingCode || '—';

            const tdDate = document.createElement('td');
            tdDate.textContent = formatearFecha(item.updatedAt);

            const tdAction = document.createElement('td');
            const loadBtn = document.createElement('button');
            loadBtn.type = 'button';
            loadBtn.className = 'panel-action-btn';
            loadBtn.textContent = 'Cargar';
            loadBtn.addEventListener('click', () => {
                orderIdInput.value = String(item.id);
                orderStatusSelect.value = item.status;
                orderTrackingInput.value = item.trackingCode || '';
                orderIdInput.focus();
            });
            tdAction.appendChild(loadBtn);

            tr.append(tdId, tdStatus, tdTracking, tdDate, tdAction);
            fragmento.appendChild(tr);
        });

        ordersHistoryBody.replaceChildren(fragmento);
    };

    // ================= PUBLICACIONES DE BLOG Y BORRADORES =================
    const leerBorradores = () => {
        try {
            const raw = localStorage.getItem(CLAVE_BORRADORES);
            const parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    };

    const guardarBorradores = (lista) => {
        localStorage.setItem(CLAVE_BORRADORES, JSON.stringify(lista.slice(0, 20)));
    };

    const abrirConfirmacion = (titulo, mensaje, onConfirmar) => {
        ultimoElementoEnfocado = document.activeElement;
        confirmTitleEl.textContent = titulo;
        confirmTextEl.textContent = mensaje;
        accionConfirmacionPendiente = onConfirmar;
        confirmModalBackdrop.hidden = false;
        document.body.classList.add('modal-open');
        confirmModal.focus();
    };

    const cerrarConfirmacion = () => {
        if (confirmModalBackdrop.hidden) return;
        confirmModalBackdrop.hidden = true;
        document.body.classList.remove('modal-open');
        accionConfirmacionPendiente = null;
        if (ultimoElementoEnfocado && typeof ultimoElementoEnfocado.focus === 'function') {
            ultimoElementoEnfocado.focus();
        }
        ultimoElementoEnfocado = null;
    };

    const leerPostsPendientes = () => {
        try {
            const raw = localStorage.getItem(CLAVE_POSTS_PENDIENTES);
            const parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    };

    const guardarPostsPendientes = (lista) => {
        localStorage.setItem(CLAVE_POSTS_PENDIENTES, JSON.stringify(lista.slice(0, 15)));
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

    const abrirModalBlog = (botonOrigen = null) => {
        if (!blogModalBackdrop || !blogModal) return;
        ultimoFocoBlogModal = botonOrigen || document.activeElement;
        if (blogFormFeedbackEl) limpiarBanner(blogFormFeedbackEl);
        blogModalBackdrop.hidden = false;
        document.body.classList.add('modal-open');
        blogModal.focus();
        postTitleInput.focus();
    };

    const cerrarModalBlog = () => {
        if (!blogModalBackdrop || blogModalBackdrop.hidden) return;
        blogModalBackdrop.hidden = true;
        if (modalBackdrop.hidden && confirmModalBackdrop.hidden) {
            document.body.classList.remove('modal-open');
        }
        if (ultimoFocoBlogModal && typeof ultimoFocoBlogModal.focus === 'function') {
            ultimoFocoBlogModal.focus();
        }
        ultimoFocoBlogModal = null;
    };

    const cancelarEdicionPost = () => {
        postEnEdicionServidor = null;
        borradorEnEdicionId = null;
        if (Editor) Editor.limpiarBorradorRecuperacion(CLAVE_RECUPERACION_SELLER);
        blogForm.reset();
        if (sellerEditor) sellerEditor.limpiar();
        marcarErrorCampo(postTitleInput, postTitleError, '');
        postContentError.textContent = '';
        if (blogFormFeedbackEl) limpiarBanner(blogFormFeedbackEl);
        if (blogFormTitleEl) blogFormTitleEl.textContent = 'Redactar nueva publicación';
        publishPostBtn.textContent = 'Enviar a revisión';
    };

    const renderizarPublicaciones = () => {
        const borradores = leerBorradores();
        const idsServidor = new Set(misPostsServidor.map((p) => String(p.id)));
        const pendientesLocales = leerPostsPendientes().filter(
            (pend) => !idsServidor.has(String(pend.id))
        );
        guardarPostsPendientes(pendientesLocales);

        const publicacionesServidor = misPostsServidor.map((p) => ({
            ...p,
            estadoTipo: p.is_approved ? 'aprobado' : 'pendiente',
            esServidor: true
        }));

        const combinados = [
            ...borradores.map((b) => ({ ...b, estadoTipo: 'borrador', esServidor: false })),
            ...publicacionesServidor,
            ...pendientesLocales.map((p) => ({ ...p, estadoTipo: 'pendiente', esServidor: false }))
        ];

        if (combinados.length === 0) {
            const empty = document.createElement('p');
            empty.className = 'review-empty';
            empty.textContent = 'Aún no hay publicaciones ni borradores registrados. Redacta tu primer artículo con "+ Nueva publicación".';
            blogListEl.replaceChildren(empty);
            if (blogPaginationEl) {
                blogPaginationEl.hidden = true;
                blogPaginationEl.replaceChildren();
            }
            return;
        }

        const paginado = UI && typeof UI.renderizarPaginacion === 'function'
            ? UI.renderizarPaginacion(blogPaginationEl, {
                paginaActual: paginaBlog,
                totalElementos: combinados.length,
                porPagina: POR_PAGINA_BLOG,
                onCambiarPagina: (nuevaPagina) => {
                    paginaBlog = nuevaPagina;
                    renderizarPublicaciones();
                }
            })
            : { inicio: 0, fin: combinados.length, pagina: 1 };

        paginaBlog = paginado.pagina;
        const fragmento = document.createDocumentFragment();
        combinados.slice(paginado.inicio, paginado.fin).forEach((post) => {
            const card = document.createElement('article');
            card.className = 'ticket-card';

            const header = document.createElement('div');
            header.className = 'ticket-card-header';

            const titleWrap = document.createElement('div');
            const autor = post?.users?.first_name || usuarioActual?.first_name || 'Vendedor';
            const meta = document.createElement('span');
            meta.className = 'ticket-card-folio';
            meta.textContent = post.estadoTipo === 'borrador'
                ? `Borrador local · Autor: ${autor}`
                : `ID: ${post.id} · Autor: ${autor}`;

            const title = document.createElement('h3');
            title.className = 'ticket-card-subject';
            title.textContent = post.title || 'Artículo sin título';

            titleWrap.append(meta, title);

            const badge = document.createElement('span');
            if (post.estadoTipo === 'aprobado') {
                badge.className = 'order-status-badge ticket-status-abierto';
                badge.textContent = 'Aprobado';
            } else if (post.estadoTipo === 'pendiente') {
                badge.className = 'order-status-badge ticket-status-revision';
                badge.textContent = 'Pendiente de aprobación';
            } else {
                badge.className = 'order-status-badge ticket-status-cerrado';
                badge.textContent = 'Borrador';
            }

            header.append(titleWrap, badge);

            const footer = document.createElement('div');
            footer.className = 'ticket-card-footer';

            const fecha = document.createElement('time');
            fecha.className = 'ticket-card-date';
            fecha.textContent = formatearFecha(post.created_at);

            footer.appendChild(fecha);

            const acciones = document.createElement('div');
            acciones.className = 'editor-import-actions';

            if (post.estadoTipo === 'borrador') {
                const editBtn = document.createElement('button');
                editBtn.type = 'button';
                editBtn.className = 'panel-action-btn';
                editBtn.textContent = 'Editar';
                editBtn.addEventListener('click', () => {
                    postEnEdicionServidor = null;
                    borradorEnEdicionId = post.id;
                    postTitleInput.value = post.title || '';
                    if (sellerEditor) sellerEditor.establecerHtml(post.content || '');
                    if (blogFormTitleEl) blogFormTitleEl.textContent = 'Editar borrador local';
                    publishPostBtn.textContent = 'Enviar a revisión';
                    abrirModalBlog(editBtn);
                    notificar('Borrador cargado en el editor.', 'info');
                });

                const delBtn = document.createElement('button');
                delBtn.type = 'button';
                delBtn.className = 'btn-cart-clear';
                delBtn.textContent = 'Eliminar';
                delBtn.addEventListener('click', () => {
                    abrirConfirmacion(
                        '¿Eliminar borrador?',
                        `Se eliminará el borrador "${post.title || 'Sin título'}" de este navegador.`,
                        () => {
                            const restantes = leerBorradores().filter((b) => String(b.id) !== String(post.id));
                            guardarBorradores(restantes);
                            if (String(borradorEnEdicionId) === String(post.id)) {
                                cancelarEdicionPost();
                            }
                            renderizarPublicaciones();
                            notificar('Borrador eliminado.', 'info');
                        }
                    );
                });

                acciones.append(editBtn, delBtn);
            } else if (post.esServidor) {
                const editBtn = document.createElement('button');
                editBtn.type = 'button';
                editBtn.className = 'panel-action-btn';
                editBtn.textContent = 'Editar';
                editBtn.addEventListener('click', () => {
                    borradorEnEdicionId = null;
                    postEnEdicionServidor = post;
                    postTitleInput.value = post.title || '';
                    if (sellerEditor) sellerEditor.establecerHtml(post.content || '');
                    if (blogFormTitleEl) blogFormTitleEl.textContent = `Editar publicación #${post.id}`;
                    publishPostBtn.textContent = 'Guardar cambios';
                    abrirModalBlog(editBtn);
                    notificar(`Publicación #${post.id} cargada en el editor.`, 'info');
                });
                acciones.appendChild(editBtn);

                if (post.estadoTipo === 'aprobado') {
                    const link = document.createElement('a');
                    link.className = 'panel-action-btn';
                    link.href = Auth.resolverRutaVista(`blog.html?post=${encodeURIComponent(post.slug || post.id)}`);
                    link.textContent = 'Ver en blog';
                    acciones.appendChild(link);
                }

                const delBtn = document.createElement('button');
                delBtn.type = 'button';
                delBtn.className = 'btn-cart-clear';
                delBtn.textContent = 'Eliminar';
                delBtn.addEventListener('click', () => {
                    abrirConfirmacion(
                        '¿Eliminar publicación?',
                        `Se eliminará permanentemente "${post.title || 'Sin título'}" (ID #${post.id}) junto con sus comentarios.`,
                        async () => {
                            await API.delete(`/blog/${encodeURIComponent(post.id)}`);
                            if (postEnEdicionServidor && String(postEnEdicionServidor.id) === String(post.id)) {
                                cancelarEdicionPost();
                            }
                            guardarPostsPendientes(
                                leerPostsPendientes().filter((p) => String(p.id) !== String(post.id))
                            );
                            try {
                                const rawCola = localStorage.getItem('storemx_blog_pending_queue');
                                const cola = rawCola ? JSON.parse(rawCola) : [];
                                if (Array.isArray(cola)) {
                                    localStorage.setItem(
                                        'storemx_blog_pending_queue',
                                        JSON.stringify(cola.filter((p) => String(p.id) !== String(post.id)))
                                    );
                                }
                            } catch {
                                // Ignorar si localStorage no está disponible
                            }
                            await cargarBlog();
                            mostrarBanner(blogFeedbackEl, 'Publicación eliminada correctamente.', 'success');
                            notificar('Publicación eliminada.', 'success');
                        }
                    );
                });
                acciones.appendChild(delBtn);
            } else {
                const copyBtn = document.createElement('button');
                copyBtn.type = 'button';
                copyBtn.className = 'panel-action-btn';
                copyBtn.textContent = 'Copiar ID';
                copyBtn.addEventListener('click', () => {
                    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                        navigator.clipboard.writeText(String(post.id)).catch(() => {});
                    }
                    notificar(`ID de blog copiado: ${post.id}`, 'info');
                });
                acciones.appendChild(copyBtn);
            }

            footer.appendChild(acciones);
            card.append(header, footer);
            fragmento.appendChild(card);
        });

        blogListEl.replaceChildren(fragmento);
    };

    const cargarBlog = async () => {
        try {
            const res = await API.get('/blog/manage');
            misPostsServidor = Array.isArray(res?.data) ? res.data : [];
        } catch {
            try {
                const resPublico = await API.get('/blog', { conAuth: false });
                const lista = Array.isArray(resPublico?.data) ? resPublico.data : [];
                misPostsServidor = lista.filter((p) => {
                    if (usuarioActual?.id && p.author_id) {
                        return String(p.author_id) === String(usuarioActual.id);
                    }
                    return true;
                });
            } catch {
                misPostsServidor = [];
            }
        }
        actualizarKPIs();
        renderizarPublicaciones();
    };

    // ================= EVENTOS =================
    tabButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
            cambiarPestana(btn.dataset.panel);
        });
    });

    ticketSearchInput.addEventListener('input', () => {
        paginaTickets = 1;
        renderizarTickets();
    });
    refreshTicketsBtn.addEventListener('click', cargarTickets);

    ticketFilterBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
            filtroTicketActivo = btn.dataset.filter || 'todos';
            paginaTickets = 1;
            ticketFilterBtns.forEach((b) => {
                const activo = b === btn;
                b.classList.toggle('is-active', activo);
                b.setAttribute('aria-pressed', String(activo));
            });
            renderizarTickets();
        });
    });

    replyFormEl.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (!ticketActivo) return;
        limpiarBanner(replyFeedbackEl);

        const content = replyInputEl.value.trim();
        if (content.length < 2) {
            mostrarBanner(replyFeedbackEl, 'Escribe una respuesta de al menos 2 caracteres.', 'error');
            replyInputEl.focus();
            return;
        }

        sendReplyBtn.disabled = true;
        sendReplyBtn.textContent = 'Enviando...';

        try {
            const res = await API.post(`/tickets/${encodeURIComponent(ticketActivo.id)}/messages`, {
                content
            });
            mensajesActivos.push({
                ...(res?.data || {}),
                content,
                created_at: res?.data?.created_at || new Date().toISOString(),
                users: { first_name: usuarioActual?.first_name || 'Vendedor', role_id: 3 }
            });
            renderizarMensajesChat();
            replyFormEl.reset();
            notificar('Respuesta enviada al cliente.', 'success');
        } catch (error) {
            mostrarBanner(replyFeedbackEl, error.message || 'No se pudo enviar la respuesta.', 'error');
        } finally {
            sendReplyBtn.disabled = false;
            sendReplyBtn.textContent = 'Enviar respuesta';
        }
    });

    modalCloseBtn.addEventListener('click', cerrarModalChat);
    modalBackdrop.addEventListener('click', (event) => {
        if (event.target === modalBackdrop) {
            cerrarModalChat();
        }
    });

    // Formulario de actualización de pedido
    orderIdInput.addEventListener('input', () => {
        marcarErrorCampo(orderIdInput, orderIdError, '');
        limpiarBanner(orderFeedbackEl);
    });
    orderStatusSelect.addEventListener('change', () => {
        marcarErrorCampo(orderStatusSelect, orderStatusError, '');
        limpiarBanner(orderFeedbackEl);
    });

    const ejecutarActualizacionPedido = async (orderId, status, trackingCode) => {
        updateOrderBtn.disabled = true;
        updateOrderBtn.textContent = 'Actualizando...';

        try {
            const payload = trackingCode ? { status, trackingCode } : { status };
            const res = await API.patch(`/orders/${encodeURIComponent(orderId)}/status`, payload);

            const historial = leerHistorialPedidos().filter((x) => String(x.id) !== String(orderId));
            historial.unshift({
                id: res?.data?.id || orderId,
                status: res?.data?.status || status,
                trackingCode: res?.data?.tracking_code || trackingCode,
                updatedAt: new Date().toISOString()
            });
            guardarHistorialPedidos(historial);
            renderizarHistorialPedidos();

            mostrarBanner(
                orderFeedbackEl,
                res?.message || `Pedido #${orderId} actualizado a "${obtenerInfoPedido(status).etiqueta}".`,
                'success'
            );
            notificar(`Pedido #${orderId} actualizado.`, 'success');
        } catch (error) {
            const mensaje = error instanceof TypeError
                ? 'Error de conexión con el servidor.'
                : (error.message || 'No se pudo actualizar el pedido.');
            mostrarBanner(orderFeedbackEl, mensaje, 'error');
            notificar(mensaje, 'error');
        } finally {
            updateOrderBtn.disabled = false;
            updateOrderBtn.textContent = 'Actualizar pedido';
        }
    };

    orderForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        limpiarBanner(orderFeedbackEl);

        const orderId = orderIdInput.value.trim();
        const status = orderStatusSelect.value;
        const trackingCode = orderTrackingInput.value.trim();

        const idValido = marcarErrorCampo(orderIdInput, orderIdError, orderId ? '' : 'Ingresa el ID del pedido.');
        const statusValido = marcarErrorCampo(orderStatusSelect, orderStatusError, status ? '' : 'Selecciona un estado.');

        if (!idValido || !statusValido) {
            mostrarBanner(orderFeedbackEl, 'Completa los campos obligatorios del pedido.', 'error');
            return;
        }

        if (status === 'cancelado' || status === 'entregado') {
            abrirConfirmacion(
                'Confirmar cambio de estado crítico',
                `¿Confirmas actualizar el pedido #${orderId} a "${obtenerInfoPedido(status).etiqueta}"?`,
                () => ejecutarActualizacionPedido(orderId, status, trackingCode)
            );
            return;
        }

        await ejecutarActualizacionPedido(orderId, status, trackingCode);
    });

    // Formulario de publicación en blog y borradores
    if (openBlogModalBtn) {
        openBlogModalBtn.addEventListener('click', () => {
            cancelarEdicionPost();
            abrirModalBlog(openBlogModalBtn);
        });
    }
    if (blogModalCloseBtn) {
        blogModalCloseBtn.addEventListener('click', cerrarModalBlog);
    }
    if (blogModalBackdrop) {
        blogModalBackdrop.addEventListener('click', (event) => {
            if (event.target === blogModalBackdrop) cerrarModalBlog();
        });
    }

    postTitleInput.addEventListener('input', () => {
        marcarErrorCampo(postTitleInput, postTitleError, '');
        if (blogFormFeedbackEl) limpiarBanner(blogFormFeedbackEl);
    });

    saveDraftBtn.addEventListener('click', () => {
        if (blogFormFeedbackEl) limpiarBanner(blogFormFeedbackEl);
        const title = postTitleInput.value.trim();
        const textoPlano = sellerEditor ? sellerEditor.obtenerTexto() : '';
        const content = sellerEditor ? sellerEditor.obtenerHtml() : '';

        if (title.length < 3 || textoPlano.length < 5) {
            if (blogFormFeedbackEl) {
                mostrarBanner(blogFormFeedbackEl, 'Agrega título y contenido antes de guardar un borrador.', 'error');
            }
            return;
        }

        const borradores = leerBorradores().filter((b) => String(b.id) !== String(borradorEnEdicionId));
        const draftId = borradorEnEdicionId || `draft-${Date.now()}`;
        borradores.unshift({
            id: draftId,
            title,
            content,
            created_at: new Date().toISOString()
        });
        guardarBorradores(borradores);
        cancelarEdicionPost();
        cerrarModalBlog();
        paginaBlog = 1;
        renderizarPublicaciones();
        mostrarBanner(blogFeedbackEl, 'Borrador guardado en este navegador.', 'info');
        notificar('Borrador guardado.', 'success');
    });

    if (cancelEditPostBtn) {
        cancelEditPostBtn.addEventListener('click', () => {
            cancelarEdicionPost();
            cerrarModalBlog();
        });
    }

    if (refreshBlogBtn) {
        refreshBlogBtn.addEventListener('click', cargarBlog);
    }

    blogForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (blogFormFeedbackEl) limpiarBanner(blogFormFeedbackEl);

        const title = postTitleInput.value.trim();
        const textoPlano = sellerEditor ? sellerEditor.obtenerTexto() : '';
        const content = sellerEditor ? sellerEditor.obtenerHtml() : '';
        const stats = sellerEditor && typeof sellerEditor.obtenerEstadisticas === 'function'
            ? sellerEditor.obtenerEstadisticas()
            : null;

        const titleOk = marcarErrorCampo(
            postTitleInput,
            postTitleError,
            title.length >= 5 ? '' : 'El título debe tener al menos 5 caracteres.'
        );
        const contentOk = textoPlano.length >= 20;
        postContentError.textContent = contentOk ? '' : 'El contenido debe tener al menos 20 caracteres.';

        if (!titleOk || !contentOk) {
            if (blogFormFeedbackEl) {
                mostrarBanner(blogFormFeedbackEl, 'Revisa el título y contenido del artículo.', 'error');
            }
            return;
        }

        if (stats && stats.excedeLimite) {
            postContentError.textContent = stats.motivoExceso;
            if (blogFormFeedbackEl) mostrarBanner(blogFormFeedbackEl, stats.motivoExceso, 'error');
            notificar(stats.motivoExceso, 'error');
            return;
        }

        const esEdicion = Boolean(postEnEdicionServidor);
        publishPostBtn.disabled = true;
        publishPostBtn.textContent = esEdicion ? 'Guardando...' : 'Enviando...';

        try {
            if (esEdicion) {
                const postId = postEnEdicionServidor.id;
                const res = await API.put(
                    `/blog/${encodeURIComponent(postId)}`,
                    { title, content },
                    { manejarNoAutorizado: false }
                );
                cancelarEdicionPost();
                cerrarModalBlog();
                await cargarBlog();
                const mensaje = res?.message || 'Publicación actualizada y enviada a revisión.';
                mostrarBanner(blogFeedbackEl, `${mensaje} Un administrador debe aprobar los cambios.`, 'success');
                notificar('Publicación actualizada y enviada a revisión.', 'success');
            } else {
                const res = await API.post('/blog', { title, content }, { manejarNoAutorizado: false });
                const creado = res?.data;
                const borradorUsado = borradorEnEdicionId;
                if (borradorUsado) {
                    guardarBorradores(leerBorradores().filter((b) => String(b.id) !== String(borradorUsado)));
                }

                if (creado?.id !== undefined && creado?.id !== null) {
                    const nuevoRegistro = {
                        id: creado.id,
                        slug: creado.slug || '',
                        title: creado.title || title,
                        author: usuarioActual?.first_name || 'Vendedor',
                        created_at: creado.created_at || new Date().toISOString(),
                        users: { first_name: usuarioActual?.first_name || 'Vendedor' }
                    };
                    try {
                        const rawCola = localStorage.getItem('storemx_blog_pending_queue');
                        const cola = rawCola ? JSON.parse(rawCola) : [];
                        const listaCola = Array.isArray(cola) ? cola.filter((p) => String(p.id) !== String(creado.id)) : [];
                        listaCola.unshift(nuevoRegistro);
                        localStorage.setItem('storemx_blog_pending_queue', JSON.stringify(listaCola.slice(0, 25)));
                    } catch {
                        // Ignorar si localStorage no está disponible
                    }
                }

                cancelarEdicionPost();
                cerrarModalBlog();
                paginaBlog = 1;
                await cargarBlog();
                const idTexto = creado?.id ? ` ID de blog: ${creado.id}.` : '';
                mostrarBanner(
                    blogFeedbackEl,
                    `${res?.message || 'Publicación enviada a revisión administrativa.'}${idTexto}`,
                    'success'
                );
                notificar(creado?.id ? `Artículo enviado (ID: ${creado.id}).` : 'Artículo enviado a revisión.', 'success');
            }
        } catch (error) {
            if (error?.status === 401) {
                if (Editor) {
                    Editor.guardarBorradorRecuperacion(CLAVE_RECUPERACION_SELLER, {
                        title,
                        content,
                        postId: postEnEdicionServidor?.id || null,
                        savedAt: new Date().toISOString()
                    });
                }
                if (blogFormFeedbackEl) {
                    mostrarBannerConEnlaceLogin(
                        blogFormFeedbackEl,
                        'Tu sesión expiró (401). Guardamos tu borrador automáticamente; inicia sesión para recuperarlo y publicar.',
                        'seller.html'
                    );
                }
                notificar('Sesión expirada. Tu borrador se respaldó localmente.', 'error');
            } else if (error?.status === 413) {
                const msg = error.message || 'El artículo supera el límite máximo permitido. Reduce o comprime las imágenes.';
                if (blogFormFeedbackEl) mostrarBanner(blogFormFeedbackEl, msg, 'error');
                notificar(msg, 'error');
            } else {
                const mensaje = error instanceof TypeError
                    ? 'Error de conexión con el servidor.'
                    : (error.message || 'No se pudo guardar la publicación.');
                if (blogFormFeedbackEl) mostrarBanner(blogFormFeedbackEl, mensaje, 'error');
                notificar(mensaje, 'error');
            }
        } finally {
            const statsActual = sellerEditor && typeof sellerEditor.obtenerEstadisticas === 'function'
                ? sellerEditor.obtenerEstadisticas()
                : null;
            publishPostBtn.disabled = Boolean(statsActual?.excedeLimite);
            publishPostBtn.textContent = postEnEdicionServidor ? 'Guardar cambios' : 'Enviar a revisión';
        }
    });

    confirmCancelBtn.addEventListener('click', cerrarConfirmacion);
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
            const msg = error?.message || 'No se pudo completar la acción.';
            mostrarBanner(blogFeedbackEl, msg, 'error');
            notificar(msg, 'error');
        } finally {
            confirmOkBtn.disabled = false;
            confirmOkBtn.textContent = textoPrevio;
        }
    });
    confirmModalBackdrop.addEventListener('click', (event) => {
        if (event.target === confirmModalBackdrop) cerrarConfirmacion();
    });
    document.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape') return;
        if (confirmModalBackdrop && !confirmModalBackdrop.hidden) {
            cerrarConfirmacion();
            return;
        }
        if (blogModalBackdrop && !blogModalBackdrop.hidden) {
            cerrarModalBlog();
            return;
        }
        if (!modalBackdrop.hidden) {
            cerrarModalChat();
        }
    });

    window.addEventListener('storemx:session-changed', (event) => {
        if (event?.detail?.redirigiendo) return;
        if (!Auth.estaAutenticado()) {
            window.location.replace(Auth.resolverRutaVista('login.html?redirect=seller.html'));
        } else if (Auth.obtenerRolUsuario().id !== 3) {
            window.location.replace(Auth.resolverRutaVista('index.html'));
        }
    });

    const restaurarBorradorRecuperacion = () => {
        if (!Editor || !sellerEditor) return;
        const recuperado = Editor.leerBorradorRecuperacion(CLAVE_RECUPERACION_SELLER);
        if (!recuperado || (!recuperado.title && !recuperado.content)) return;
        postTitleInput.value = recuperado.title || '';
        sellerEditor.establecerHtml(recuperado.content || '');
        if (recuperado.postId) {
            const coincidente = misPostsServidor.find((p) => String(p.id) === String(recuperado.postId));
            if (coincidente) {
                postEnEdicionServidor = coincidente;
                if (blogFormTitleEl) blogFormTitleEl.textContent = `Editar publicación #${coincidente.id}`;
                publishPostBtn.textContent = 'Guardar cambios';
            }
        }
        cambiarPestana('blog');
        abrirModalBlog(openBlogModalBtn);
        if (blogFormFeedbackEl) {
            mostrarBanner(
                blogFormFeedbackEl,
                'Recuperamos tu borrador guardado tras una sesión expirada. Ya puedes enviarlo nuevamente.',
                'info'
            );
        }
        notificar('Borrador recuperado en el editor.', 'info');
    };

    renderizarHistorialPedidos();
    cargarTickets();
    cargarBlog().then(restaurarBorradorRecuperacion);
});
