// Bike Store MX-frontend/js/support.js
// Lógica del Centro de Soporte del cliente (role_id === 2): creación de tickets, historial y chat con soporte.

document.addEventListener('DOMContentLoaded', () => {
    'use strict';

    const Auth = window.StoreMX?.Auth;
    const API = window.StoreMX?.API;
    const UI = window.StoreMX?.UI;

    if (!Auth || !API) return;

    // Protección de ruta: solo clientes autenticados (role_id === 2)
    if (!Auth.estaAutenticado() || Auth.obtenerRolUsuario().id !== 2) {
        window.location.replace(Auth.resolverRutaVista('login.html?redirect=support.html'));
        return;
    }

    const supportForm = document.getElementById('support-form');
    const formFeedbackEl = document.getElementById('support-form-feedback');
    const topicSelect = document.getElementById('ticket-topic');
    const orderSelect = document.getElementById('ticket-order');
    const subjectInput = document.getElementById('ticket-subject');
    const descriptionInput = document.getElementById('ticket-description');
    const descriptionCountEl = document.getElementById('ticket-description-count');
    const attachmentInput = document.getElementById('ticket-attachment');
    const clearAttachmentBtn = document.getElementById('btn-clear-ticket-attachment');
    const attachmentPreviewWrap = document.getElementById('ticket-attachment-preview-wrap');
    const attachmentPreviewImg = document.getElementById('ticket-attachment-preview');
    const createTicketBtn = document.getElementById('btn-create-ticket');

    const filterButtons = Array.from(document.querySelectorAll('.orders-filter-btn'));
    const ticketsCountEl = document.getElementById('tickets-count');
    const ticketsFeedbackEl = document.getElementById('tickets-feedback');
    const ticketsLoadingEl = document.getElementById('tickets-loading');
    const ticketsEmptyEl = document.getElementById('tickets-empty');
    const ticketsEmptyTitleEl = document.getElementById('tickets-empty-title');
    const ticketsEmptyMsgEl = document.getElementById('tickets-empty-message');
    const showAllTicketsBtn = document.getElementById('btn-tickets-show-all');
    const ticketsListEl = document.getElementById('tickets-list');

    const modalBackdrop = document.getElementById('ticket-modal-backdrop');
    const modalEl = document.getElementById('ticket-modal');
    const chatRefreshBtn = document.getElementById('btn-support-chat-refresh');
    const modalCloseBtn = document.getElementById('ticket-modal-close');
    const modalStatusEl = document.getElementById('ticket-modal-status');
    const modalTitleEl = document.getElementById('ticket-modal-title');
    const modalMetaEl = document.getElementById('ticket-modal-meta');
    const chatLoadingEl = document.getElementById('ticket-chat-loading');
    const chatMessagesEl = document.getElementById('ticket-chat-messages');
    const closedNoticeEl = document.getElementById('ticket-closed-notice');
    const replyFormEl = document.getElementById('ticket-reply-form');
    const replyFeedbackEl = document.getElementById('ticket-reply-feedback');
    const replyInputEl = document.getElementById('ticket-reply-input');
    const sendReplyBtn = document.getElementById('btn-send-reply');

    const formateadorPrecio = new Intl.NumberFormat('es-MX', {
        style: 'currency',
        currency: 'MXN'
    });

    const ESTADOS_TICKET = {
        abierto: { etiqueta: 'Abierto', clase: 'ticket-status-abierto' },
        en_revision: { etiqueta: 'En revisión', clase: 'ticket-status-revision' },
        'en revision': { etiqueta: 'En revisión', clase: 'ticket-status-revision' },
        en_proceso: { etiqueta: 'En revisión', clase: 'ticket-status-revision' },
        respondido: { etiqueta: 'Respondido', clase: 'ticket-status-respondido' },
        cerrado: { etiqueta: 'Cerrado', clase: 'ticket-status-cerrado' }
    };

    const configuracionCampos = [
        {
            campo: topicSelect,
            error: document.getElementById('ticket-topic-error'),
            validar: (v) => v ? '' : 'Selecciona una categoría o motivo.'
        },
        {
            campo: subjectInput,
            error: document.getElementById('ticket-subject-error'),
            validar: (v) => {
                if (!v) return 'Ingresa un asunto para tu ticket.';
                if (v.length < 5) return 'El asunto debe tener al menos 5 caracteres.';
                return '';
            }
        },
        {
            campo: descriptionInput,
            error: document.getElementById('ticket-description-error'),
            validar: (v) => {
                if (!v) return 'Describe tu consulta o problema.';
                if (v.length < 15) return 'La descripción debe tener al menos 15 caracteres.';
                if (v.length > 1000) return 'La descripción no puede superar los 1000 caracteres.';
                return '';
            }
        }
    ];

    let tickets = [];
    let filtroActivo = 'todos';
    let ticketActivo = null;
    let mensajesActivos = [];
    let chatPollingTimer = null;
    let ultimoElementoEnfocado = null;

    const notificar = (mensaje, tipo = 'info') => {
        if (UI && typeof UI.mostrarToast === 'function') {
            UI.mostrarToast(mensaje, tipo);
        }
    };

    const formatearFolioCorto = (id) => {
        const texto = String(id || '').trim();
        if (texto.length <= 12) return texto;
        return `${texto.slice(0, 8)}...`;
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

    const obtenerInfoEstado = (status) => {
        const clave = String(status || 'abierto').toLowerCase().trim();
        return ESTADOS_TICKET[clave] || { etiqueta: clave, clase: 'ticket-status-abierto' };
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

    const actualizarContadorDescripcion = () => {
        descriptionCountEl.textContent = String(descriptionInput.value.length);
    };

    const poblarSelectorPedidos = (ordenes) => {
        const opcionBase = document.createElement('option');
        opcionBase.value = '';
        opcionBase.textContent = 'Ninguno / Consulta general';

        const opciones = [opcionBase];
        (Array.isArray(ordenes) ? ordenes : []).forEach((order) => {
            const opt = document.createElement('option');
            opt.value = String(order.id);
            const total = formateadorPrecio.format(Number(order.total_amount) || 0);
            opt.textContent = `Pedido #${order.id} · ${total} (${order.status || 'pendiente'})`;
            opciones.push(opt);
        });

        orderSelect.replaceChildren(...opciones);
    };

    const renderizarContenidoMensaje = (contenedor, rawContent) => {
        const textoCrudo = String(rawContent || '');
        const regexImg = /\[\[IMG:(data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+)\]\]/g;
        let ultimoIndice = 0;
        let coincidencia;

        while ((coincidencia = regexImg.exec(textoCrudo)) !== null) {
            const fragmentoTexto = textoCrudo.slice(ultimoIndice, coincidencia.index).trim();
            if (fragmentoTexto) {
                const p = document.createElement('p');
                p.className = 'chat-bubble-text';
                p.textContent = fragmentoTexto;
                contenedor.appendChild(p);
            }
            const img = document.createElement('img');
            img.className = 'chat-attachment-image';
            img.src = coincidencia[1];
            img.alt = 'Imagen adjunta al ticket';
            img.loading = 'lazy';
            contenedor.appendChild(img);
            ultimoIndice = coincidencia.index + coincidencia[0].length;
        }

        const restante = textoCrudo.slice(ultimoIndice).trim();
        if (restante || contenedor.childNodes.length === 0) {
            const p = document.createElement('p');
            p.className = 'chat-bubble-text';
            p.textContent = restante;
            contenedor.appendChild(p);
        }
    };

    const renderizarMensajesChat = () => {
        if (mensajesActivos.length === 0) {
            const empty = document.createElement('p');
            empty.className = 'review-empty';
            empty.textContent = 'Aún no hay mensajes en este ticket. Envía un mensaje para iniciar la conversación.';
            chatMessagesEl.replaceChildren(empty);
            return;
        }

        const usuarioActual = Auth.obtenerUsuario();
        const fragmento = document.createDocumentFragment();

        mensajesActivos.forEach((msg) => {
            const roleId = Number(msg?.users?.role_id);
            const esCliente = roleId === 2 || (!roleId && String(msg.sender_id) === String(usuarioActual?.id));

            const bubble = document.createElement('div');
            bubble.className = `chat-bubble ${esCliente ? 'chat-bubble-client' : 'chat-bubble-support'}`;

            const meta = document.createElement('div');
            meta.className = 'chat-bubble-meta';

            const remitente = document.createElement('span');
            if (esCliente) {
                remitente.textContent = msg?.users?.first_name ? `${msg.users.first_name} (Tú)` : 'Tú';
            } else {
                remitente.textContent = msg?.users?.first_name
                    ? `${msg.users.first_name} · Soporte Bike Store MX`
                    : 'Soporte Bike Store MX';
            }

            const fecha = document.createElement('time');
            fecha.textContent = formatearFecha(msg.created_at);

            meta.append(remitente, fecha);

            const bodyWrap = document.createElement('div');
            bodyWrap.className = 'chat-bubble-body';
            renderizarContenidoMensaje(bodyWrap, msg.content);

            bubble.append(meta, bodyWrap);
            fragmento.appendChild(bubble);
        });

        chatMessagesEl.replaceChildren(fragmento);
        chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
    };

    const obtenerFirmaMensajes = (lista = []) => {
        if (!Array.isArray(lista) || lista.length === 0) return '0';
        const ultimo = lista[lista.length - 1];
        return `${lista.length}:${ultimo?.id || ''}:${ultimo?.created_at || ''}`;
    };

    const detenerPollingChat = () => {
        if (chatPollingTimer) {
            window.clearInterval(chatPollingTimer);
            chatPollingTimer = null;
        }
    };

    const cargarConversacion = async (ticketId, { silencioso = false } = {}) => {
        if (!silencioso) {
            chatLoadingEl.hidden = false;
            chatMessagesEl.replaceChildren();
            mensajesActivos = [];
        }

        const firmaPrevia = obtenerFirmaMensajes(mensajesActivos);

        try {
            const res = await API.get(`/tickets/${encodeURIComponent(ticketId)}/messages`);
            const nuevos = Array.isArray(res?.data) ? res.data : [];
            if (!silencioso || obtenerFirmaMensajes(nuevos) !== firmaPrevia) {
                mensajesActivos = nuevos;
                renderizarMensajesChat();
            }
        } catch (error) {
            if (!silencioso) {
                const errEl = document.createElement('p');
                errEl.className = 'review-empty';
                errEl.textContent = error.message || 'No se pudieron cargar los mensajes del ticket.';
                chatMessagesEl.replaceChildren(errEl);
            }
        } finally {
            if (!silencioso) {
                chatLoadingEl.hidden = true;
            }
        }
    };

    const iniciarPollingChat = (ticketId) => {
        detenerPollingChat();
        chatPollingTimer = window.setInterval(() => {
            if (!ticketActivo || modalBackdrop.hidden || document.hidden) return;
            cargarConversacion(ticketId, { silencioso: true });
        }, 15000);
    };

    const abrirTicketModal = async (ticket, botonOrigen) => {
        ticketActivo = ticket;
        ultimoElementoEnfocado = botonOrigen || document.activeElement;

        const infoEstado = obtenerInfoEstado(ticket.status);
        const estaCerrado = String(ticket.status || '').toLowerCase().trim() === 'cerrado';

        modalStatusEl.className = `order-status-badge ${infoEstado.clase}`;
        modalStatusEl.textContent = infoEstado.etiqueta;
        modalTitleEl.textContent = ticket.subject || `Ticket #${formatearFolioCorto(ticket.id)}`;

        const folioSpan = document.createElement('span');
        folioSpan.textContent = `Folio #${formatearFolioCorto(ticket.id)}`;
        folioSpan.title = String(ticket.id);
        const fechaSpan = document.createElement('span');
        fechaSpan.textContent = `Abierto el ${formatearFecha(ticket.created_at)}`;
        modalMetaEl.replaceChildren(folioSpan, fechaSpan);

        limpiarBanner(replyFeedbackEl);
        replyFormEl.reset();
        closedNoticeEl.hidden = !estaCerrado;
        replyFormEl.hidden = estaCerrado;

        modalBackdrop.hidden = false;
        document.body.classList.add('modal-open');
        modalEl.focus();

        await cargarConversacion(ticket.id);
        iniciarPollingChat(ticket.id);
    };

    const cerrarModal = () => {
        if (modalBackdrop.hidden) return;
        detenerPollingChat();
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

        const infoEstado = obtenerInfoEstado(ticket.status);

        const header = document.createElement('div');
        header.className = 'ticket-card-header';

        const titleWrap = document.createElement('div');
        const folio = document.createElement('span');
        folio.className = 'ticket-card-folio';
        folio.textContent = `Ticket #${formatearFolioCorto(ticket.id)}`;
        folio.title = String(ticket.id);

        const subject = document.createElement('h3');
        subject.className = 'ticket-card-subject';
        subject.textContent = ticket.subject || 'Consulta de soporte';

        titleWrap.append(folio, subject);

        const badge = document.createElement('span');
        badge.className = `order-status-badge ${infoEstado.clase}`;
        badge.textContent = infoEstado.etiqueta;

        header.append(titleWrap, badge);

        const footer = document.createElement('div');
        footer.className = 'ticket-card-footer';

        const fecha = document.createElement('time');
        fecha.className = 'ticket-card-date';
        fecha.textContent = `Creado: ${formatearFecha(ticket.created_at)}`;

        const openBtn = document.createElement('button');
        openBtn.type = 'button';
        openBtn.className = 'order-detail-btn';
        openBtn.textContent = 'Ver conversación';
        openBtn.addEventListener('click', () => abrirTicketModal(ticket, openBtn));

        footer.append(fecha, openBtn);
        card.append(header, footer);
        return card;
    };

    const coincideFiltro = (ticket) => {
        if (filtroActivo === 'todos') return true;
        const status = String(ticket.status || 'abierto').toLowerCase().trim();

        if (filtroActivo === 'abierto') {
            return status === 'abierto';
        }
        if (filtroActivo === 'en-curso') {
            return ['en_revision', 'en revision', 'en_proceso', 'respondido'].includes(status);
        }
        if (filtroActivo === 'cerrado') {
            return status === 'cerrado';
        }
        return true;
    };

    const renderizarTickets = () => {
        const filtrados = tickets.filter(coincideFiltro);
        const total = tickets.length;

        if (total === 0) {
            ticketsCountEl.textContent = '0 tickets registrados';
            ticketsEmptyTitleEl.textContent = 'Aún no tienes tickets registrados';
            ticketsEmptyMsgEl.textContent =
                'Si necesitas ayuda con un producto, pedido o garantía, utiliza el formulario de la izquierda para abrir tu primer ticket.';
            showAllTicketsBtn.hidden = true;
            ticketsEmptyEl.hidden = false;
            ticketsListEl.replaceChildren();
            return;
        }

        ticketsCountEl.textContent = `Mostrando ${filtrados.length} de ${total} ${total === 1 ? 'ticket' : 'tickets'}`;

        if (filtrados.length === 0) {
            ticketsEmptyTitleEl.textContent = 'Sin tickets en este estado';
            ticketsEmptyMsgEl.textContent = 'No hay tickets registrados con el filtro seleccionado.';
            showAllTicketsBtn.hidden = false;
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

    const aplicarFiltro = (nuevoFiltro) => {
        filtroActivo = nuevoFiltro;
        filterButtons.forEach((btn) => {
            const activo = btn.dataset.filter === nuevoFiltro;
            btn.classList.toggle('is-active', activo);
            btn.setAttribute('aria-pressed', String(activo));
        });
        renderizarTickets();
    };

    const cargarDatosIniciales = async () => {
        ticketsLoadingEl.hidden = false;
        ticketsEmptyEl.hidden = true;
        limpiarBanner(ticketsFeedbackEl);

        try {
            const [resTickets, resOrdenes] = await Promise.all([
                API.get('/tickets'),
                API.get('/orders/my-orders').catch(() => null)
            ]);

            tickets = Array.isArray(resTickets?.data) ? resTickets.data : [];
            poblarSelectorPedidos(resOrdenes?.data);
            renderizarTickets();
        } catch (error) {
            tickets = [];
            ticketsCountEl.textContent = 'No se pudieron cargar tus tickets';
            ticketsListEl.replaceChildren();
            const mensaje = error instanceof TypeError
                ? 'Error de conexión con el servidor. Verifica que la API esté activa en el puerto 3000.'
                : (error.message || 'No se pudieron obtener tus tickets de soporte.');
            mostrarBanner(ticketsFeedbackEl, mensaje, 'error');
        } finally {
            ticketsLoadingEl.hidden = true;
        }
    };

    // Validación reactiva en campos del formulario de creación
    configuracionCampos.forEach((cfg) => {
        const evento = cfg.campo.tagName === 'SELECT' ? 'change' : 'input';
        cfg.campo.addEventListener(evento, () => {
            limpiarErrorCampo(cfg);
            limpiarBanner(formFeedbackEl);
            if (cfg.campo === descriptionInput) {
                actualizarContadorDescripcion();
            }
        });
        cfg.campo.addEventListener('blur', () => {
            validarCampo(cfg);
        });
    });

    let imagenAdjuntaDataUrl = '';

    const limpiarAdjunto = () => {
        imagenAdjuntaDataUrl = '';
        if (attachmentInput) attachmentInput.value = '';
        if (attachmentPreviewImg) attachmentPreviewImg.removeAttribute('src');
        if (attachmentPreviewWrap) attachmentPreviewWrap.hidden = true;
        if (clearAttachmentBtn) clearAttachmentBtn.hidden = true;
    };

    const optimizarImagenAdjunto = (archivo) => new Promise((resolve, reject) => {
        if (!archivo || !/^image\/(png|jpeg|webp)$/i.test(archivo.type)) {
            reject(new Error('Selecciona una imagen PNG, JPG o WEBP válida.'));
            return;
        }
        if (archivo.size > 5 * 1024 * 1024) {
            reject(new Error('La imagen seleccionada supera el máximo de 5 MB.'));
            return;
        }

        const reader = new FileReader();
        reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
        reader.onload = () => {
            const img = new Image();
            img.onerror = () => reject(new Error('No se pudo procesar la imagen seleccionada.'));
            img.onload = () => {
                const maxAncho = 900;
                const escala = img.width > maxAncho ? maxAncho / img.width : 1;
                const canvas = document.createElement('canvas');
                canvas.width = Math.max(1, Math.round(img.width * escala));
                canvas.height = Math.max(1, Math.round(img.height * escala));
                const ctx = canvas.getContext('2d');
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
                if (dataUrl.length > 380000) {
                    const comprimido = canvas.toDataURL('image/jpeg', 0.58);
                    resolve(comprimido);
                    return;
                }
                resolve(dataUrl);
            };
            img.src = String(reader.result || '');
        };
        reader.readAsDataURL(archivo);
    });

    if (attachmentInput) {
        attachmentInput.addEventListener('change', async () => {
            const archivo = attachmentInput.files?.[0];
            if (!archivo) {
                limpiarAdjunto();
                return;
            }
            try {
                const optimizada = await optimizarImagenAdjunto(archivo);
                imagenAdjuntaDataUrl = optimizada;
                if (attachmentPreviewImg) attachmentPreviewImg.src = optimizada;
                if (attachmentPreviewWrap) attachmentPreviewWrap.hidden = false;
                if (clearAttachmentBtn) clearAttachmentBtn.hidden = false;
            } catch (error) {
                limpiarAdjunto();
                const msg = error?.message || 'No se pudo adjuntar la imagen.';
                mostrarBanner(formFeedbackEl, msg, 'error');
                notificar(msg, 'error');
            }
        });
    }

    if (clearAttachmentBtn) {
        clearAttachmentBtn.addEventListener('click', limpiarAdjunto);
    }

    // Crear nuevo ticket + primer mensaje descriptivo
    supportForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        limpiarBanner(formFeedbackEl);

        const invalidos = configuracionCampos.filter((cfg) => !validarCampo(cfg));
        if (invalidos.length > 0) {
            mostrarBanner(formFeedbackEl, 'Revisa los campos marcados antes de enviar tu ticket.', 'error');
            invalidos[0].campo.focus();
            return;
        }

        const categoria = topicSelect.value;
        const pedidoId = orderSelect.value;
        const asuntoTexto = subjectInput.value.trim();
        const descripcion = descriptionInput.value.trim();

        const subjectFinal = pedidoId
            ? `[${categoria}] Pedido #${pedidoId} - ${asuntoTexto}`
            : `[${categoria}] ${asuntoTexto}`;

        const baseContenido = pedidoId
            ? `Categoría: ${categoria}\nPedido relacionado: #${pedidoId}\n\n${descripcion}`
            : `Categoría: ${categoria}\n\n${descripcion}`;
        const contenidoInicial = imagenAdjuntaDataUrl
            ? `${baseContenido}\n\n[[IMG:${imagenAdjuntaDataUrl}]]`
            : baseContenido;

        createTicketBtn.disabled = true;
        createTicketBtn.textContent = 'Enviando ticket...';

        try {
            const resTicket = await API.post('/tickets', { subject: subjectFinal });
            const nuevoTicket = resTicket?.data;

            if (nuevoTicket?.id) {
                try {
                    await API.post(`/tickets/${encodeURIComponent(nuevoTicket.id)}/messages`, {
                        content: contenidoInicial
                    });
                } catch {
                    // El ticket quedó abierto; si falla el primer mensaje no bloqueamos al usuario
                }
                tickets.unshift(nuevoTicket);
                renderizarTickets();
            } else {
                await cargarDatosIniciales();
            }

            supportForm.reset();
            limpiarAdjunto();
            actualizarContadorDescripcion();
            mostrarBanner(
                formFeedbackEl,
                'Tu ticket de soporte fue abierto correctamente. Puedes seguir la conversación en la lista.',
                'success'
            );
            notificar('Ticket de soporte creado correctamente.', 'success');
        } catch (error) {
            const mensaje = error instanceof TypeError
                ? 'Error de conexión con el servidor. Verifica que la API esté activa.'
                : (error.message || 'No se pudo abrir el ticket de soporte.');
            mostrarBanner(formFeedbackEl, mensaje, 'error');
            notificar(mensaje, 'error');
        } finally {
            createTicketBtn.disabled = false;
            createTicketBtn.textContent = 'Enviar ticket de soporte';
        }
    });

    // Responder dentro del chat del ticket
    replyFormEl.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (!ticketActivo) return;
        limpiarBanner(replyFeedbackEl);

        const content = replyInputEl.value.trim();
        if (content.length < 2) {
            mostrarBanner(replyFeedbackEl, 'Escribe un mensaje de al menos 2 caracteres.', 'error');
            replyInputEl.focus();
            return;
        }

        sendReplyBtn.disabled = true;
        sendReplyBtn.textContent = 'Enviando...';

        try {
            const res = await API.post(`/tickets/${encodeURIComponent(ticketActivo.id)}/messages`, {
                content
            });
            const usuario = Auth.obtenerUsuario();
            const nuevoMensaje = {
                ...(res?.data || {}),
                content,
                created_at: res?.data?.created_at || new Date().toISOString(),
                users: { first_name: usuario?.first_name || 'Cliente', role_id: 2 }
            };
            mensajesActivos.push(nuevoMensaje);
            renderizarMensajesChat();
            replyFormEl.reset();
            notificar('Mensaje enviado a soporte.', 'success');
        } catch (error) {
            mostrarBanner(replyFeedbackEl, error.message || 'No se pudo enviar el mensaje.', 'error');
        } finally {
            sendReplyBtn.disabled = false;
            sendReplyBtn.textContent = 'Enviar mensaje';
        }
    });

    filterButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
            aplicarFiltro(btn.dataset.filter || 'todos');
        });
    });

    showAllTicketsBtn.addEventListener('click', () => aplicarFiltro('todos'));

    if (chatRefreshBtn) {
        chatRefreshBtn.addEventListener('click', async () => {
            if (!ticketActivo) return;
            chatRefreshBtn.disabled = true;
            await cargarConversacion(ticketActivo.id, { silencioso: true });
            chatRefreshBtn.disabled = false;
            notificar('Conversación actualizada.', 'info');
        });
    }
    modalCloseBtn.addEventListener('click', cerrarModal);
    window.addEventListener('beforeunload', detenerPollingChat);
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

    window.addEventListener('storemx:session-changed', (event) => {
        if (event?.detail?.redirigiendo) return;
        if (!Auth.estaAutenticado() || Auth.obtenerRolUsuario().id !== 2) {
            window.location.replace(Auth.resolverRutaVista('login.html?redirect=support.html'));
        }
    });

    actualizarContadorDescripcion();
    cargarDatosIniciales();
});
