// Bike Store MX-frontend/js/seller.js
// Lógica del Panel de Vendedor (role_id === 3): tickets y chat con clientes, actualización de pedidos y publicaciones.

document.addEventListener('DOMContentLoaded', () => {
    'use strict';

    const Auth = window.StoreMX?.Auth;
    const API = window.StoreMX?.API;
    const UI = window.StoreMX?.UI;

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
    const blogForm = document.getElementById('seller-blog-form');
    const blogFeedbackEl = document.getElementById('seller-blog-feedback');
    const postTitleInput = document.getElementById('seller-post-title');
    const postTitleError = document.getElementById('seller-post-title-error');
    const postContentInput = document.getElementById('seller-post-content');
    const postContentError = document.getElementById('seller-post-content-error');
    const publishPostBtn = document.getElementById('btn-publish-post');
    const blogListEl = document.getElementById('seller-blog-list');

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

    let tickets = [];
    let filtroTicketActivo = 'todos';
    let ticketActivo = null;
    let mensajesActivos = [];
    let postsAprobados = [];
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
        statBlogCount.textContent = String(postsAprobados.length);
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

        ticketsCountEl.textContent = `Mostrando ${filtrados.length} de ${tickets.length} ${tickets.length === 1 ? 'ticket' : 'tickets'}`;

        if (filtrados.length === 0) {
            ticketsEmptyEl.hidden = false;
            ticketsListEl.replaceChildren();
            return;
        }

        ticketsEmptyEl.hidden = true;
        const fragmento = document.createDocumentFragment();
        filtrados.forEach((ticket) => {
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

    // ================= PUBLICACIONES DE BLOG =================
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

    const renderizarPublicaciones = () => {
        const pendientes = leerPostsPendientes().filter((pend) => {
            return !postsAprobados.some(
                (aprobado) => String(aprobado.id) === String(pend.id) || String(aprobado.slug) === String(pend.slug)
            );
        });
        guardarPostsPendientes(pendientes);

        const combinados = [
            ...pendientes.map((p) => ({ ...p, aprobado: false })),
            ...postsAprobados.map((p) => ({ ...p, aprobado: true }))
        ];

        if (combinados.length === 0) {
            const empty = document.createElement('p');
            empty.className = 'review-empty';
            empty.textContent = 'Aún no hay publicaciones registradas. Redacta tu primer artículo en el formulario.';
            blogListEl.replaceChildren(empty);
            return;
        }

        const fragmento = document.createDocumentFragment();
        combinados.slice(0, 12).forEach((post) => {
            const card = document.createElement('article');
            card.className = 'ticket-card';

            const header = document.createElement('div');
            header.className = 'ticket-card-header';

            const titleWrap = document.createElement('div');
            const autor = post?.users?.first_name || usuarioActual?.first_name || 'Vendedor';
            const meta = document.createElement('span');
            meta.className = 'ticket-card-folio';
            meta.textContent = `ID: ${post.id} · Autor: ${autor}`;

            const title = document.createElement('h3');
            title.className = 'ticket-card-subject';
            title.textContent = post.title || 'Artículo sin título';

            titleWrap.append(meta, title);

            const badge = document.createElement('span');
            badge.className = `order-status-badge ${post.aprobado ? 'ticket-status-abierto' : 'ticket-status-revision'}`;
            badge.textContent = post.aprobado ? 'Aprobado' : 'Pendiente de aprobación';

            header.append(titleWrap, badge);

            const footer = document.createElement('div');
            footer.className = 'ticket-card-footer';

            const fecha = document.createElement('time');
            fecha.className = 'ticket-card-date';
            fecha.textContent = formatearFecha(post.created_at);

            footer.appendChild(fecha);

            if (post.aprobado) {
                const link = document.createElement('a');
                link.className = 'panel-action-btn';
                link.href = Auth.resolverRutaVista(`blog.html?post=${encodeURIComponent(post.slug || post.id)}`);
                link.textContent = 'Ver en blog';
                footer.appendChild(link);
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
                footer.appendChild(copyBtn);
            }

            card.append(header, footer);
            fragmento.appendChild(card);
        });

        blogListEl.replaceChildren(fragmento);
    };

    const cargarBlog = async () => {
        try {
            const res = await API.get('/blog', { conAuth: false });
            postsAprobados = Array.isArray(res?.data) ? res.data : [];
        } catch {
            postsAprobados = [];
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

    ticketSearchInput.addEventListener('input', renderizarTickets);
    refreshTicketsBtn.addEventListener('click', cargarTickets);

    ticketFilterBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
            filtroTicketActivo = btn.dataset.filter || 'todos';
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
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && !modalBackdrop.hidden) {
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
    });

    // Formulario de publicación en blog
    postTitleInput.addEventListener('input', () => {
        marcarErrorCampo(postTitleInput, postTitleError, '');
        limpiarBanner(blogFeedbackEl);
    });
    postContentInput.addEventListener('input', () => {
        marcarErrorCampo(postContentInput, postContentError, '');
        limpiarBanner(blogFeedbackEl);
    });

    blogForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        limpiarBanner(blogFeedbackEl);

        const title = postTitleInput.value.trim();
        const content = postContentInput.value.trim();

        const titleOk = marcarErrorCampo(
            postTitleInput,
            postTitleError,
            title.length >= 5 ? '' : 'El título debe tener al menos 5 caracteres.'
        );
        const contentOk = marcarErrorCampo(
            postContentInput,
            postContentError,
            content.length >= 20 ? '' : 'El contenido debe tener al menos 20 caracteres.'
        );

        if (!titleOk || !contentOk) {
            mostrarBanner(blogFeedbackEl, 'Revisa el título y contenido del artículo.', 'error');
            return;
        }

        publishPostBtn.disabled = true;
        publishPostBtn.textContent = 'Enviando...';

        try {
            const res = await API.post('/blog', { title, content });
            const creado = res?.data;
            const nuevoRegistro = {
                id: creado?.id || Date.now(),
                slug: creado?.slug || '',
                title: creado?.title || title,
                author: usuarioActual?.first_name || 'Vendedor',
                created_at: creado?.created_at || new Date().toISOString(),
                users: { first_name: usuarioActual?.first_name || 'Vendedor' }
            };
            const pendientes = leerPostsPendientes();
            pendientes.unshift(nuevoRegistro);
            guardarPostsPendientes(pendientes);

            if (creado?.id !== undefined && creado?.id !== null) {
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

            renderizarPublicaciones();

            blogForm.reset();
            const idTexto = creado?.id ? ` ID de blog: ${creado.id}.` : '';
            mostrarBanner(
                blogFeedbackEl,
                `${res?.message || 'Publicación enviada a revisión administrativa.'}${idTexto}`,
                'success'
            );
            notificar(creado?.id ? `Artículo enviado (ID: ${creado.id}).` : 'Artículo enviado a revisión.', 'success');
        } catch (error) {
            const mensaje = error instanceof TypeError
                ? 'Error de conexión con el servidor.'
                : (error.message || 'No se pudo enviar la publicación.');
            mostrarBanner(blogFeedbackEl, mensaje, 'error');
            notificar(mensaje, 'error');
        } finally {
            publishPostBtn.disabled = false;
            publishPostBtn.textContent = 'Enviar a revisión';
        }
    });

    window.addEventListener('storemx:session-changed', () => {
        if (!Auth.estaAutenticado()) {
            window.location.replace(Auth.resolverRutaVista('login.html?redirect=seller.html'));
        } else if (Auth.obtenerRolUsuario().id !== 3) {
            window.location.replace(Auth.resolverRutaVista('index.html'));
        }
    });

    renderizarHistorialPedidos();
    cargarTickets();
    cargarBlog();
});
