// Bike Store MX-frontend/js/admin.js
// Lógica del Panel Administrativo (role_id === 4): estadísticas, usuarios/roles, productos, blog, tickets y pedidos.

document.addEventListener('DOMContentLoaded', () => {
    'use strict';

    const Auth = window.StoreMX?.Auth;
    const API = window.StoreMX?.API;
    const UI = window.StoreMX?.UI;

    if (!Auth || !API) return;

    // Protección de ruta: solo administradores autenticados (role_id === 4)
    if (!Auth.estaAutenticado()) {
        window.location.replace(Auth.resolverRutaVista('login.html?redirect=admin.html'));
        return;
    }
    if (Auth.obtenerRolUsuario().id !== 4) {
        window.location.replace(Auth.resolverRutaVista('index.html'));
        return;
    }

    const usuarioActual = Auth.obtenerUsuario();

    // Estadísticas
    const statUsersTotal = document.getElementById('stat-users-total');
    const statSellersTotal = document.getElementById('stat-sellers-total');
    const statProductsTotal = document.getElementById('stat-products-total');
    const statTicketsOpen = document.getElementById('stat-tickets-open');
    const statBlogTotal = document.getElementById('stat-blog-total');

    const roleBreakdownBody = document.getElementById('admin-role-breakdown-body');
    const categorySummaryBody = document.getElementById('admin-category-summary-body');

    // Pestañas
    const tabButtons = Array.from(document.querySelectorAll('.panel-tab'));
    const tabPanels = {
        summary: document.getElementById('panel-admin-summary'),
        users: document.getElementById('panel-admin-users'),
        products: document.getElementById('panel-admin-products'),
        blog: document.getElementById('panel-admin-blog'),
        support: document.getElementById('panel-admin-support')
    };

    // Usuarios
    const userSearchInput = document.getElementById('admin-user-search');
    const userRoleFilter = document.getElementById('admin-user-role-filter');
    const refreshUsersBtn = document.getElementById('btn-refresh-users');
    const usersCountEl = document.getElementById('admin-users-count');
    const usersFeedbackEl = document.getElementById('admin-users-feedback');
    const usersLoadingEl = document.getElementById('admin-users-loading');
    const usersTableWrap = document.getElementById('admin-users-table-wrap');
    const usersBody = document.getElementById('admin-users-body');

    // Modal de rol
    const roleModalBackdrop = document.getElementById('admin-role-modal-backdrop');
    const roleModal = document.getElementById('admin-role-modal');
    const roleModalUserText = document.getElementById('admin-role-modal-user');
    const roleForm = document.getElementById('admin-role-form');
    const roleSelect = document.getElementById('admin-role-select');
    const cancelRoleBtn = document.getElementById('btn-cancel-role');
    const confirmRoleBtn = document.getElementById('btn-confirm-role');

    // Productos
    const productSearchInput = document.getElementById('admin-product-search');
    const openProductModalBtn = document.getElementById('btn-open-product-modal');
    const productsCountEl = document.getElementById('admin-products-count');
    const productsFeedbackEl = document.getElementById('admin-products-feedback');
    const productsLoadingEl = document.getElementById('admin-products-loading');
    const productsTableWrap = document.getElementById('admin-products-table-wrap');
    const productsBody = document.getElementById('admin-products-body');

    // Modal nuevo producto
    const productModalBackdrop = document.getElementById('admin-product-modal-backdrop');
    const productModal = document.getElementById('admin-product-modal');
    const productModalCloseBtn = document.getElementById('admin-product-modal-close');
    const cancelProductBtn = document.getElementById('btn-cancel-product');
    const productForm = document.getElementById('admin-product-form');
    const productFormFeedback = document.getElementById('admin-product-form-feedback');
    const prodSkuInput = document.getElementById('prod-sku');
    const prodSkuError = document.getElementById('prod-sku-error');
    const prodBrandInput = document.getElementById('prod-brand');
    const prodBrandError = document.getElementById('prod-brand-error');
    const prodNameInput = document.getElementById('prod-name');
    const prodNameError = document.getElementById('prod-name-error');
    const prodPriceInput = document.getElementById('prod-price');
    const prodPriceError = document.getElementById('prod-price-error');
    const prodStockInput = document.getElementById('prod-stock');
    const prodStockError = document.getElementById('prod-stock-error');
    const prodCategorySelect = document.getElementById('prod-category');
    const prodImageInput = document.getElementById('prod-image');
    const prodDescriptionInput = document.getElementById('prod-description');
    const saveProductBtn = document.getElementById('btn-save-product');

    // Blog
    const approvePostForm = document.getElementById('admin-approve-post-form');
    const postIdInput = document.getElementById('admin-post-id');
    const postIdError = document.getElementById('admin-post-id-error');
    const blogFeedbackEl = document.getElementById('admin-blog-feedback');
    const pendingBlogListEl = document.getElementById('admin-pending-blog-list');
    const blogListEl = document.getElementById('admin-blog-list');

    // Modal confirmar aprobación
    const approveModalBackdrop = document.getElementById('admin-approve-modal-backdrop');
    const approveModal = document.getElementById('admin-approve-modal');
    const approveModalText = document.getElementById('admin-approve-modal-text');
    const cancelApproveBtn = document.getElementById('btn-cancel-approve');
    const confirmApproveBtn = document.getElementById('btn-confirm-approve');

    // Tickets y Pedidos
    const refreshTicketsBtn = document.getElementById('btn-admin-refresh-tickets');
    const ticketsFeedbackEl = document.getElementById('admin-tickets-feedback');
    const ticketsListEl = document.getElementById('admin-tickets-list');
    const orderForm = document.getElementById('admin-order-form');
    const orderFeedbackEl = document.getElementById('admin-order-feedback');
    const orderIdInput = document.getElementById('admin-order-id');
    const orderIdError = document.getElementById('admin-order-id-error');
    const orderStatusSelect = document.getElementById('admin-order-status');
    const orderStatusError = document.getElementById('admin-order-status-error');
    const orderTrackingInput = document.getElementById('admin-order-tracking');
    const updateOrderBtn = document.getElementById('btn-admin-update-order');

    // Modal chat ticket
    const ticketModalBackdrop = document.getElementById('admin-ticket-modal-backdrop');
    const ticketModal = document.getElementById('admin-ticket-modal');
    const ticketModalCloseBtn = document.getElementById('admin-ticket-modal-close');
    const ticketModalStatus = document.getElementById('admin-ticket-modal-status');
    const ticketModalTitle = document.getElementById('admin-ticket-modal-title');
    const ticketModalMeta = document.getElementById('admin-ticket-modal-meta');
    const chatLoadingEl = document.getElementById('admin-chat-loading');
    const chatMessagesEl = document.getElementById('admin-chat-messages');
    const ticketClosedNotice = document.getElementById('admin-ticket-closed-notice');
    const replyForm = document.getElementById('admin-reply-form');
    const replyFeedback = document.getElementById('admin-reply-feedback');
    const replyInput = document.getElementById('admin-reply-input');
    const sendReplyBtn = document.getElementById('btn-admin-send-reply');

    const formateadorPrecio = new Intl.NumberFormat('es-MX', {
        style: 'currency',
        currency: 'MXN'
    });

    const ROLE_NAME_TO_ID = {
        visitante: 1,
        cliente: 2,
        vendedor: 3,
        admin: 4,
        tecnico: 5
    };

    const ROLE_LABELS = {
        visitante: 'Visitante',
        cliente: 'Cliente',
        vendedor: 'Vendedor',
        admin: 'Administrador',
        tecnico: 'Técnico'
    };

    const ESTADOS_TICKET = {
        abierto: { etiqueta: 'Abierto', clase: 'ticket-status-abierto' },
        en_revision: { etiqueta: 'En revisión', clase: 'ticket-status-revision' },
        'en revision': { etiqueta: 'En revisión', clase: 'ticket-status-revision' },
        en_proceso: { etiqueta: 'En revisión', clase: 'ticket-status-revision' },
        respondido: { etiqueta: 'Respondido', clase: 'ticket-status-respondido' },
        cerrado: { etiqueta: 'Cerrado', clase: 'ticket-status-cerrado' }
    };

    let usuarios = [];
    let productos = [];
    let postsBlog = [];
    let tickets = [];
    let usuarioObjetivoRol = null;
    let postIdPendienteAprobar = '';
    let ticketActivo = null;
    let mensajesActivos = [];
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
            day: 'numeric'
        });
    };

    const abrirModal = (backdrop, dialog, botonOrigen) => {
        ultimoElementoEnfocado = botonOrigen || document.activeElement;
        backdrop.hidden = false;
        document.body.classList.add('modal-open');
        dialog.focus();
    };

    const cerrarModal = (backdrop) => {
        if (backdrop.hidden) return;
        backdrop.hidden = true;
        document.body.classList.remove('modal-open');
        if (ultimoElementoEnfocado && typeof ultimoElementoEnfocado.focus === 'function') {
            ultimoElementoEnfocado.focus();
        }
        ultimoElementoEnfocado = null;
    };

    const cambiarPestana = (nombrePanel) => {
        tabButtons.forEach((btn) => {
            const activo = btn.dataset.panel === nombrePanel;
            btn.classList.toggle('is-active', activo);
            btn.setAttribute('aria-selected', String(activo));
        });
        Object.entries(tabPanels).forEach(([clave, panel]) => {
            if (panel) panel.hidden = clave !== nombrePanel;
        });
    };

    // ================= ESTADÍSTICAS Y RESUMEN =================
    const renderizarEstadisticas = () => {
        const conteoRoles = {
            cliente: 0,
            vendedor: 0,
            admin: 0,
            tecnico: 0
        };

        usuarios.forEach((u) => {
            const rolClave = normalizarTexto(u?.roles?.name || 'cliente');
            if (conteoRoles[rolClave] !== undefined) {
                conteoRoles[rolClave] += 1;
            }
        });

        const ticketsAbiertos = tickets.filter(
            (t) => normalizarTexto(t.status) === 'abierto'
        ).length;

        statUsersTotal.textContent = String(usuarios.length);
        statSellersTotal.textContent = String(conteoRoles.vendedor);
        statProductsTotal.textContent = String(productos.length);
        statTicketsOpen.textContent = String(ticketsAbiertos);
        statBlogTotal.textContent = String(postsBlog.length);

        const fragRoles = document.createDocumentFragment();
        Object.entries(conteoRoles).forEach(([clave, cantidad]) => {
            const tr = document.createElement('tr');
            const tdRol = document.createElement('td');
            tdRol.textContent = ROLE_LABELS[clave] || clave;
            const tdCant = document.createElement('td');
            tdCant.textContent = String(cantidad);
            tr.append(tdRol, tdCant);
            fragRoles.appendChild(tr);
        });
        roleBreakdownBody.replaceChildren(fragRoles);

        const mapaCategorias = new Map();
        productos.forEach((p) => {
            const nombreCat = p?.categories?.name || 'Sin categoría';
            const actual = mapaCategorias.get(nombreCat) || { count: 0, stock: 0 };
            actual.count += 1;
            actual.stock += Math.max(0, Number(p.stock) || 0);
            mapaCategorias.set(nombreCat, actual);
        });

        const fragCats = document.createDocumentFragment();
        if (mapaCategorias.size === 0) {
            const tr = document.createElement('tr');
            const td = document.createElement('td');
            td.colSpan = 3;
            td.textContent = 'Sin productos registrados en el catálogo.';
            tr.appendChild(td);
            fragCats.appendChild(tr);
        } else {
            mapaCategorias.forEach((datos, nombre) => {
                const tr = document.createElement('tr');
                const tdCat = document.createElement('td');
                tdCat.textContent = nombre;
                const tdProd = document.createElement('td');
                tdProd.textContent = String(datos.count);
                const tdStock = document.createElement('td');
                tdStock.textContent = String(datos.stock);
                tr.append(tdCat, tdProd, tdStock);
                fragCats.appendChild(tr);
            });
        }
        categorySummaryBody.replaceChildren(fragCats);
    };

    // ================= USUARIOS Y ROLES =================
    const abrirModalRol = (usuario, botonOrigen) => {
        usuarioObjetivoRol = usuario;
        const nombre = [usuario.first_name, usuario.last_name].filter(Boolean).join(' ').trim() || usuario.email;
        const rolActualClave = normalizarTexto(usuario?.roles?.name || 'cliente');
        roleModalUserText.textContent = `Usuario: ${nombre} (${usuario.email})`;
        roleSelect.value = String(ROLE_NAME_TO_ID[rolActualClave] || 2);
        abrirModal(roleModalBackdrop, roleModal, botonOrigen);
    };

    const renderizarUsuarios = () => {
        const termino = normalizarTexto(userSearchInput.value);
        const rolFiltro = normalizarTexto(userRoleFilter.value);

        const filtrados = usuarios.filter((u) => {
            const rolClave = normalizarTexto(u?.roles?.name || 'cliente');
            if (rolFiltro && rolClave !== rolFiltro) return false;

            if (termino) {
                const nombre = normalizarTexto(`${u.first_name || ''} ${u.last_name || ''}`);
                const correo = normalizarTexto(u.email);
                if (!nombre.includes(termino) && !correo.includes(termino)) return false;
            }
            return true;
        });

        usersCountEl.textContent = `Mostrando ${filtrados.length} de ${usuarios.length} usuarios`;

        if (filtrados.length === 0) {
            usersTableWrap.hidden = true;
            usersBody.replaceChildren();
            return;
        }

        usersTableWrap.hidden = false;
        const fragmento = document.createDocumentFragment();

        filtrados.forEach((u) => {
            const tr = document.createElement('tr');
            const nombreCompleto = [u.first_name, u.last_name].filter(Boolean).join(' ').trim() || 'Sin nombre';
            const rolClave = normalizarTexto(u?.roles?.name || 'cliente');
            const esPropioAdmin = String(u.id) === String(usuarioActual?.id);

            const tdNombre = document.createElement('td');
            tdNombre.textContent = esPropioAdmin ? `${nombreCompleto} (Tú)` : nombreCompleto;

            const tdEmail = document.createElement('td');
            tdEmail.textContent = u.email || '—';

            const tdRol = document.createElement('td');
            const badge = document.createElement('span');
            badge.className = 'order-status-badge ticket-status-abierto';
            badge.textContent = ROLE_LABELS[rolClave] || rolClave;
            tdRol.appendChild(badge);

            const tdFecha = document.createElement('td');
            tdFecha.textContent = formatearFecha(u.created_at);

            const tdAccion = document.createElement('td');
            if (esPropioAdmin) {
                const span = document.createElement('span');
                span.className = 'cart-item-meta';
                span.textContent = 'Protegido';
                tdAccion.appendChild(span);
            } else {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'panel-action-btn';
                btn.textContent = 'Cambiar rol';
                btn.addEventListener('click', () => abrirModalRol(u, btn));
                tdAccion.appendChild(btn);
            }

            tr.append(tdNombre, tdEmail, tdRol, tdFecha, tdAccion);
            fragmento.appendChild(tr);
        });

        usersBody.replaceChildren(fragmento);
    };

    const cargarUsuarios = async () => {
        usersLoadingEl.hidden = false;
        usersTableWrap.hidden = true;
        limpiarBanner(usersFeedbackEl);

        try {
            const res = await API.get('/admin/users');
            usuarios = Array.isArray(res?.data) ? res.data : [];
            renderizarUsuarios();
            renderizarEstadisticas();
        } catch (error) {
            usuarios = [];
            usersCountEl.textContent = 'Error al cargar usuarios';
            mostrarBanner(usersFeedbackEl, error.message || 'No se pudieron consultar los usuarios.', 'error');
        } finally {
            usersLoadingEl.hidden = true;
        }
    };

    // ================= PRODUCTOS Y CATEGORÍAS =================
    const sincronizarSelectorCategorias = () => {
        const opcionBase = document.createElement('option');
        opcionBase.value = '';
        opcionBase.textContent = 'Sin categoría asignada';

        const vistas = new Set();
        const opciones = [opcionBase];

        productos.forEach((p) => {
            if (!p.category_id || vistas.has(String(p.category_id))) return;
            vistas.add(String(p.category_id));
            const opt = document.createElement('option');
            opt.value = String(p.category_id);
            opt.textContent = p?.categories?.name || `Categoría #${p.category_id}`;
            opciones.push(opt);
        });

        prodCategorySelect.replaceChildren(...opciones);
    };

    const renderizarProductos = () => {
        const termino = normalizarTexto(productSearchInput.value);

        const filtrados = productos.filter((p) => {
            if (!termino) return true;
            const texto = normalizarTexto(
                `${p.sku || ''} ${p.name || ''} ${p.brand || ''} ${p?.categories?.name || ''}`
            );
            return texto.includes(termino);
        });

        productsCountEl.textContent = `Mostrando ${filtrados.length} de ${productos.length} productos`;

        if (filtrados.length === 0) {
            productsTableWrap.hidden = true;
            productsBody.replaceChildren();
            return;
        }

        productsTableWrap.hidden = false;
        const fragmento = document.createDocumentFragment();

        filtrados.forEach((p) => {
            const tr = document.createElement('tr');
            const stock = Number(p.stock) || 0;

            const tdSku = document.createElement('td');
            tdSku.textContent = p.sku || '—';

            const tdName = document.createElement('td');
            tdName.textContent = p.name || 'Sin nombre';

            const tdBrand = document.createElement('td');
            tdBrand.textContent = p.brand || '—';

            const tdCat = document.createElement('td');
            tdCat.textContent = p?.categories?.name || 'Sin categoría';

            const tdPrice = document.createElement('td');
            tdPrice.textContent = formateadorPrecio.format(Number(p.price) || 0);

            const tdStock = document.createElement('td');
            const badge = document.createElement('span');
            badge.className = `order-status-badge ${stock > 0 ? 'ticket-status-abierto' : 'order-status-cancelado'}`;
            badge.textContent = stock > 0 ? `${stock} uds.` : 'Agotado';
            tdStock.appendChild(badge);

            const tdLink = document.createElement('td');
            const link = document.createElement('a');
            link.className = 'panel-action-btn';
            link.href = Auth.resolverRutaVista(`product.html?id=${encodeURIComponent(p.id)}`);
            link.textContent = 'Ver';
            tdLink.appendChild(link);

            tr.append(tdSku, tdName, tdBrand, tdCat, tdPrice, tdStock, tdLink);
            fragmento.appendChild(tr);
        });

        productsBody.replaceChildren(fragmento);
    };

    const cargarProductos = async () => {
        productsLoadingEl.hidden = false;
        productsTableWrap.hidden = true;
        limpiarBanner(productsFeedbackEl);

        try {
            const res = await API.get('/products', { conAuth: false });
            productos = Array.isArray(res?.data) ? res.data : [];
            sincronizarSelectorCategorias();
            renderizarProductos();
            renderizarEstadisticas();
        } catch (error) {
            productos = [];
            productsCountEl.textContent = 'Error al cargar productos';
            mostrarBanner(productsFeedbackEl, error.message || 'No se pudo obtener el catálogo.', 'error');
        } finally {
            productsLoadingEl.hidden = true;
        }
    };

    // ================= BLOG (APROBACIÓN) =================
    const leerColaPendientesBlog = () => {
        try {
            const raw = localStorage.getItem('storemx_blog_pending_queue');
            const parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    };

    const guardarColaPendientesBlog = (lista) => {
        try {
            localStorage.setItem('storemx_blog_pending_queue', JSON.stringify(lista.slice(0, 25)));
        } catch {
            // Ignorar si localStorage no está disponible
        }
    };

    const renderizarPendientesBlog = () => {
        if (!pendingBlogListEl) return;

        const pendientes = leerColaPendientesBlog().filter((pend) => {
            return !postsBlog.some(
                (aprobado) => String(aprobado.id) === String(pend.id) || (pend.slug && String(aprobado.slug) === String(pend.slug))
            );
        });
        guardarColaPendientesBlog(pendientes);

        if (pendientes.length === 0) {
            const empty = document.createElement('p');
            empty.className = 'review-empty';
            empty.textContent = 'No hay publicaciones pendientes registradas en este navegador. Puedes pegar cualquier ID arriba para aprobarlo.';
            pendingBlogListEl.replaceChildren(empty);
            return;
        }

        const fragmento = document.createDocumentFragment();
        pendientes.forEach((post) => {
            const card = document.createElement('article');
            card.className = 'ticket-card';

            const header = document.createElement('div');
            header.className = 'ticket-card-header';

            const wrap = document.createElement('div');
            const meta = document.createElement('span');
            meta.className = 'ticket-card-folio';
            meta.textContent = `ID: ${post.id} · Autor: ${post.author || post?.users?.first_name || 'Vendedor'}`;

            const title = document.createElement('h4');
            title.className = 'ticket-card-subject';
            title.textContent = post.title || 'Artículo pendiente';

            wrap.append(meta, title);

            const badge = document.createElement('span');
            badge.className = 'order-status-badge ticket-status-revision';
            badge.textContent = 'Pendiente';

            header.append(wrap, badge);

            const footer = document.createElement('div');
            footer.className = 'ticket-card-footer';

            const useBtn = document.createElement('button');
            useBtn.type = 'button';
            useBtn.className = 'panel-action-btn';
            useBtn.textContent = 'Usar ID';
            useBtn.addEventListener('click', () => {
                postIdInput.value = String(post.id);
                postIdInput.focus();
            });

            const approveBtn = document.createElement('button');
            approveBtn.type = 'button';
            approveBtn.className = 'btn-nav btn-nav-primary';
            approveBtn.textContent = 'Aprobar';
            approveBtn.addEventListener('click', () => {
                postIdPendienteAprobar = String(post.id);
                approveModalText.textContent = `Se autorizará la publicación "${post.title}" (ID: ${post.id}) para que sea visible en el blog.`;
                abrirModal(approveModalBackdrop, approveModal, approveBtn);
            });

            footer.append(useBtn, approveBtn);
            card.append(header, footer);
            fragmento.appendChild(card);
        });

        pendingBlogListEl.replaceChildren(fragmento);
    };

    const renderizarBlog = () => {
        renderizarPendientesBlog();
        if (postsBlog.length === 0) {
            const empty = document.createElement('p');
            empty.className = 'review-empty';
            empty.textContent = 'No hay publicaciones aprobadas todavía.';
            blogListEl.replaceChildren(empty);
            return;
        }

        const fragmento = document.createDocumentFragment();
        postsBlog.forEach((post) => {
            const card = document.createElement('article');
            card.className = 'ticket-card';

            const header = document.createElement('div');
            header.className = 'ticket-card-header';

            const wrap = document.createElement('div');
            const meta = document.createElement('span');
            meta.className = 'ticket-card-folio';
            meta.textContent = `ID #${post.id} · Autor: ${post?.users?.first_name || 'Equipo Bike Store MX'}`;

            const title = document.createElement('h3');
            title.className = 'ticket-card-subject';
            title.textContent = post.title || 'Artículo';

            wrap.append(meta, title);

            const badge = document.createElement('span');
            badge.className = 'order-status-badge ticket-status-abierto';
            badge.textContent = 'Aprobado';

            header.append(wrap, badge);

            const footer = document.createElement('div');
            footer.className = 'ticket-card-footer';

            const fecha = document.createElement('time');
            fecha.className = 'ticket-card-date';
            fecha.textContent = formatearFecha(post.created_at);

            const link = document.createElement('a');
            link.className = 'panel-action-btn';
            link.href = Auth.resolverRutaVista(`blog.html?post=${encodeURIComponent(post.slug || post.id)}`);
            link.textContent = 'Ver en blog';

            footer.append(fecha, link);
            card.append(header, footer);
            fragmento.appendChild(card);
        });

        blogListEl.replaceChildren(fragmento);
    };

    const cargarBlog = async () => {
        try {
            const res = await API.get('/blog', { conAuth: false });
            postsBlog = Array.isArray(res?.data) ? res.data : [];
        } catch {
            postsBlog = [];
        }
        renderizarBlog();
        renderizarEstadisticas();
    };

    // ================= TICKETS Y CHAT =================
    const renderizarMensajesChat = () => {
        if (mensajesActivos.length === 0) {
            const empty = document.createElement('p');
            empty.className = 'review-empty';
            empty.textContent = 'Sin mensajes registrados en este ticket.';
            chatMessagesEl.replaceChildren(empty);
            return;
        }

        const fragmento = document.createDocumentFragment();
        mensajesActivos.forEach((msg) => {
            const roleId = Number(msg?.users?.role_id);
            const esStaff = roleId === 3 || roleId === 4;

            const bubble = document.createElement('div');
            bubble.className = `chat-bubble ${esStaff ? 'chat-bubble-client' : 'chat-bubble-support'}`;

            const meta = document.createElement('div');
            meta.className = 'chat-bubble-meta';

            const remitente = document.createElement('span');
            remitente.textContent = esStaff
                ? `${msg?.users?.first_name || 'Staff'} (Admin/Soporte)`
                : `Cliente: ${msg?.users?.first_name || 'Usuario'}`;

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

    const abrirChatTicket = async (ticket, botonOrigen) => {
        ticketActivo = ticket;
        const clave = normalizarTexto(ticket.status || 'abierto');
        const info = ESTADOS_TICKET[clave] || { etiqueta: clave, clase: 'ticket-status-abierto' };
        const cerrado = clave === 'cerrado';

        ticketModalStatus.className = `order-status-badge ${info.clase}`;
        ticketModalStatus.textContent = info.etiqueta;
        ticketModalTitle.textContent = ticket.subject || `Ticket #${ticket.id}`;

        const folio = document.createElement('span');
        folio.textContent = `Folio #${ticket.id}`;
        const cliente = document.createElement('span');
        cliente.textContent = `Cliente: ${ticket?.users?.first_name || 'Usuario'} (${ticket?.users?.email || 'Sin correo'})`;
        ticketModalMeta.replaceChildren(folio, cliente);

        limpiarBanner(replyFeedback);
        replyForm.reset();
        ticketClosedNotice.hidden = !cerrado;
        replyForm.hidden = cerrado;

        abrirModal(ticketModalBackdrop, ticketModal, botonOrigen);
        chatLoadingEl.hidden = false;
        chatMessagesEl.replaceChildren();

        try {
            const res = await API.get(`/tickets/${encodeURIComponent(ticket.id)}/messages`);
            mensajesActivos = Array.isArray(res?.data) ? res.data : [];
            renderizarMensajesChat();
        } catch (error) {
            const err = document.createElement('p');
            err.className = 'review-empty';
            err.textContent = error.message || 'No se pudo cargar el chat.';
            chatMessagesEl.replaceChildren(err);
        } finally {
            chatLoadingEl.hidden = true;
        }
    };

    const renderizarTickets = () => {
        if (tickets.length === 0) {
            const empty = document.createElement('p');
            empty.className = 'review-empty';
            empty.textContent = 'No hay tickets registrados.';
            ticketsListEl.replaceChildren(empty);
            return;
        }

        const fragmento = document.createDocumentFragment();
        tickets.forEach((ticket) => {
            const card = document.createElement('article');
            card.className = 'ticket-card';
            const clave = normalizarTexto(ticket.status || 'abierto');
            const info = ESTADOS_TICKET[clave] || { etiqueta: clave, clase: 'ticket-status-abierto' };

            const header = document.createElement('div');
            header.className = 'ticket-card-header';

            const wrap = document.createElement('div');
            const folio = document.createElement('span');
            folio.className = 'ticket-card-folio';
            folio.textContent = `Ticket #${ticket.id} · ${ticket?.users?.first_name || 'Cliente'}`;

            const subject = document.createElement('h3');
            subject.className = 'ticket-card-subject';
            subject.textContent = ticket.subject || 'Consulta';

            wrap.append(folio, subject);

            const badge = document.createElement('span');
            badge.className = `order-status-badge ${info.clase}`;
            badge.textContent = info.etiqueta;

            header.append(wrap, badge);

            const footer = document.createElement('div');
            footer.className = 'ticket-card-footer';

            const fecha = document.createElement('time');
            fecha.className = 'ticket-card-date';
            fecha.textContent = formatearFecha(ticket.created_at);

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'panel-action-btn';
            btn.textContent = 'Ver / Responder';
            btn.addEventListener('click', () => abrirChatTicket(ticket, btn));

            footer.append(fecha, btn);
            card.append(header, footer);
            fragmento.appendChild(card);
        });

        ticketsListEl.replaceChildren(fragmento);
    };

    const cargarTickets = async () => {
        limpiarBanner(ticketsFeedbackEl);
        try {
            const res = await API.get('/tickets');
            tickets = Array.isArray(res?.data) ? res.data : [];
            renderizarTickets();
            renderizarEstadisticas();
        } catch (error) {
            tickets = [];
            mostrarBanner(ticketsFeedbackEl, error.message || 'No se pudieron obtener los tickets.', 'error');
        }
    };

    // ================= EVENTOS =================
    tabButtons.forEach((btn) => {
        btn.addEventListener('click', () => cambiarPestana(btn.dataset.panel));
    });

    userSearchInput.addEventListener('input', renderizarUsuarios);
    userRoleFilter.addEventListener('change', renderizarUsuarios);
    refreshUsersBtn.addEventListener('click', cargarUsuarios);

    roleForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (!usuarioObjetivoRol) return;

        const newRoleId = Number(roleSelect.value);
        confirmRoleBtn.disabled = true;
        confirmRoleBtn.textContent = 'Guardando...';

        try {
            const res = await API.patch(`/admin/users/${encodeURIComponent(usuarioObjetivoRol.id)}/role`, {
                roleId: newRoleId
            });
            cerrarModal(roleModalBackdrop);
            notificar(res?.message || 'Rol actualizado correctamente.', 'success');
            await cargarUsuarios();
        } catch (error) {
            mostrarBanner(usersFeedbackEl, error.message || 'No se pudo actualizar el rol.', 'error');
            notificar(error.message || 'Error al actualizar rol.', 'error');
        } finally {
            confirmRoleBtn.disabled = false;
            confirmRoleBtn.textContent = 'Guardar rol';
        }
    });

    cancelRoleBtn.addEventListener('click', () => cerrarModal(roleModalBackdrop));

    productSearchInput.addEventListener('input', renderizarProductos);
    openProductModalBtn.addEventListener('click', () => {
        productForm.reset();
        limpiarBanner(productFormFeedback);
        [
            [prodSkuInput, prodSkuError],
            [prodBrandInput, prodBrandError],
            [prodNameInput, prodNameError],
            [prodPriceInput, prodPriceError],
            [prodStockInput, prodStockError]
        ].forEach(([i, e]) => marcarErrorCampo(i, e, ''));
        abrirModal(productModalBackdrop, productModal, openProductModalBtn);
    });

    productModalCloseBtn.addEventListener('click', () => cerrarModal(productModalBackdrop));
    cancelProductBtn.addEventListener('click', () => cerrarModal(productModalBackdrop));

    productForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        limpiarBanner(productFormFeedback);

        const sku = prodSkuInput.value.trim();
        const brand = prodBrandInput.value.trim();
        const name = prodNameInput.value.trim();
        const price = Number(prodPriceInput.value);
        const stock = Number(prodStockInput.value);

        const okSku = marcarErrorCampo(prodSkuInput, prodSkuError, sku ? '' : 'El SKU es obligatorio.');
        const okBrand = marcarErrorCampo(prodBrandInput, prodBrandError, brand ? '' : 'La marca es obligatoria.');
        const okName = marcarErrorCampo(prodNameInput, prodNameError, name ? '' : 'El nombre es obligatorio.');
        const okPrice = marcarErrorCampo(
            prodPriceInput,
            prodPriceError,
            !Number.isNaN(price) && price >= 0 ? '' : 'Ingresa un precio válido (>= 0).'
        );
        const okStock = marcarErrorCampo(
            prodStockInput,
            prodStockError,
            Number.isInteger(stock) && stock >= 0 ? '' : 'Ingresa un stock entero válido (>= 0).'
        );

        if (!okSku || !okBrand || !okName || !okPrice || !okStock) {
            mostrarBanner(productFormFeedback, 'Revisa los campos obligatorios del producto.', 'error');
            return;
        }

        const payload = {
            sku,
            brand,
            name,
            price,
            stock
        };
        if (prodCategorySelect.value) {
            payload.category_id = Number(prodCategorySelect.value) || prodCategorySelect.value;
        }
        if (prodImageInput.value.trim()) {
            payload.image_url = prodImageInput.value.trim();
        }
        if (prodDescriptionInput.value.trim()) {
            payload.description = prodDescriptionInput.value.trim();
        }

        saveProductBtn.disabled = true;
        saveProductBtn.textContent = 'Guardando...';

        try {
            const res = await API.post('/products', payload);
            cerrarModal(productModalBackdrop);
            notificar(res?.message || 'Producto añadido al catálogo.', 'success');
            await cargarProductos();
        } catch (error) {
            mostrarBanner(productFormFeedback, error.message || 'No se pudo guardar el producto.', 'error');
        } finally {
            saveProductBtn.disabled = false;
            saveProductBtn.textContent = 'Guardar producto';
        }
    });

    // Aprobación de publicaciones
    postIdInput.addEventListener('input', () => {
        marcarErrorCampo(postIdInput, postIdError, '');
        limpiarBanner(blogFeedbackEl);
    });

    approvePostForm.addEventListener('submit', (event) => {
        event.preventDefault();
        limpiarBanner(blogFeedbackEl);

        const id = postIdInput.value.trim();
        if (!marcarErrorCampo(postIdInput, postIdError, id ? '' : 'Ingresa el ID de la publicación.')) {
            return;
        }

        postIdPendienteAprobar = id;
        approveModalText.textContent = `Se autorizará la publicación #${id} para que sea visible al público en el blog.`;
        abrirModal(approveModalBackdrop, approveModal);
    });

    cancelApproveBtn.addEventListener('click', () => cerrarModal(approveModalBackdrop));

    confirmApproveBtn.addEventListener('click', async () => {
        if (!postIdPendienteAprobar) return;
        confirmApproveBtn.disabled = true;
        confirmApproveBtn.textContent = 'Aprobando...';

        try {
            const res = await API.patch(`/blog/${encodeURIComponent(postIdPendienteAprobar)}/approve`);
            const restantes = leerColaPendientesBlog().filter(
                (p) => String(p.id) !== String(postIdPendienteAprobar)
            );
            guardarColaPendientesBlog(restantes);
            cerrarModal(approveModalBackdrop);
            approvePostForm.reset();
            mostrarBanner(blogFeedbackEl, res?.message || 'Publicación aprobada y visible.', 'success');
            notificar('Publicación aprobada correctamente.', 'success');
            await cargarBlog();
        } catch (error) {
            cerrarModal(approveModalBackdrop);
            mostrarBanner(blogFeedbackEl, error.message || 'No se pudo aprobar la publicación.', 'error');
            notificar(error.message || 'Error al aprobar publicación.', 'error');
        } finally {
            confirmApproveBtn.disabled = false;
            confirmApproveBtn.textContent = 'Sí, aprobar';
        }
    });

    // Supervisión de tickets y pedidos
    refreshTicketsBtn.addEventListener('click', cargarTickets);
    ticketModalCloseBtn.addEventListener('click', () => cerrarModal(ticketModalBackdrop));

    replyForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (!ticketActivo) return;
        limpiarBanner(replyFeedback);

        const content = replyInput.value.trim();
        if (content.length < 2) {
            mostrarBanner(replyFeedback, 'Escribe una respuesta de al menos 2 caracteres.', 'error');
            replyInput.focus();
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
                users: { first_name: usuarioActual?.first_name || 'Admin', role_id: 4 }
            });
            renderizarMensajesChat();
            replyForm.reset();
            notificar('Respuesta enviada al cliente.', 'success');
        } catch (error) {
            mostrarBanner(replyFeedback, error.message || 'No se pudo enviar la respuesta.', 'error');
        } finally {
            sendReplyBtn.disabled = false;
            sendReplyBtn.textContent = 'Enviar respuesta';
        }
    });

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

        const okId = marcarErrorCampo(orderIdInput, orderIdError, orderId ? '' : 'Ingresa el ID del pedido.');
        const okStatus = marcarErrorCampo(orderStatusSelect, orderStatusError, status ? '' : 'Selecciona un estado.');
        if (!okId || !okStatus) return;

        updateOrderBtn.disabled = true;
        updateOrderBtn.textContent = 'Actualizando...';

        try {
            const payload = trackingCode ? { status, trackingCode } : { status };
            const res = await API.patch(`/orders/${encodeURIComponent(orderId)}/status`, payload);
            orderForm.reset();
            mostrarBanner(orderFeedbackEl, res?.message || `Pedido #${orderId} actualizado.`, 'success');
            notificar(`Pedido #${orderId} actualizado.`, 'success');
        } catch (error) {
            mostrarBanner(orderFeedbackEl, error.message || 'No se pudo actualizar el pedido.', 'error');
            notificar(error.message || 'Error al actualizar pedido.', 'error');
        } finally {
            updateOrderBtn.disabled = false;
            updateOrderBtn.textContent = 'Actualizar estado de pedido';
        }
    });

    // Cierre unificado de modales con clic en fondo o tecla Escape
    const modales = [roleModalBackdrop, productModalBackdrop, approveModalBackdrop, ticketModalBackdrop];
    modales.forEach((backdrop) => {
        backdrop.addEventListener('click', (event) => {
            if (event.target === backdrop) cerrarModal(backdrop);
        });
    });

    document.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape') return;
        modales.forEach((backdrop) => {
            if (!backdrop.hidden) cerrarModal(backdrop);
        });
    });

    window.addEventListener('storemx:session-changed', () => {
        if (!Auth.estaAutenticado()) {
            window.location.replace(Auth.resolverRutaVista('login.html?redirect=admin.html'));
        } else if (Auth.obtenerRolUsuario().id !== 4) {
            window.location.replace(Auth.resolverRutaVista('index.html'));
        }
    });

    cargarUsuarios();
    cargarProductos();
    cargarBlog();
    cargarTickets();
});
