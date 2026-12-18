// Bike Store MX-frontend/js/admin.js
// Lógica del Panel Administrativo (role_id === 4): estadísticas, usuarios/roles, productos, blog, tickets y pedidos.

document.addEventListener('DOMContentLoaded', () => {
    'use strict';

    const Auth = window.StoreMX?.Auth;
    const API = window.StoreMX?.API;
    const UI = window.StoreMX?.UI;
    const Editor = window.StoreMX?.Editor;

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

    let usuarioActual = Auth.obtenerUsuario();

    // Estadísticas
    const statUsersTotal = document.getElementById('stat-users-total');
    const statSellersTotal = document.getElementById('stat-sellers-total');
    const statProductsTotal = document.getElementById('stat-products-total');
    const statTicketsOpen = document.getElementById('stat-tickets-open');
    const statBlogTotal = document.getElementById('stat-blog-total');

    const roleBreakdownBody = document.getElementById('admin-role-breakdown-body');
    const categorySummaryBody = document.getElementById('admin-category-summary-body');
    const lowStockListEl = document.getElementById('admin-low-stock-list');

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
    const openUserModalBtn = document.getElementById('btn-open-user-modal');
    const usersCountEl = document.getElementById('admin-users-count');
    const usersFeedbackEl = document.getElementById('admin-users-feedback');
    const usersLoadingEl = document.getElementById('admin-users-loading');
    const usersTableWrap = document.getElementById('admin-users-table-wrap');
    const usersBody = document.getElementById('admin-users-body');
    const usersEmptyEl = document.getElementById('admin-users-empty');
    const clearUsersFilterBtn = document.getElementById('btn-clear-users-filter');
    const usersPaginationEl = document.getElementById('admin-users-pagination');

    // Modal crear / editar usuario
    const userModalBackdrop = document.getElementById('admin-user-modal-backdrop');
    const userModal = document.getElementById('admin-user-modal');
    const userModalTitle = document.getElementById('admin-user-modal-title');
    const userModalCloseBtn = document.getElementById('admin-user-modal-close');
    const userForm = document.getElementById('admin-user-form');
    const userFormFeedback = document.getElementById('admin-user-form-feedback');
    const userFirstNameInput = document.getElementById('user-first-name');
    const userFirstNameError = document.getElementById('user-first-name-error');
    const userLastNameInput = document.getElementById('user-last-name');
    const userLastNameError = document.getElementById('user-last-name-error');
    const userEmailInput = document.getElementById('user-email');
    const userEmailError = document.getElementById('user-email-error');
    const userRoleSelect = document.getElementById('user-role');
    const userRoleHint = document.getElementById('user-role-hint');
    const userPasswordInput = document.getElementById('user-password');
    const userPasswordHint = document.getElementById('user-password-hint');
    const userPasswordError = document.getElementById('user-password-error');
    const cancelUserBtn = document.getElementById('btn-cancel-user');
    const saveUserBtn = document.getElementById('btn-save-user');

    // Modal de rol
    const roleModalBackdrop = document.getElementById('admin-role-modal-backdrop');
    const roleModal = document.getElementById('admin-role-modal');
    const roleModalUserText = document.getElementById('admin-role-modal-user');
    const roleForm = document.getElementById('admin-role-form');
    const roleSelect = document.getElementById('admin-role-select');
    const cancelRoleBtn = document.getElementById('btn-cancel-role');
    const confirmRoleBtn = document.getElementById('btn-confirm-role');

    // Productos y Categorías
    const productSearchInput = document.getElementById('admin-product-search');
    const refreshProductsBtn = document.getElementById('btn-refresh-products');
    const openProductModalBtn = document.getElementById('btn-open-product-modal');
    const productsCountEl = document.getElementById('admin-products-count');
    const productsFeedbackEl = document.getElementById('admin-products-feedback');
    const productsLoadingEl = document.getElementById('admin-products-loading');
    const productsTableWrap = document.getElementById('admin-products-table-wrap');
    const productsBody = document.getElementById('admin-products-body');
    const productsEmptyEl = document.getElementById('admin-products-empty');
    const clearProductsFilterBtn = document.getElementById('btn-clear-products-filter');
    const productsPaginationEl = document.getElementById('admin-products-pagination');
    const catFormEl = document.getElementById('admin-categories-form');
    const catNameInput = document.getElementById('cat-new-name');
    const catAddBtn = document.getElementById('btn-add-category');
    const catFeedbackEl = document.getElementById('admin-categories-feedback');
    const catListEl = document.getElementById('admin-categories-list');

    // Modal nuevo / editar producto
    const productModalBackdrop = document.getElementById('admin-product-modal-backdrop');
    const productModal = document.getElementById('admin-product-modal');
    const productModalTitle = document.getElementById('admin-product-modal-title');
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
    const prodImageFileInput = document.getElementById('prod-image-file');
    const prodImagePreviewWrap = document.getElementById('prod-image-preview-wrap');
    const prodImagePreviewImg = document.getElementById('prod-image-preview');
    const clearProdImageBtn = document.getElementById('btn-clear-prod-image');
    const prodDescriptionInput = document.getElementById('prod-description');
    const saveProductBtn = document.getElementById('btn-save-product');

    // Blog
    const blogSearchInput = document.getElementById('admin-blog-search');
    const blogStatusFilter = document.getElementById('admin-blog-status-filter');
    const clearBlogFilterBtn = document.getElementById('btn-clear-blog-filter');
    const refreshBlogBtn = document.getElementById('btn-refresh-blog');
    const openBlogEditorBtn = document.getElementById('btn-open-blog-editor');
    const blogCountEl = document.getElementById('admin-blog-count');
    const blogFeedbackEl = document.getElementById('admin-blog-feedback');
    const blogLoadingEl = document.getElementById('admin-blog-loading');
    const pendingBlogSection = document.getElementById('admin-pending-blog-section');
    const approvedBlogSection = document.getElementById('admin-approved-blog-section');
    const pendingBlogListEl = document.getElementById('admin-pending-blog-list');
    const pendingBlogPaginationEl = document.getElementById('admin-pending-blog-pagination');
    const blogListEl = document.getElementById('admin-blog-list');
    const approvedBlogPaginationEl = document.getElementById('admin-approved-blog-pagination');

    // Modal crear / editar publicación de blog
    const blogEditorModalBackdrop = document.getElementById('admin-blog-editor-modal-backdrop');
    const blogEditorModal = document.getElementById('admin-blog-editor-modal');
    const blogEditorTitleEl = document.getElementById('admin-blog-editor-title');
    const blogEditorCloseBtn = document.getElementById('admin-blog-editor-close');
    const blogEditorForm = document.getElementById('admin-blog-editor-form');
    const blogEditorFeedback = document.getElementById('admin-blog-editor-feedback');
    const adminBlogTitleInput = document.getElementById('admin-blog-title');
    const adminBlogTitleError = document.getElementById('admin-blog-title-error');
    const adminBlogApprovedSelect = document.getElementById('admin-blog-approved');
    const adminBlogDocInput = document.getElementById('admin-blog-doc-input');
    const adminBlogImportDocBtn = document.getElementById('btn-admin-blog-import-doc');
    const adminBlogEditorHost = document.getElementById('admin-blog-editor-host');
    const adminBlogContentError = document.getElementById('admin-blog-content-error');
    const cancelBlogEditorBtn = document.getElementById('btn-cancel-blog-editor');
    const saveBlogPostBtn = document.getElementById('btn-save-blog-post');

    // Modal confirmar eliminación (Usuarios / Productos)
    const deleteModalBackdrop = document.getElementById('admin-delete-modal-backdrop');
    const deleteModal = document.getElementById('admin-delete-modal');
    const deleteModalTitle = document.getElementById('admin-delete-modal-title');
    const deleteModalText = document.getElementById('admin-delete-modal-text');
    const cancelDeleteBtn = document.getElementById('btn-cancel-delete');
    const confirmDeleteBtn = document.getElementById('btn-confirm-delete');

    // Modal confirmar acción sobre publicación
    const approveModalBackdrop = document.getElementById('admin-approve-modal-backdrop');
    const approveModal = document.getElementById('admin-approve-modal');
    const approveModalTitle = document.getElementById('admin-approve-modal-title');
    const approveModalText = document.getElementById('admin-approve-modal-text');
    const cancelApproveBtn = document.getElementById('btn-cancel-approve');
    const confirmApproveBtn = document.getElementById('btn-confirm-approve');

    // Modal vista previa blog
    const blogPreviewModalBackdrop = document.getElementById('admin-blog-preview-modal-backdrop');
    const blogPreviewModal = document.getElementById('admin-blog-preview-modal');
    const blogPreviewCloseBtn = document.getElementById('admin-blog-preview-close');
    const blogPreviewBadge = document.getElementById('admin-blog-preview-badge');
    const blogPreviewTitle = document.getElementById('admin-blog-preview-title');
    const blogPreviewMeta = document.getElementById('admin-blog-preview-meta');
    const blogPreviewContent = document.getElementById('admin-blog-preview-content');
    const blogPreviewEditBtn = document.getElementById('btn-blog-preview-edit');
    const blogPreviewToggleBtn = document.getElementById('btn-blog-preview-toggle');

    // Modal confirmar cambio crítico de pedido
    const orderConfirmModalBackdrop = document.getElementById('admin-order-confirm-modal-backdrop');
    const orderConfirmModal = document.getElementById('admin-order-confirm-modal');
    const orderConfirmText = document.getElementById('admin-order-confirm-text');
    const cancelOrderConfirmBtn = document.getElementById('btn-cancel-order-confirm');
    const confirmOrderStatusBtn = document.getElementById('btn-confirm-order-status');

    // Tickets y Pedidos
    const refreshTicketsBtn = document.getElementById('btn-admin-refresh-tickets');
    const ticketSearchInput = document.getElementById('admin-ticket-search');
    const ticketFilterBtns = Array.from(document.querySelectorAll('.admin-ticket-filter-btn'));
    const ticketsFeedbackEl = document.getElementById('admin-tickets-feedback');
    const ticketsListEl = document.getElementById('admin-tickets-list');
    const ticketsPaginationEl = document.getElementById('admin-tickets-pagination');
    const refreshOrdersBtn = document.getElementById('btn-admin-refresh-orders');
    const orderSearchInput = document.getElementById('admin-order-search');
    const orderQuickSelect = document.getElementById('admin-order-quick-select');
    const orderSelectedSummaryEl = document.getElementById('admin-order-selected-summary');
    const orderForm = document.getElementById('admin-order-form');
    const orderFeedbackEl = document.getElementById('admin-order-feedback');
    const orderIdInput = document.getElementById('admin-order-id');
    const orderIdError = document.getElementById('admin-order-id-error');
    const orderStatusSelect = document.getElementById('admin-order-status');
    const orderStatusError = document.getElementById('admin-order-status-error');
    const orderTrackingInput = document.getElementById('admin-order-tracking');
    const generateTrackingBtn = document.getElementById('btn-generate-tracking');
    const updateOrderBtn = document.getElementById('btn-admin-update-order');

    // Modal chat ticket
    const ticketModalBackdrop = document.getElementById('admin-ticket-modal-backdrop');
    const ticketModal = document.getElementById('admin-ticket-modal');
    const chatRefreshBtn = document.getElementById('btn-admin-chat-refresh');
    const ticketModalCloseBtn = document.getElementById('admin-ticket-modal-close');
    const ticketModalStatus = document.getElementById('admin-ticket-modal-status');
    const ticketModalTitle = document.getElementById('admin-ticket-modal-title');
    const ticketModalMeta = document.getElementById('admin-ticket-modal-meta');
    const ticketStatusSelectEl = document.getElementById('admin-ticket-status-select');
    const updateTicketStatusBtn = document.getElementById('btn-admin-update-ticket-status');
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

    const ESTADOS_PEDIDO = {
        pendiente: { etiqueta: 'Pendiente', clase: 'order-status-pendiente' },
        confirmado: { etiqueta: 'Confirmado', clase: 'order-status-confirmado' },
        preparacion: { etiqueta: 'En preparación', clase: 'order-status-preparacion' },
        enviado: { etiqueta: 'Enviado', clase: 'order-status-enviado' },
        entregado: { etiqueta: 'Entregado', clase: 'order-status-entregado' },
        cancelado: { etiqueta: 'Cancelado', clase: 'order-status-cancelado' }
    };

    const POR_PAGINA_USUARIOS = 10;
    const POR_PAGINA_PRODUCTOS = 10;
    const POR_PAGINA_BLOG = 5;
    const POR_PAGINA_TICKETS = 6;

    let usuarios = [];
    let paginaUsuarios = 1;
    let productos = [];
    let categorias = [];
    let paginaProductos = 1;
    let postsBlog = [];
    let paginaBlogPendientes = 1;
    let paginaBlogAprobadas = 1;
    let postPreviewActivo = null;
    let tickets = [];
    let filtroTicketAdmin = 'todos';
    let paginaTickets = 1;
    let pedidosAdmin = [];
    let usuarioObjetivoRol = null;
    let usuarioEnEdicion = null;
    let productoEnEdicion = null;
    let postEnEdicionAdmin = null;
    let accionBlogPendiente = null;
    let accionEliminarPendiente = null;
    let ticketActivo = null;
    let mensajesActivos = [];
    let chatPollingTimer = null;
    let ultimoElementoEnfocado = null;

    const CLAVE_RECUPERACION_ADMIN = 'admin_blog';

    const adminBlogEditor = Editor
        ? Editor.crearEditor({
            hostEl: adminBlogEditorHost,
            fileInputEl: adminBlogDocInput,
            importBtnEl: adminBlogImportDocBtn,
            submitBtnEl: saveBlogPostBtn,
            onImportar: (res) => {
                if (res.ok) {
                    if (adminBlogContentError) adminBlogContentError.textContent = '';
                    const partes = [`Documento "${res.nombre}" importado al editor.`];
                    if (res.imagenesOptimizadas > 0) {
                        partes.push(`${res.imagenesOptimizadas} imagen(es) optimizada(s).`);
                    }
                    if (res.imagenesOmitidas > 0) {
                        partes.push(`${res.imagenesOmitidas} imagen(es) omitida(s) por superar el límite.`);
                    }
                    if (blogEditorFeedback) {
                        mostrarBanner(blogEditorFeedback, partes.join(' '), 'info');
                    }
                    notificar('Documento importado correctamente.', 'success');
                } else if (blogEditorFeedback) {
                    mostrarBanner(blogEditorFeedback, res.error, 'error');
                    notificar(res.error, 'error');
                }
            },
            onCambio: () => {
                if (adminBlogContentError) adminBlogContentError.textContent = '';
                if (blogEditorFeedback) limpiarBanner(blogEditorFeedback);
            },
            onLimiteCambio: (stats) => {
                if (stats.excedeLimite) {
                    if (adminBlogContentError) adminBlogContentError.textContent = stats.motivoExceso;
                    if (blogEditorFeedback) mostrarBanner(blogEditorFeedback, stats.motivoExceso, 'error');
                }
            }
        })
        : null;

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

    const detenerPollingChat = () => {
        if (chatPollingTimer) {
            window.clearInterval(chatPollingTimer);
            chatPollingTimer = null;
        }
    };

    const obtenerFirmaMensajes = (lista = []) => {
        if (!Array.isArray(lista) || lista.length === 0) return '0';
        const ultimo = lista[lista.length - 1];
        return `${lista.length}:${ultimo?.id || ''}:${ultimo?.created_at || ''}`;
    };

    const cerrarModal = (backdrop) => {
        if (backdrop.hidden) return;
        if (backdrop === ticketModalBackdrop) {
            detenerPollingChat();
            ticketActivo = null;
        }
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
        statBlogTotal.textContent = String(postsBlog.filter((p) => Boolean(p.is_approved)).length);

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

        if (lowStockListEl) {
            const bajoStock = productos
                .filter((p) => (Number(p.stock) || 0) <= 3)
                .sort((a, b) => (Number(a.stock) || 0) - (Number(b.stock) || 0));

            if (bajoStock.length === 0) {
                const okEl = document.createElement('p');
                okEl.className = 'review-empty';
                okEl.textContent = 'Todos los productos cuentan con inventario saludable (> 3 unidades).';
                lowStockListEl.replaceChildren(okEl);
            } else {
                const fragBajo = document.createDocumentFragment();
                bajoStock.slice(0, 8).forEach((p) => {
                    const item = document.createElement('div');
                    item.className = 'admin-low-stock-item';

                    const info = document.createElement('div');
                    const nombre = document.createElement('strong');
                    nombre.textContent = p.name || 'Producto';
                    const detalle = document.createElement('span');
                    detalle.className = 'admin-low-stock-meta';
                    detalle.textContent = `SKU: ${p.sku || '—'} · ${Number(p.stock) || 0} en stock`;
                    info.append(nombre, detalle);

                    const editBtn = document.createElement('button');
                    editBtn.type = 'button';
                    editBtn.className = 'panel-action-btn';
                    editBtn.textContent = 'Ajustar';
                    editBtn.addEventListener('click', () => {
                        cambiarPestana('products');
                        abrirModalProducto(p, editBtn);
                    });

                    item.append(info, editBtn);
                    fragBajo.appendChild(item);
                });
                lowStockListEl.replaceChildren(fragBajo);
            }
        }
    };

    // ================= USUARIOS Y ROLES =================
    const abrirModalEliminar = (titulo, mensaje, onConfirmar, botonOrigen) => {
        if (!deleteModalBackdrop || !deleteModal) return;
        deleteModalTitle.textContent = titulo;
        deleteModalText.textContent = mensaje;
        accionEliminarPendiente = onConfirmar;
        abrirModal(deleteModalBackdrop, deleteModal, botonOrigen);
    };

    const abrirModalUsuario = (usuario = null, botonOrigen = null) => {
        if (!userModalBackdrop || !userModal) return;
        usuarioEnEdicion = usuario;
        limpiarBanner(userFormFeedback);
        [
            [userFirstNameInput, userFirstNameError],
            [userLastNameInput, userLastNameError],
            [userEmailInput, userEmailError],
            [userPasswordInput, userPasswordError]
        ].forEach(([i, e]) => marcarErrorCampo(i, e, ''));

        if (usuario) {
            const esPropioAdmin = String(usuario.id) === String(usuarioActual?.id);
            const rolActualId = Number(usuario.role_id) ||
                ROLE_NAME_TO_ID[normalizarTexto(usuario?.roles?.name || 'cliente')] || 2;
            userModalTitle.textContent = esPropioAdmin ? 'Editar mis datos' : 'Editar usuario';
            saveUserBtn.textContent = 'Guardar cambios';
            userFirstNameInput.value = usuario.first_name || '';
            userLastNameInput.value = usuario.last_name || '';
            userEmailInput.value = usuario.email || '';
            userRoleSelect.value = String(rolActualId);
            userRoleSelect.disabled = esPropioAdmin;
            userRoleHint.textContent = esPropioAdmin
                ? 'Por seguridad, no puedes cambiar tu propio rol.'
                : '';
            userPasswordInput.value = '';
            userPasswordInput.required = false;
            userPasswordHint.textContent = 'Déjala vacía si no deseas cambiar la contraseña.';
        } else {
            userModalTitle.textContent = 'Registrar nuevo usuario';
            saveUserBtn.textContent = 'Crear usuario';
            userForm.reset();
            userRoleSelect.disabled = false;
            userRoleSelect.value = '2';
            userRoleHint.textContent = '';
            userPasswordInput.required = true;
            userPasswordHint.textContent = 'Obligatoria (mínimo 6 caracteres).';
        }

        abrirModal(userModalBackdrop, userModal, botonOrigen);
    };

    const abrirModalRol = (usuario, botonOrigen) => {
        usuarioObjetivoRol = usuario;
        const nombre = [usuario.first_name, usuario.last_name].filter(Boolean).join(' ').trim() || usuario.email;
        const rolActualClave = normalizarTexto(usuario?.roles?.name || 'cliente');
        roleModalUserText.textContent = `Usuario: ${nombre} (${usuario.email})`;
        roleSelect.value = String(usuario.role_id || ROLE_NAME_TO_ID[rolActualClave] || 2);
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
            if (usersEmptyEl) usersEmptyEl.hidden = false;
            if (usersPaginationEl) {
                usersPaginationEl.hidden = true;
                usersPaginationEl.replaceChildren();
            }
            return;
        }

        if (usersEmptyEl) usersEmptyEl.hidden = true;
        usersTableWrap.hidden = false;
        const paginado = UI && typeof UI.renderizarPaginacion === 'function'
            ? UI.renderizarPaginacion(usersPaginationEl, {
                paginaActual: paginaUsuarios,
                totalElementos: filtrados.length,
                porPagina: POR_PAGINA_USUARIOS,
                onCambiarPagina: (nuevaPagina) => {
                    paginaUsuarios = nuevaPagina;
                    renderizarUsuarios();
                }
            })
            : { inicio: 0, fin: filtrados.length, pagina: 1 };

        paginaUsuarios = paginado.pagina;
        const fragmento = document.createDocumentFragment();

        filtrados.slice(paginado.inicio, paginado.fin).forEach((u) => {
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
            const acciones = document.createElement('div');
            acciones.className = 'table-actions-group';

            if (esPropioAdmin) {
                const editSelfBtn = document.createElement('button');
                editSelfBtn.type = 'button';
                editSelfBtn.className = 'panel-action-btn';
                editSelfBtn.textContent = 'Editar datos';
                editSelfBtn.addEventListener('click', () => abrirModalUsuario(u, editSelfBtn));

                const span = document.createElement('span');
                span.className = 'cart-item-meta';
                span.textContent = 'Sesión protegida';

                acciones.append(editSelfBtn, span);
            } else {
                const editBtn = document.createElement('button');
                editBtn.type = 'button';
                editBtn.className = 'panel-action-btn';
                editBtn.textContent = 'Editar';
                editBtn.addEventListener('click', () => abrirModalUsuario(u, editBtn));

                const roleBtn = document.createElement('button');
                roleBtn.type = 'button';
                roleBtn.className = 'panel-action-btn';
                roleBtn.textContent = 'Rol';
                roleBtn.addEventListener('click', () => abrirModalRol(u, roleBtn));

                const delBtn = document.createElement('button');
                delBtn.type = 'button';
                delBtn.className = 'btn-nav btn-nav-logout';
                delBtn.textContent = 'Eliminar';
                delBtn.addEventListener('click', () => {
                    abrirModalEliminar(
                        '¿Eliminar usuario?',
                        `Se eliminará la cuenta de ${nombreCompleto} (${u.email}). Esta acción no se puede deshacer.`,
                        async () => {
                            await API.delete(`/admin/users/${encodeURIComponent(u.id)}`);
                            mostrarBanner(usersFeedbackEl, `Usuario ${u.email} eliminado correctamente.`, 'success');
                            notificar('Usuario eliminado correctamente.', 'success');
                            await cargarUsuarios();
                        },
                        delBtn
                    );
                });

                acciones.append(editBtn, roleBtn, delBtn);
            }

            tdAccion.appendChild(acciones);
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
        const valorActual = prodCategorySelect.value;
        const opcionBase = document.createElement('option');
        opcionBase.value = '';
        opcionBase.textContent = 'Sin categoría asignada';

        const vistas = new Set();
        const opciones = [opcionBase];

        categorias.forEach((cat) => {
            if (!cat?.id || vistas.has(String(cat.id))) return;
            vistas.add(String(cat.id));
            const opt = document.createElement('option');
            opt.value = String(cat.id);
            opt.textContent = cat.name || `Categoría #${cat.id}`;
            opciones.push(opt);
        });

        productos.forEach((p) => {
            if (!p.category_id || vistas.has(String(p.category_id))) return;
            vistas.add(String(p.category_id));
            const opt = document.createElement('option');
            opt.value = String(p.category_id);
            opt.textContent = p?.categories?.name || `Categoría #${p.category_id}`;
            opciones.push(opt);
        });

        prodCategorySelect.replaceChildren(...opciones);
        if (valorActual && vistas.has(String(valorActual))) {
            prodCategorySelect.value = String(valorActual);
        }
    };

    const renderizarCategoriasAdmin = () => {
        if (!catListEl) return;
        if (categorias.length === 0) {
            const empty = document.createElement('p');
            empty.className = 'review-empty';
            empty.textContent = 'No hay categorías registradas todavía.';
            catListEl.replaceChildren(empty);
            return;
        }

        const frag = document.createDocumentFragment();
        categorias.forEach((cat) => {
            const chip = document.createElement('div');
            chip.className = 'admin-category-chip';

            const label = document.createElement('span');
            label.textContent = `${cat.name} (#${cat.id})`;

            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'admin-category-delete-btn';
            delBtn.setAttribute('aria-label', `Eliminar categoría ${cat.name}`);
            delBtn.textContent = '×';
            delBtn.addEventListener('click', () => {
                abrirModalEliminar(
                    'Eliminar categoría',
                    `¿Confirmas eliminar la categoría "${cat.name}"? Solo es posible si no tiene productos asignados.`,
                    async () => {
                        await API.delete(`/products/categories/${encodeURIComponent(cat.id)}`);
                        notificar('Categoría eliminada correctamente.', 'success');
                        await cargarCategorias();
                    },
                    delBtn
                );
            });

            chip.append(label, delBtn);
            frag.appendChild(chip);
        });
        catListEl.replaceChildren(frag);
    };

    const cargarCategorias = async () => {
        try {
            const res = await API.get('/products/categories', { conAuth: false });
            categorias = Array.isArray(res?.data) ? res.data : [];
        } catch {
            categorias = [];
        }
        sincronizarSelectorCategorias();
        renderizarCategoriasAdmin();
    };

    const actualizarPreviewImagenProducto = (urlCruda) => {
        if (!prodImagePreviewWrap || !prodImagePreviewImg) return;
        const url = String(urlCruda || '').trim();
        if (!url) {
            prodImagePreviewImg.removeAttribute('src');
            prodImagePreviewWrap.hidden = true;
            return;
        }
        prodImagePreviewImg.src = url;
        prodImagePreviewWrap.hidden = false;
    };

    const optimizarImagenProducto = (archivo) => new Promise((resolve, reject) => {
        if (!archivo || !/^image\/(png|jpeg|webp)$/i.test(archivo.type)) {
            reject(new Error('Selecciona una imagen PNG, JPG o WEBP válida.'));
            return;
        }
        if (archivo.size > 5 * 1024 * 1024) {
            reject(new Error('La imagen supera el máximo permitido de 5 MB.'));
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
                resolve(canvas.toDataURL('image/jpeg', 0.8));
            };
            img.src = String(reader.result || '');
        };
        reader.readAsDataURL(archivo);
    });

    const abrirModalProducto = (producto = null, botonOrigen = null) => {
        productoEnEdicion = producto;
        limpiarBanner(productFormFeedback);
        if (prodImageFileInput) prodImageFileInput.value = '';
        [
            [prodSkuInput, prodSkuError],
            [prodBrandInput, prodBrandError],
            [prodNameInput, prodNameError],
            [prodPriceInput, prodPriceError],
            [prodStockInput, prodStockError]
        ].forEach(([i, e]) => marcarErrorCampo(i, e, ''));

        if (producto) {
            if (productModalTitle) productModalTitle.textContent = `Editar producto (${producto.sku || ''})`;
            saveProductBtn.textContent = 'Guardar cambios';
            prodSkuInput.value = producto.sku || '';
            prodBrandInput.value = producto.brand || '';
            prodNameInput.value = producto.name || '';
            prodPriceInput.value = producto.price !== undefined && producto.price !== null ? String(producto.price) : '0';
            prodStockInput.value = producto.stock !== undefined && producto.stock !== null ? String(producto.stock) : '0';
            prodImageInput.value = producto.image_url || '';
            prodDescriptionInput.value = producto.description || '';
            actualizarPreviewImagenProducto(producto.image_url || '');

            if (producto.category_id) {
                const valorCat = String(producto.category_id);
                const existe = Array.from(prodCategorySelect.options).some((opt) => opt.value === valorCat);
                if (!existe) {
                    const opt = document.createElement('option');
                    opt.value = valorCat;
                    opt.textContent = producto?.categories?.name || `Categoría #${valorCat}`;
                    prodCategorySelect.appendChild(opt);
                }
                prodCategorySelect.value = valorCat;
            } else {
                prodCategorySelect.value = '';
            }
        } else {
            if (productModalTitle) productModalTitle.textContent = 'Registrar nuevo producto';
            saveProductBtn.textContent = 'Guardar producto';
            productForm.reset();
            actualizarPreviewImagenProducto('');
        }

        abrirModal(productModalBackdrop, productModal, botonOrigen);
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
            if (productsEmptyEl) productsEmptyEl.hidden = false;
            if (productsPaginationEl) {
                productsPaginationEl.hidden = true;
                productsPaginationEl.replaceChildren();
            }
            return;
        }

        if (productsEmptyEl) productsEmptyEl.hidden = true;
        productsTableWrap.hidden = false;
        const paginado = UI && typeof UI.renderizarPaginacion === 'function'
            ? UI.renderizarPaginacion(productsPaginationEl, {
                paginaActual: paginaProductos,
                totalElementos: filtrados.length,
                porPagina: POR_PAGINA_PRODUCTOS,
                onCambiarPagina: (nuevaPagina) => {
                    paginaProductos = nuevaPagina;
                    renderizarProductos();
                }
            })
            : { inicio: 0, fin: filtrados.length, pagina: 1 };

        paginaProductos = paginado.pagina;
        const fragmento = document.createDocumentFragment();

        filtrados.slice(paginado.inicio, paginado.fin).forEach((p) => {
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

            const tdAcciones = document.createElement('td');
            const acciones = document.createElement('div');
            acciones.className = 'table-actions-group';

            const link = document.createElement('a');
            link.className = 'panel-action-btn';
            link.href = Auth.resolverRutaVista(`product.html?id=${encodeURIComponent(p.id)}`);
            link.textContent = 'Ver';

            const editBtn = document.createElement('button');
            editBtn.type = 'button';
            editBtn.className = 'panel-action-btn';
            editBtn.textContent = 'Editar';
            editBtn.addEventListener('click', () => abrirModalProducto(p, editBtn));

            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'btn-nav btn-nav-logout';
            delBtn.textContent = 'Eliminar';
            delBtn.addEventListener('click', () => {
                abrirModalEliminar(
                    '¿Eliminar producto?',
                    `Se desactivará "${p.name || 'Producto'}" (SKU: ${p.sku || 'N/A'}) del catálogo activo.`,
                    async () => {
                        await API.delete(`/products/${encodeURIComponent(p.id)}`);
                        mostrarBanner(productsFeedbackEl, `Producto "${p.name}" eliminado del catálogo.`, 'success');
                        notificar('Producto eliminado del catálogo.', 'success');
                        await cargarProductos();
                    },
                    delBtn
                );
            });

            acciones.append(link, editBtn, delBtn);
            tdAcciones.appendChild(acciones);

            tr.append(tdSku, tdName, tdBrand, tdCat, tdPrice, tdStock, tdAcciones);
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

    // ================= BLOG (FILTRO, APROBACIÓN, DESAPROBACIÓN Y BORRADO) =================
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

    const obtenerNombreAutorBlog = (post) => {
        const nombreCompleto = [post?.users?.first_name, post?.users?.last_name]
            .filter(Boolean)
            .join(' ')
            .trim();
        return nombreCompleto || post?.author || post?.users?.email || 'Equipo Bike Store MX';
    };

    const abrirModalAccionBlog = (tipo, post, triggerEl) => {
        accionBlogPendiente = { tipo, post };
        const titulo = post.title || `Publicación #${post.id}`;

        if (tipo === 'aprobar') {
            if (approveModalTitle) approveModalTitle.textContent = '¿Aprobar publicación?';
            approveModalText.textContent = `Se autorizará la publicación "${titulo}" (ID: ${post.id}) para que sea visible al público en el blog.`;
            confirmApproveBtn.className = 'btn-nav btn-nav-primary';
            confirmApproveBtn.textContent = 'Sí, aprobar';
        } else if (tipo === 'desaprobar') {
            if (approveModalTitle) approveModalTitle.textContent = '¿Desaprobar publicación?';
            approveModalText.textContent = `La publicación "${titulo}" (ID: ${post.id}) dejará de ser visible al público y volverá a estado pendiente.`;
            confirmApproveBtn.className = 'btn-nav btn-nav-primary';
            confirmApproveBtn.textContent = 'Sí, desaprobar';
        } else {
            if (approveModalTitle) approveModalTitle.textContent = '¿Eliminar publicación?';
            approveModalText.textContent = `Se eliminará permanentemente "${titulo}" (ID: ${post.id}) junto con sus comentarios. Esta acción no se puede deshacer.`;
            confirmApproveBtn.className = 'btn-nav btn-nav-logout';
            confirmApproveBtn.textContent = 'Sí, eliminar';
        }

        abrirModal(approveModalBackdrop, approveModal, triggerEl);
    };

    const abrirModalEditorBlog = (post = null, botonOrigen = null) => {
        if (!blogEditorModalBackdrop || !blogEditorModal) return;
        postEnEdicionAdmin = post;
        limpiarBanner(blogEditorFeedback);
        marcarErrorCampo(adminBlogTitleInput, adminBlogTitleError, '');
        if (adminBlogContentError) adminBlogContentError.textContent = '';

        if (post) {
            if (blogEditorTitleEl) blogEditorTitleEl.textContent = `Editar publicación #${post.id}`;
            saveBlogPostBtn.textContent = 'Guardar cambios';
            adminBlogTitleInput.value = post.title || '';
            adminBlogApprovedSelect.value = post.is_approved ? 'true' : 'false';
            if (adminBlogEditor) adminBlogEditor.establecerHtml(post.content || '');
        } else {
            if (blogEditorTitleEl) blogEditorTitleEl.textContent = 'Nueva publicación de blog';
            saveBlogPostBtn.textContent = 'Publicar artículo';
            blogEditorForm.reset();
            adminBlogApprovedSelect.value = 'true';
            if (adminBlogEditor) adminBlogEditor.limpiar();

            const recuperado = Editor ? Editor.leerBorradorRecuperacion(CLAVE_RECUPERACION_ADMIN) : null;
            if (recuperado && (recuperado.title || recuperado.content)) {
                adminBlogTitleInput.value = recuperado.title || '';
                adminBlogApprovedSelect.value = recuperado.is_approved === false ? 'false' : 'true';
                if (adminBlogEditor) adminBlogEditor.establecerHtml(recuperado.content || '');
                mostrarBanner(
                    blogEditorFeedback,
                    'Se restauró el borrador guardado tras la sesión expirada.',
                    'info'
                );
                notificar('Borrador recuperado en el editor.', 'info');
            }
        }

        abrirModal(blogEditorModalBackdrop, blogEditorModal, botonOrigen);
    };

    const crearTarjetaBlog = (post, aprobado) => {
        const card = document.createElement('article');
        card.className = 'blog-admin-card';

        const header = document.createElement('div');
        header.className = 'blog-admin-card-header';

        const wrap = document.createElement('div');
        wrap.className = 'blog-admin-card-meta-wrap';

        const meta = document.createElement('span');
        meta.className = 'blog-admin-card-meta';
        meta.textContent = `ID #${formatearFolioCorto(post.id)} · Autor: ${obtenerNombreAutorBlog(post)}`;
        meta.title = String(post.id);

        const title = document.createElement('h3');
        title.className = 'blog-admin-card-title';
        title.textContent = post.title || 'Artículo';

        wrap.append(meta, title);

        const badge = document.createElement('span');
        badge.className = `order-status-badge ${
            aprobado ? 'ticket-status-abierto' : 'ticket-status-revision'
        }`;
        badge.textContent = aprobado ? 'Aprobado' : 'Pendiente';

        header.append(wrap, badge);

        const footer = document.createElement('div');
        footer.className = 'blog-admin-card-footer';

        const fecha = document.createElement('time');
        fecha.className = 'blog-admin-card-date';
        fecha.textContent = formatearFecha(post.created_at);

        const actions = document.createElement('div');
        actions.className = 'blog-admin-card-actions';

        const previewBtn = document.createElement('button');
        previewBtn.type = 'button';
        previewBtn.className = 'blog-card-action-btn';
        previewBtn.textContent = 'Previa';
        previewBtn.addEventListener('click', () => abrirVistaPreviaBlog(post, aprobado, previewBtn));

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'blog-card-action-btn';
        editBtn.textContent = 'Editar';
        editBtn.addEventListener('click', () => abrirModalEditorBlog({ ...post, is_approved: aprobado }, editBtn));

        actions.append(previewBtn, editBtn);

        if (aprobado) {
            const link = document.createElement('a');
            link.className = 'blog-card-action-btn';
            link.href = Auth.resolverRutaVista(`blog.html?post=${encodeURIComponent(post.slug || post.id)}`);
            link.textContent = 'Ver blog';

            const unapproveBtn = document.createElement('button');
            unapproveBtn.type = 'button';
            unapproveBtn.className = 'blog-card-action-btn';
            unapproveBtn.textContent = 'Desaprobar';
            unapproveBtn.addEventListener('click', () => abrirModalAccionBlog('desaprobar', post, unapproveBtn));

            actions.append(link, unapproveBtn);
        } else {
            const approveBtn = document.createElement('button');
            approveBtn.type = 'button';
            approveBtn.className = 'blog-card-action-btn is-primary';
            approveBtn.textContent = 'Aprobar';
            approveBtn.addEventListener('click', () => abrirModalAccionBlog('aprobar', post, approveBtn));

            actions.append(approveBtn);
        }

        const deleteBtn = document.createElement('button');
        deleteBtn.type = 'button';
        deleteBtn.className = 'blog-card-action-btn is-danger';
        deleteBtn.textContent = 'Eliminar';
        deleteBtn.addEventListener('click', () => abrirModalAccionBlog('eliminar', post, deleteBtn));

        actions.append(deleteBtn);
        footer.append(fecha, actions);
        card.append(header, footer);
        return card;
    };

    const renderizarBlog = () => {
        const termino = normalizarTexto(blogSearchInput ? blogSearchInput.value : '');
        const estadoFiltro = normalizarTexto(blogStatusFilter ? blogStatusFilter.value : '');

        const filtrados = postsBlog.filter((post) => {
            const esAprobado = Boolean(post.is_approved);
            if (estadoFiltro === 'pendiente' && esAprobado) return false;
            if (estadoFiltro === 'aprobado' && !esAprobado) return false;

            if (termino) {
                const texto = normalizarTexto(
                    `${post.id || ''} ${post.title || ''} ${post.slug || ''} ${obtenerNombreAutorBlog(post)} ${post?.users?.email || ''}`
                );
                if (!texto.includes(termino)) return false;
            }
            return true;
        });

        const pendientesFiltrados = filtrados.filter((p) => !Boolean(p.is_approved));
        const aprobadosFiltrados = filtrados.filter((p) => Boolean(p.is_approved));

        const totalPendientes = postsBlog.filter((p) => !Boolean(p.is_approved)).length;
        const totalAprobadas = postsBlog.filter((p) => Boolean(p.is_approved)).length;

        if (blogCountEl) {
            blogCountEl.textContent = `Mostrando ${filtrados.length} de ${postsBlog.length} publicaciones (${totalPendientes} pendientes · ${totalAprobadas} aprobadas)`;
        }

        if (pendingBlogSection) {
            pendingBlogSection.hidden = estadoFiltro === 'aprobado';
        }
        if (approvedBlogSection) {
            approvedBlogSection.hidden = estadoFiltro === 'pendiente';
        }

        if (pendingBlogListEl) {
            if (pendientesFiltrados.length === 0) {
                const empty = document.createElement('p');
                empty.className = 'review-empty';
                empty.textContent = termino
                    ? 'No hay publicaciones pendientes que coincidan con el filtro.'
                    : 'No hay publicaciones pendientes de aprobación.';
                pendingBlogListEl.replaceChildren(empty);
                if (pendingBlogPaginationEl) {
                    pendingBlogPaginationEl.hidden = true;
                    pendingBlogPaginationEl.replaceChildren();
                }
            } else {
                const pagPendientes = UI && typeof UI.renderizarPaginacion === 'function'
                    ? UI.renderizarPaginacion(pendingBlogPaginationEl, {
                        paginaActual: paginaBlogPendientes,
                        totalElementos: pendientesFiltrados.length,
                        porPagina: POR_PAGINA_BLOG,
                        onCambiarPagina: (nuevaPagina) => {
                            paginaBlogPendientes = nuevaPagina;
                            renderizarBlog();
                        }
                    })
                    : { inicio: 0, fin: pendientesFiltrados.length, pagina: 1 };
                paginaBlogPendientes = pagPendientes.pagina;

                const fragPendientes = document.createDocumentFragment();
                pendientesFiltrados.slice(pagPendientes.inicio, pagPendientes.fin).forEach((post) => {
                    fragPendientes.appendChild(crearTarjetaBlog(post, false));
                });
                pendingBlogListEl.replaceChildren(fragPendientes);
            }
        }

        if (blogListEl) {
            if (aprobadosFiltrados.length === 0) {
                const empty = document.createElement('p');
                empty.className = 'review-empty';
                empty.textContent = termino
                    ? 'No hay publicaciones aprobadas que coincidan con el filtro.'
                    : 'No hay publicaciones aprobadas todavía.';
                blogListEl.replaceChildren(empty);
                if (approvedBlogPaginationEl) {
                    approvedBlogPaginationEl.hidden = true;
                    approvedBlogPaginationEl.replaceChildren();
                }
            } else {
                const pagAprobadas = UI && typeof UI.renderizarPaginacion === 'function'
                    ? UI.renderizarPaginacion(approvedBlogPaginationEl, {
                        paginaActual: paginaBlogAprobadas,
                        totalElementos: aprobadosFiltrados.length,
                        porPagina: POR_PAGINA_BLOG,
                        onCambiarPagina: (nuevaPagina) => {
                            paginaBlogAprobadas = nuevaPagina;
                            renderizarBlog();
                        }
                    })
                    : { inicio: 0, fin: aprobadosFiltrados.length, pagina: 1 };
                paginaBlogAprobadas = pagAprobadas.pagina;

                const fragAprobados = document.createDocumentFragment();
                aprobadosFiltrados.slice(pagAprobadas.inicio, pagAprobadas.fin).forEach((post) => {
                    fragAprobados.appendChild(crearTarjetaBlog(post, true));
                });
                blogListEl.replaceChildren(fragAprobados);
            }
        }
    };

    const abrirVistaPreviaBlog = (post, aprobado, triggerEl) => {
        if (!blogPreviewModalBackdrop || !blogPreviewModal) return;
        postPreviewActivo = { ...post, is_approved: aprobado };
        blogPreviewBadge.className = `order-status-badge ${
            aprobado ? 'ticket-status-abierto' : 'ticket-status-revision'
        }`;
        blogPreviewBadge.textContent = aprobado ? 'Aprobado' : 'Pendiente';
        blogPreviewTitle.textContent = post.title || 'Publicación';
        const autor = obtenerNombreAutorBlog(post);
        const fecha = post.created_at ? formatearFecha(post.created_at) : 'Reciente';
        blogPreviewMeta.textContent = `ID #${formatearFolioCorto(post.id)} · Autor: ${autor} · ${fecha}`;
        blogPreviewMeta.title = String(post.id);

        if (blogPreviewToggleBtn) {
            blogPreviewToggleBtn.textContent = aprobado ? 'Desaprobar publicación' : 'Aprobar publicación';
            blogPreviewToggleBtn.className = `blog-card-action-btn ${aprobado ? '' : 'is-primary'}`.trim();
        }

        const contenido = post.content || 'Esta publicación fue registrada sin vista previa de contenido.';
        if (Editor && typeof Editor.renderizarContenidoSeguro === 'function') {
            Editor.renderizarContenidoSeguro(blogPreviewContent, contenido);
        } else {
            blogPreviewContent.textContent = contenido;
        }
        abrirModal(blogPreviewModalBackdrop, blogPreviewModal, triggerEl);
    };

    const cargarBlog = async () => {
        if (blogLoadingEl) blogLoadingEl.hidden = false;
        limpiarBanner(blogFeedbackEl);

        try {
            const res = await API.get('/blog/manage');
            postsBlog = Array.isArray(res?.data) ? res.data : [];

            const idsServidor = new Set(postsBlog.map((p) => String(p.id)));
            const restantes = leerColaPendientesBlog().filter((p) => !idsServidor.has(String(p.id)));
            guardarColaPendientesBlog(restantes);
        } catch {
            try {
                const resPublico = await API.get('/blog', { conAuth: false });
                const aprobados = (Array.isArray(resPublico?.data) ? resPublico.data : []).map((p) => ({
                    ...p,
                    is_approved: true
                }));
                const idsAprobados = new Set(aprobados.map((p) => String(p.id)));
                const pendientesLocales = leerColaPendientesBlog()
                    .filter((p) => !idsAprobados.has(String(p.id)))
                    .map((p) => ({ ...p, is_approved: false }));
                postsBlog = [...pendientesLocales, ...aprobados];
            } catch (error) {
                postsBlog = [];
                if (blogCountEl) blogCountEl.textContent = 'Error al cargar publicaciones';
                mostrarBanner(blogFeedbackEl, error.message || 'No se pudieron consultar las publicaciones.', 'error');
            }
        } finally {
            if (blogLoadingEl) blogLoadingEl.hidden = true;
        }

        renderizarBlog();
        renderizarEstadisticas();
    };

    // ================= TICKETS Y CHAT =================
    const formatearFolioCorto = (id) => {
        const texto = String(id || '').trim();
        if (texto.length <= 12) return texto;
        return `${texto.slice(0, 8)}...`;
    };

    const copiarTextoPortapapeles = async (texto, mensajeOk = 'ID copiado al portapapeles.') => {
        const valor = String(texto || '').trim();
        if (!valor) return;
        try {
            if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                await navigator.clipboard.writeText(valor);
            } else {
                const tmp = document.createElement('textarea');
                tmp.value = valor;
                tmp.setAttribute('readonly', '');
                tmp.className = 'sr-only';
                document.body.appendChild(tmp);
                tmp.select();
                document.execCommand('copy');
                tmp.remove();
            }
            notificar(mensajeOk, 'success');
        } catch {
            notificar('No se pudo copiar el identificador automáticamente.', 'error');
        }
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
            img.alt = 'Imagen adjunta del ticket';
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

            const bodyWrap = document.createElement('div');
            bodyWrap.className = 'chat-bubble-body';
            renderizarContenidoMensaje(bodyWrap, msg.content);

            bubble.append(meta, bodyWrap);
            fragmento.appendChild(bubble);
        });

        chatMessagesEl.replaceChildren(fragmento);
        chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
    };

    const cargarConversacionTicket = async (ticketId, { silencioso = false } = {}) => {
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
                const err = document.createElement('p');
                err.className = 'review-empty';
                err.textContent = error.message || 'No se pudo cargar el chat.';
                chatMessagesEl.replaceChildren(err);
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
            if (!ticketActivo || ticketModalBackdrop.hidden || document.hidden) return;
            cargarConversacionTicket(ticketId, { silencioso: true });
        }, 15000);
    };

    const abrirChatTicket = async (ticket, botonOrigen) => {
        ticketActivo = ticket;
        const clave = normalizarTexto(ticket.status || 'abierto').replace(/\s+/g, '_');
        const info = ESTADOS_TICKET[clave] || { etiqueta: clave, clase: 'ticket-status-abierto' };
        const cerrado = clave === 'cerrado';

        ticketModalStatus.className = `order-status-badge ${info.clase}`;
        ticketModalStatus.textContent = info.etiqueta;
        ticketModalTitle.textContent = ticket.subject || `Ticket #${formatearFolioCorto(ticket.id)}`;

        if (ticketStatusSelectEl) {
            const tieneOpcion = Array.from(ticketStatusSelectEl.options).some(
                (opt) => opt.value === clave
            );
            ticketStatusSelectEl.value = tieneOpcion ? clave : '';
        }

        const folio = document.createElement('span');
        folio.textContent = `Folio #${formatearFolioCorto(ticket.id)}`;
        folio.title = String(ticket.id);
        const copyModalBtn = document.createElement('button');
        copyModalBtn.type = 'button';
        copyModalBtn.className = 'ticket-copy-btn';
        copyModalBtn.textContent = 'Copiar ID';
        copyModalBtn.addEventListener('click', () => copiarTextoPortapapeles(ticket.id, 'ID del ticket copiado.'));
        const cliente = document.createElement('span');
        cliente.textContent = `Cliente: ${ticket?.users?.first_name || 'Usuario'} (${ticket?.users?.email || 'Sin correo'})`;
        ticketModalMeta.replaceChildren(folio, copyModalBtn, cliente);

        limpiarBanner(replyFeedback);
        replyForm.reset();
        ticketClosedNotice.hidden = !cerrado;
        replyForm.hidden = cerrado;

        abrirModal(ticketModalBackdrop, ticketModal, botonOrigen);
        await cargarConversacionTicket(ticket.id);
        iniciarPollingChat(ticket.id);
    };

    const renderizarTickets = () => {
        const termino = normalizarTexto(ticketSearchInput ? ticketSearchInput.value : '');
        const filtrados = tickets.filter((t) => {
            const status = normalizarTexto(t.status || 'abierto');
            if (filtroTicketAdmin === 'abierto' && status !== 'abierto') return false;
            if (filtroTicketAdmin === 'en-curso' && !['en_revision', 'en revision', 'en_proceso', 'respondido'].includes(status)) {
                return false;
            }
            if (filtroTicketAdmin === 'cerrado' && status !== 'cerrado') return false;
            if (termino) {
                const texto = normalizarTexto(
                    `${t.id || ''} ${t.subject || ''} ${t?.users?.first_name || ''} ${t?.users?.email || ''}`
                );
                if (!texto.includes(termino)) return false;
            }
            return true;
        });

        if (filtrados.length === 0) {
            if (tickets.length === 0) {
                const empty = document.createElement('p');
                empty.className = 'review-empty';
                empty.textContent = 'No hay tickets registrados.';
                ticketsListEl.replaceChildren(empty);
            } else {
                const box = document.createElement('div');
                box.className = 'panel-empty-inline';
                const texto = document.createElement('p');
                texto.textContent = 'No encontramos tickets con los filtros aplicados.';
                const clearBtn = document.createElement('button');
                clearBtn.type = 'button';
                clearBtn.className = 'catalog-clear-btn';
                clearBtn.textContent = 'Limpiar filtro';
                clearBtn.addEventListener('click', () => {
                    if (ticketSearchInput) ticketSearchInput.value = '';
                    filtroTicketAdmin = 'todos';
                    ticketFilterBtns.forEach((b) => {
                        const esTodos = (b.dataset.ticketFilter || '') === 'todos';
                        b.classList.toggle('is-active', esTodos);
                        b.setAttribute('aria-pressed', String(esTodos));
                    });
                    paginaTickets = 1;
                    renderizarTickets();
                    if (ticketSearchInput) ticketSearchInput.focus();
                });
                box.append(texto, clearBtn);
                ticketsListEl.replaceChildren(box);
            }
            if (ticketsPaginationEl) {
                ticketsPaginationEl.hidden = true;
                ticketsPaginationEl.replaceChildren();
            }
            return;
        }

        const ordenados = [...filtrados].sort((a, b) => {
            const fechaA = a.created_at ? new Date(a.created_at).getTime() : 0;
            const fechaB = b.created_at ? new Date(b.created_at).getTime() : 0;
            return fechaB - fechaA;
        });

        const paginado = UI && typeof UI.renderizarPaginacion === 'function'
            ? UI.renderizarPaginacion(ticketsPaginationEl, {
                paginaActual: paginaTickets,
                totalElementos: ordenados.length,
                porPagina: POR_PAGINA_TICKETS,
                onCambiarPagina: (nuevaPagina) => {
                    paginaTickets = nuevaPagina;
                    renderizarTickets();
                }
            })
            : { inicio: 0, fin: ordenados.length, pagina: 1 };

        paginaTickets = paginado.pagina;
        const fragmento = document.createDocumentFragment();
        ordenados.slice(paginado.inicio, paginado.fin).forEach((ticket) => {
            const card = document.createElement('article');
            card.className = 'ticket-card';
            const clave = normalizarTexto(ticket.status || 'abierto');
            const info = ESTADOS_TICKET[clave] || { etiqueta: clave, clase: 'ticket-status-abierto' };

            const header = document.createElement('div');
            header.className = 'ticket-card-header';

            const wrap = document.createElement('div');
            const folioRow = document.createElement('div');
            folioRow.className = 'ticket-folio-row';

            const folio = document.createElement('span');
            folio.className = 'ticket-card-folio';
            folio.textContent = `Ticket #${formatearFolioCorto(ticket.id)} · ${ticket?.users?.first_name || 'Cliente'}`;
            folio.title = String(ticket.id);

            const copyBtn = document.createElement('button');
            copyBtn.type = 'button';
            copyBtn.className = 'ticket-copy-btn';
            copyBtn.textContent = 'Copiar ID';
            copyBtn.addEventListener('click', () => copiarTextoPortapapeles(ticket.id, 'ID del ticket copiado.'));

            folioRow.append(folio, copyBtn);

            const subject = document.createElement('h3');
            subject.className = 'ticket-card-subject';
            subject.textContent = ticket.subject || 'Consulta';

            wrap.append(folioRow, subject);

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

    userSearchInput.addEventListener('input', () => {
        paginaUsuarios = 1;
        renderizarUsuarios();
    });
    userRoleFilter.addEventListener('change', () => {
        paginaUsuarios = 1;
        renderizarUsuarios();
    });
    refreshUsersBtn.addEventListener('click', cargarUsuarios);
    if (clearUsersFilterBtn) {
        clearUsersFilterBtn.addEventListener('click', () => {
            userSearchInput.value = '';
            userRoleFilter.value = '';
            paginaUsuarios = 1;
            renderizarUsuarios();
            userSearchInput.focus();
        });
    }

    if (openUserModalBtn) {
        openUserModalBtn.addEventListener('click', () => abrirModalUsuario(null, openUserModalBtn));
    }
    if (userModalCloseBtn) {
        userModalCloseBtn.addEventListener('click', () => cerrarModal(userModalBackdrop));
    }
    if (cancelUserBtn) {
        cancelUserBtn.addEventListener('click', () => cerrarModal(userModalBackdrop));
    }

    if (userForm) {
        userForm.addEventListener('submit', async (event) => {
            event.preventDefault();
            limpiarBanner(userFormFeedback);

            const first_name = userFirstNameInput.value.trim();
            const last_name = userLastNameInput.value.trim();
            const email = userEmailInput.value.trim().toLowerCase();
            const role_id = Number(userRoleSelect.value);
            const password = userPasswordInput.value;
            const esEdicion = Boolean(usuarioEnEdicion);
            const esPropioAdmin = esEdicion && String(usuarioEnEdicion.id) === String(usuarioActual?.id);

            const okNombre = marcarErrorCampo(
                userFirstNameInput,
                userFirstNameError,
                first_name ? '' : 'El nombre es obligatorio.'
            );
            const okApellido = marcarErrorCampo(
                userLastNameInput,
                userLastNameError,
                last_name ? '' : 'El apellido es obligatorio.'
            );
            const okCorreo = marcarErrorCampo(
                userEmailInput,
                userEmailError,
                email && email.includes('@') ? '' : 'Ingresa un correo válido.'
            );
            const passwordRequerida = !esEdicion || password.length > 0;
            const okPass = marcarErrorCampo(
                userPasswordInput,
                userPasswordError,
                !passwordRequerida || password.length >= 6
                    ? ''
                    : 'La contraseña debe tener al menos 6 caracteres.'
            );

            if (!okNombre || !okApellido || !okCorreo || !okPass) {
                mostrarBanner(userFormFeedback, 'Revisa los datos del usuario antes de guardar.', 'error');
                return;
            }

            const textoOriginal = saveUserBtn.textContent;
            saveUserBtn.disabled = true;
            saveUserBtn.textContent = 'Guardando...';

            try {
                let res;
                if (esEdicion) {
                    const payload = { first_name, last_name, email };
                    if (!esPropioAdmin) payload.role_id = role_id;
                    if (password) payload.password = password;
                    res = await API.put(`/admin/users/${encodeURIComponent(usuarioEnEdicion.id)}`, payload);

                    if (esPropioAdmin) {
                        const tokenActual = Auth.obtenerToken();
                        if (tokenActual) {
                            const actualizadoLocal = {
                                ...(Auth.obtenerUsuario() || {}),
                                first_name,
                                last_name,
                                email
                            };
                            Auth.guardarSesion(tokenActual, actualizadoLocal);
                            usuarioActual = actualizadoLocal;
                        }
                    }
                } else {
                    res = await API.post('/admin/users', {
                        first_name,
                        last_name,
                        email,
                        role_id,
                        password
                    });
                }

                cerrarModal(userModalBackdrop);
                const msg = res?.message || (esEdicion ? 'Usuario actualizado.' : 'Usuario creado.');
                mostrarBanner(usersFeedbackEl, msg, 'success');
                notificar(msg, 'success');
                await cargarUsuarios();
            } catch (error) {
                mostrarBanner(userFormFeedback, error.message || 'No se pudo guardar el usuario.', 'error');
            } finally {
                saveUserBtn.disabled = false;
                saveUserBtn.textContent = textoOriginal;
            }
        });
    }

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

    productSearchInput.addEventListener('input', () => {
        paginaProductos = 1;
        renderizarProductos();
    });
    if (refreshProductsBtn) {
        refreshProductsBtn.addEventListener('click', async () => {
            await Promise.all([cargarCategorias(), cargarProductos()]);
        });
    }
    if (clearProductsFilterBtn) {
        clearProductsFilterBtn.addEventListener('click', () => {
            productSearchInput.value = '';
            paginaProductos = 1;
            renderizarProductos();
            productSearchInput.focus();
        });
    }
    if (catFormEl) {
        catFormEl.addEventListener('submit', async (event) => {
            event.preventDefault();
            limpiarBanner(catFeedbackEl);
            const name = catNameInput.value.trim();
            if (name.length < 2) {
                mostrarBanner(catFeedbackEl, 'Escribe un nombre de categoría de al menos 2 caracteres.', 'error');
                catNameInput.focus();
                return;
            }
            const textoPrev = catAddBtn.textContent;
            catAddBtn.disabled = true;
            catAddBtn.textContent = 'Guardando...';
            try {
                await API.post('/products/categories', { name });
                catFormEl.reset();
                notificar(`Categoría "${name}" creada correctamente.`, 'success');
                await cargarCategorias();
            } catch (error) {
                mostrarBanner(catFeedbackEl, error.message || 'No se pudo crear la categoría.', 'error');
            } finally {
                catAddBtn.disabled = false;
                catAddBtn.textContent = textoPrev;
            }
        });
    }
    if (prodImageInput) {
        prodImageInput.addEventListener('input', () => {
            actualizarPreviewImagenProducto(prodImageInput.value);
        });
    }
    if (prodImagePreviewImg) {
        prodImagePreviewImg.addEventListener('error', () => {
            if (prodImagePreviewWrap) prodImagePreviewWrap.hidden = true;
        });
    }
    if (prodImageFileInput) {
        prodImageFileInput.addEventListener('change', async () => {
            const archivo = prodImageFileInput.files?.[0];
            if (!archivo) return;
            try {
                const optimizada = await optimizarImagenProducto(archivo);
                prodImageInput.value = optimizada;
                actualizarPreviewImagenProducto(optimizada);
                notificar('Imagen cargada y optimizada para el producto.', 'info');
            } catch (error) {
                prodImageFileInput.value = '';
                mostrarBanner(productFormFeedback, error.message || 'No se pudo cargar la imagen.', 'error');
            }
        });
    }
    if (clearProdImageBtn) {
        clearProdImageBtn.addEventListener('click', () => {
            prodImageInput.value = '';
            if (prodImageFileInput) prodImageFileInput.value = '';
            actualizarPreviewImagenProducto('');
        });
    }
    openProductModalBtn.addEventListener('click', () => abrirModalProducto(null, openProductModalBtn));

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

        const esEdicion = Boolean(productoEnEdicion);
        const payload = {
            sku,
            brand,
            name,
            price,
            stock
        };
        if (esEdicion) {
            payload.category_id = prodCategorySelect.value
                ? (Number(prodCategorySelect.value) || prodCategorySelect.value)
                : '';
            payload.image_url = prodImageInput.value.trim();
            payload.description = prodDescriptionInput.value.trim();
        } else {
            if (prodCategorySelect.value) {
                payload.category_id = Number(prodCategorySelect.value) || prodCategorySelect.value;
            }
            if (prodImageInput.value.trim()) {
                payload.image_url = prodImageInput.value.trim();
            }
            if (prodDescriptionInput.value.trim()) {
                payload.description = prodDescriptionInput.value.trim();
            }
        }

        const textoOriginal = saveProductBtn.textContent;
        saveProductBtn.disabled = true;
        saveProductBtn.textContent = 'Guardando...';

        try {
            const res = esEdicion
                ? await API.put(`/products/${encodeURIComponent(productoEnEdicion.id)}`, payload)
                : await API.post('/products', payload);
            cerrarModal(productModalBackdrop);
            const msg = res?.message || (esEdicion ? 'Producto actualizado.' : 'Producto añadido al catálogo.');
            mostrarBanner(productsFeedbackEl, msg, 'success');
            notificar(msg, 'success');
            await cargarProductos();
        } catch (error) {
            mostrarBanner(productFormFeedback, error.message || 'No se pudo guardar el producto.', 'error');
        } finally {
            saveProductBtn.disabled = false;
            saveProductBtn.textContent = textoOriginal;
        }
    });

    // Filtro y moderación de publicaciones en tiempo real
    if (blogSearchInput) {
        blogSearchInput.addEventListener('input', () => {
            paginaBlogPendientes = 1;
            paginaBlogAprobadas = 1;
            renderizarBlog();
        });
    }

    if (blogStatusFilter) {
        blogStatusFilter.addEventListener('change', () => {
            paginaBlogPendientes = 1;
            paginaBlogAprobadas = 1;
            renderizarBlog();
        });
    }

    if (clearBlogFilterBtn) {
        clearBlogFilterBtn.addEventListener('click', () => {
            if (blogSearchInput) blogSearchInput.value = '';
            if (blogStatusFilter) blogStatusFilter.value = '';
            paginaBlogPendientes = 1;
            paginaBlogAprobadas = 1;
            limpiarBanner(blogFeedbackEl);
            renderizarBlog();
            if (blogSearchInput) blogSearchInput.focus();
        });
    }

    if (refreshBlogBtn) {
        refreshBlogBtn.addEventListener('click', cargarBlog);
    }

    if (openBlogEditorBtn) {
        openBlogEditorBtn.addEventListener('click', () => abrirModalEditorBlog(null, openBlogEditorBtn));
    }
    if (blogEditorCloseBtn) {
        blogEditorCloseBtn.addEventListener('click', () => cerrarModal(blogEditorModalBackdrop));
    }
    if (cancelBlogEditorBtn) {
        cancelBlogEditorBtn.addEventListener('click', () => {
            if (Editor) Editor.limpiarBorradorRecuperacion(CLAVE_RECUPERACION_ADMIN);
            cerrarModal(blogEditorModalBackdrop);
        });
    }

    if (adminBlogTitleInput) {
        adminBlogTitleInput.addEventListener('input', () => {
            marcarErrorCampo(adminBlogTitleInput, adminBlogTitleError, '');
            limpiarBanner(blogEditorFeedback);
        });
    }

    if (blogEditorForm) {
        blogEditorForm.addEventListener('submit', async (event) => {
            event.preventDefault();
            limpiarBanner(blogEditorFeedback);

            const title = adminBlogTitleInput.value.trim();
            const is_approved = adminBlogApprovedSelect.value === 'true';
            const textoPlano = adminBlogEditor ? adminBlogEditor.obtenerTexto() : '';
            const content = adminBlogEditor ? adminBlogEditor.obtenerHtml() : '';
            const stats = adminBlogEditor && typeof adminBlogEditor.obtenerEstadisticas === 'function'
                ? adminBlogEditor.obtenerEstadisticas()
                : null;

            const okTitle = marcarErrorCampo(
                adminBlogTitleInput,
                adminBlogTitleError,
                title.length >= 5 ? '' : 'El título debe tener al menos 5 caracteres.'
            );
            const okContent = textoPlano.length >= 20;
            if (adminBlogContentError) {
                adminBlogContentError.textContent = okContent
                    ? ''
                    : 'El contenido debe tener al menos 20 caracteres.';
            }

            if (!okTitle || !okContent) {
                mostrarBanner(blogEditorFeedback, 'Revisa el título y contenido de la publicación.', 'error');
                return;
            }

            if (stats && stats.excedeLimite) {
                if (adminBlogContentError) adminBlogContentError.textContent = stats.motivoExceso;
                mostrarBanner(blogEditorFeedback, stats.motivoExceso, 'error');
                notificar(stats.motivoExceso, 'error');
                return;
            }

            const esEdicion = Boolean(postEnEdicionAdmin);
            const textoOriginal = saveBlogPostBtn.textContent;
            saveBlogPostBtn.disabled = true;
            saveBlogPostBtn.textContent = 'Guardando...';

            try {
                const res = esEdicion
                    ? await API.put(
                        `/blog/${encodeURIComponent(postEnEdicionAdmin.id)}`,
                        { title, content, is_approved },
                        { manejarNoAutorizado: false }
                    )
                    : await API.post('/blog', { title, content, is_approved }, { manejarNoAutorizado: false });

                if (Editor) Editor.limpiarBorradorRecuperacion(CLAVE_RECUPERACION_ADMIN);
                cerrarModal(blogEditorModalBackdrop);
                const msg = res?.message || (esEdicion ? 'Publicación actualizada.' : 'Publicación creada.');
                mostrarBanner(blogFeedbackEl, msg, 'success');
                notificar(msg, 'success');
                await cargarBlog();
            } catch (error) {
                if (error?.status === 401) {
                    if (Editor) {
                        Editor.guardarBorradorRecuperacion(CLAVE_RECUPERACION_ADMIN, {
                            title,
                            content,
                            is_approved,
                            postId: postEnEdicionAdmin?.id || null,
                            savedAt: new Date().toISOString()
                        });
                    }
                    mostrarBannerConEnlaceLogin(
                        blogEditorFeedback,
                        'Tu sesión expiró (401). Guardamos tu borrador automáticamente; inicia sesión para recuperarlo y publicar.',
                        'admin.html'
                    );
                    notificar('Sesión expirada. Tu borrador se respaldó localmente.', 'error');
                } else if (error?.status === 413) {
                    const msg = error.message || 'El artículo supera el límite máximo permitido. Reduce o comprime las imágenes.';
                    mostrarBanner(blogEditorFeedback, msg, 'error');
                    notificar(msg, 'error');
                } else {
                    mostrarBanner(blogEditorFeedback, error.message || 'No se pudo guardar la publicación.', 'error');
                }
            } finally {
                const statsActual = adminBlogEditor && typeof adminBlogEditor.obtenerEstadisticas === 'function'
                    ? adminBlogEditor.obtenerEstadisticas()
                    : null;
                saveBlogPostBtn.disabled = Boolean(statsActual?.excedeLimite);
                saveBlogPostBtn.textContent = textoOriginal;
            }
        });
    }

    if (cancelDeleteBtn) {
        cancelDeleteBtn.addEventListener('click', () => {
            accionEliminarPendiente = null;
            cerrarModal(deleteModalBackdrop);
        });
    }

    if (confirmDeleteBtn) {
        confirmDeleteBtn.addEventListener('click', async () => {
            const fn = accionEliminarPendiente;
            if (typeof fn !== 'function') {
                cerrarModal(deleteModalBackdrop);
                return;
            }
            const textoOriginal = confirmDeleteBtn.textContent;
            confirmDeleteBtn.disabled = true;
            confirmDeleteBtn.textContent = 'Eliminando...';

            try {
                await fn();
                accionEliminarPendiente = null;
                cerrarModal(deleteModalBackdrop);
            } catch (error) {
                accionEliminarPendiente = null;
                cerrarModal(deleteModalBackdrop);
                notificar(error?.message || 'No se pudo completar la eliminación.', 'error');
            } finally {
                confirmDeleteBtn.disabled = false;
                confirmDeleteBtn.textContent = textoOriginal;
            }
        });
    }

    cancelApproveBtn.addEventListener('click', () => {
        accionBlogPendiente = null;
        cerrarModal(approveModalBackdrop);
    });

    confirmApproveBtn.addEventListener('click', async () => {
        if (!accionBlogPendiente) return;
        const { tipo, post } = accionBlogPendiente;
        const textoOriginal = confirmApproveBtn.textContent;
        confirmApproveBtn.disabled = true;
        confirmApproveBtn.textContent = tipo === 'eliminar' ? 'Eliminando...' : 'Guardando...';

        try {
            let res;
            if (tipo === 'aprobar') {
                res = await API.patch(`/blog/${encodeURIComponent(post.id)}/status`, { is_approved: true });
            } else if (tipo === 'desaprobar') {
                res = await API.patch(`/blog/${encodeURIComponent(post.id)}/status`, { is_approved: false });
            } else {
                res = await API.delete(`/blog/${encodeURIComponent(post.id)}`);
            }

            const restantes = leerColaPendientesBlog().filter((p) => String(p.id) !== String(post.id));
            guardarColaPendientesBlog(restantes);
            accionBlogPendiente = null;
            cerrarModal(approveModalBackdrop);

            const mensajeExito = res?.message || (
                tipo === 'aprobar'
                    ? 'Publicación aprobada y visible.'
                    : tipo === 'desaprobar'
                        ? 'Publicación marcada como pendiente.'
                        : 'Publicación eliminada.'
            );
            mostrarBanner(blogFeedbackEl, mensajeExito, 'success');
            notificar(mensajeExito, 'success');
            await cargarBlog();
        } catch (error) {
            accionBlogPendiente = null;
            cerrarModal(approveModalBackdrop);
            mostrarBanner(blogFeedbackEl, error.message || 'No se pudo completar la acción.', 'error');
            notificar(error.message || 'Error en la moderación del blog.', 'error');
        } finally {
            confirmApproveBtn.disabled = false;
            confirmApproveBtn.textContent = textoOriginal;
        }
    });

    // Supervisión de tickets y pedidos
    refreshTicketsBtn.addEventListener('click', cargarTickets);
    if (ticketSearchInput) {
        ticketSearchInput.addEventListener('input', () => {
            paginaTickets = 1;
            renderizarTickets();
        });
    }
    ticketFilterBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
            filtroTicketAdmin = btn.dataset.ticketFilter || 'todos';
            ticketFilterBtns.forEach((b) => {
                const activo = b === btn;
                b.classList.toggle('is-active', activo);
                b.setAttribute('aria-pressed', String(activo));
            });
            paginaTickets = 1;
            renderizarTickets();
        });
    });
    if (blogPreviewEditBtn) {
        blogPreviewEditBtn.addEventListener('click', () => {
            if (!postPreviewActivo) return;
            const objetivo = postPreviewActivo;
            cerrarModal(blogPreviewModalBackdrop);
            abrirModalEditorBlog(objetivo, blogPreviewEditBtn);
        });
    }
    if (blogPreviewToggleBtn) {
        blogPreviewToggleBtn.addEventListener('click', () => {
            if (!postPreviewActivo) return;
            const objetivo = postPreviewActivo;
            const accion = objetivo.is_approved ? 'desaprobar' : 'aprobar';
            cerrarModal(blogPreviewModalBackdrop);
            abrirModalAccionBlog(accion, objetivo, blogPreviewToggleBtn);
        });
    }
    if (chatRefreshBtn) {
        chatRefreshBtn.addEventListener('click', async () => {
            if (!ticketActivo) return;
            chatRefreshBtn.disabled = true;
            await cargarConversacionTicket(ticketActivo.id, { silencioso: true });
            chatRefreshBtn.disabled = false;
            notificar('Conversación actualizada.', 'info');
        });
    }
    ticketModalCloseBtn.addEventListener('click', () => cerrarModal(ticketModalBackdrop));
    window.addEventListener('beforeunload', detenerPollingChat);
    if (updateTicketStatusBtn && ticketStatusSelectEl) {
        updateTicketStatusBtn.addEventListener('click', async () => {
            if (!ticketActivo) return;
            const nuevoEstado = ticketStatusSelectEl.value;
            if (!nuevoEstado) {
                mostrarBanner(replyFeedback, 'Selecciona un estado válido para el ticket.', 'error');
                return;
            }
            const textoPrev = updateTicketStatusBtn.textContent;
            updateTicketStatusBtn.disabled = true;
            updateTicketStatusBtn.textContent = 'Guardando...';
            limpiarBanner(replyFeedback);

            try {
                const res = await API.patch(
                    `/tickets/${encodeURIComponent(ticketActivo.id)}/status`,
                    { status: nuevoEstado }
                );
                const actualizado = res?.data?.status || nuevoEstado;
                ticketActivo.status = actualizado;
                tickets = tickets.map((t) =>
                    String(t.id) === String(ticketActivo.id) ? { ...t, status: actualizado } : t
                );
                const clave = normalizarTexto(actualizado).replace(/\s+/g, '_');
                const info = ESTADOS_TICKET[clave] || { etiqueta: clave, clase: 'ticket-status-abierto' };
                const cerrado = clave === 'cerrado';
                ticketModalStatus.className = `order-status-badge ${info.clase}`;
                ticketModalStatus.textContent = info.etiqueta;
                ticketClosedNotice.hidden = !cerrado;
                replyForm.hidden = cerrado;
                renderizarTickets();
                renderizarEstadisticas();
                notificar(`Ticket actualizado a "${info.etiqueta}".`, 'success');
            } catch (error) {
                const msg = error?.message || 'No se pudo actualizar el estado del ticket.';
                mostrarBanner(replyFeedback, msg, 'error');
                notificar(msg, 'error');
            } finally {
                updateTicketStatusBtn.disabled = false;
                updateTicketStatusBtn.textContent = textoPrev;
            }
        });
    }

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

    const obtenerNombreClientePedido = (pedido) => {
        const u = pedido?.users;
        if (u) {
            const nombreCompleto = `${u.first_name || ''} ${u.last_name || ''}`.trim();
            if (nombreCompleto) return nombreCompleto;
            if (u.email) return u.email;
        }
        return pedido?.user_id
            ? `Cliente ${String(pedido.user_id).slice(0, 8)}`
            : 'Cliente';
    };

    const generarCodigoSeguimiento = () => {
        const ahora = new Date();
        const yyyy = String(ahora.getFullYear());
        const mm = String(ahora.getMonth() + 1).padStart(2, '0');
        const dd = String(ahora.getDate()).padStart(2, '0');
        const alfabeto = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let sufijo = '';

        if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
            const valores = new Uint32Array(6);
            window.crypto.getRandomValues(valores);
            for (let i = 0; i < valores.length; i += 1) {
                sufijo += alfabeto[valores[i] % alfabeto.length];
            }
        } else {
            for (let i = 0; i < 6; i += 1) {
                sufijo += alfabeto[Math.floor(Math.random() * alfabeto.length)];
            }
        }

        return `BSMX-${yyyy}${mm}${dd}-${sufijo}`;
    };

    const renderizarResumenPedido = (pedido) => {
        if (!orderSelectedSummaryEl) return;
        if (!pedido) {
            orderSelectedSummaryEl.replaceChildren();
            orderSelectedSummaryEl.hidden = true;
            return;
        }

        const estadoClave = normalizarTexto(pedido.status || 'pendiente');
        const estadoInfo = ESTADOS_PEDIDO[estadoClave] || {
            etiqueta: pedido.status || 'Pendiente',
            clase: 'order-status-pendiente'
        };

        const top = document.createElement('div');
        top.className = 'order-selected-summary-top';

        const folio = document.createElement('span');
        folio.className = 'order-selected-folio';
        folio.textContent = `Folio: ${pedido.id}`;

        const badge = document.createElement('span');
        badge.className = `order-status-badge ${estadoInfo.clase}`;
        badge.textContent = estadoInfo.etiqueta;

        top.append(folio, badge);

        const meta = document.createElement('div');
        meta.className = 'order-selected-meta';

        const clienteEl = document.createElement('div');
        clienteEl.textContent = `Cliente: ${obtenerNombreClientePedido(pedido)}`;

        const totalEl = document.createElement('div');
        totalEl.textContent = `Total: ${formateadorPrecio.format(Number(pedido.total_amount) || 0)}`;

        const fechaEl = document.createElement('div');
        fechaEl.textContent = `Fecha: ${formatearFecha(pedido.created_at)}`;

        const rastreoEl = document.createElement('div');
        rastreoEl.textContent = `Seguimiento actual: ${pedido.tracking_code || 'Sin código'}`;

        meta.append(clienteEl, totalEl, fechaEl, rastreoEl);
        orderSelectedSummaryEl.replaceChildren(top, meta);

        if (Array.isArray(pedido.order_items) && pedido.order_items.length > 0) {
            const detalle = document.createElement('div');
            detalle.className = 'order-selected-items';
            const resumenProductos = pedido.order_items
                .map((item) => `${item.quantity || 1}x ${item?.products?.name || 'Producto'}`)
                .join(', ');
            detalle.textContent = `Artículos: ${resumenProductos}`;
            orderSelectedSummaryEl.appendChild(detalle);
        }

        orderSelectedSummaryEl.hidden = false;
    };

    const renderizarSelectorPedidos = () => {
        if (!orderQuickSelect) return;
        const termino = normalizarTexto(orderSearchInput ? orderSearchInput.value : '');
        const idActual = orderIdInput ? orderIdInput.value.trim() : '';

        const filtrados = pedidosAdmin.filter((pedido) => {
            if (!termino) return true;
            const texto = normalizarTexto(
                `${pedido.id || ''} ${obtenerNombreClientePedido(pedido)} ${pedido?.users?.email || ''} ${pedido.status || ''} ${pedido.tracking_code || ''}`
            );
            return texto.includes(termino);
        });

        const opciones = [];
        const opcionBase = document.createElement('option');
        opcionBase.value = '';
        if (pedidosAdmin.length === 0) {
            opcionBase.textContent = 'No hay pedidos registrados';
        } else if (filtrados.length === 0) {
            opcionBase.textContent = 'Sin coincidencias para la búsqueda';
        } else {
            opcionBase.textContent = `Selecciona un pedido (${filtrados.length} disponibles)...`;
        }
        opciones.push(opcionBase);

        filtrados.forEach((pedido) => {
            const opcion = document.createElement('option');
            opcion.value = String(pedido.id);
            const clave = normalizarTexto(pedido.status || 'pendiente');
            const etiquetaEstado = ESTADOS_PEDIDO[clave]?.etiqueta || pedido.status || 'Pendiente';
            const monto = formateadorPrecio.format(Number(pedido.total_amount) || 0);
            opcion.textContent = `#${formatearFolioCorto(pedido.id)} · ${obtenerNombreClientePedido(pedido)} · ${monto} · ${etiquetaEstado}`;
            opciones.push(opcion);
        });

        orderQuickSelect.replaceChildren(...opciones);
        if (idActual && filtrados.some((p) => String(p.id) === idActual)) {
            orderQuickSelect.value = idActual;
        }
    };

    const seleccionarPedidoPorId = (orderId, { rellenarCampos = true } = {}) => {
        const idLimpio = String(orderId || '').trim();
        const encontrado = pedidosAdmin.find((p) => String(p.id) === idLimpio) || null;
        renderizarResumenPedido(encontrado);

        if (orderQuickSelect) {
            const existeEnOpciones = Array.from(orderQuickSelect.options).some(
                (opt) => opt.value === idLimpio
            );
            orderQuickSelect.value = existeEnOpciones ? idLimpio : '';
        }

        if (encontrado && rellenarCampos) {
            orderIdInput.value = String(encontrado.id);
            marcarErrorCampo(orderIdInput, orderIdError, '');
            const estadoNorm = normalizarTexto(encontrado.status || '');
            const opcionValida = Array.from(orderStatusSelect.options).some(
                (opt) => opt.value === estadoNorm
            );
            orderStatusSelect.value = opcionValida ? estadoNorm : '';
            marcarErrorCampo(orderStatusSelect, orderStatusError, '');
            orderTrackingInput.value = encontrado.tracking_code || '';
            limpiarBanner(orderFeedbackEl);
        }
    };

    const cargarPedidos = async () => {
        if (orderQuickSelect && pedidosAdmin.length === 0) {
            const opt = document.createElement('option');
            opt.value = '';
            opt.textContent = 'Cargando pedidos recientes...';
            orderQuickSelect.replaceChildren(opt);
        }

        try {
            const res = await API.get('/orders');
            pedidosAdmin = Array.isArray(res?.data) ? res.data : [];
            renderizarSelectorPedidos();
            if (orderIdInput && orderIdInput.value.trim()) {
                seleccionarPedidoPorId(orderIdInput.value, { rellenarCampos: false });
            }
        } catch {
            pedidosAdmin = [];
            if (orderQuickSelect) {
                const opt = document.createElement('option');
                opt.value = '';
                opt.textContent = 'Listado no disponible (ingresa el ID manualmente)';
                orderQuickSelect.replaceChildren(opt);
            }
            renderizarResumenPedido(null);
        }
    };

    orderIdInput.addEventListener('input', () => {
        marcarErrorCampo(orderIdInput, orderIdError, '');
        limpiarBanner(orderFeedbackEl);
        seleccionarPedidoPorId(orderIdInput.value, { rellenarCampos: false });
    });
    orderStatusSelect.addEventListener('change', () => {
        marcarErrorCampo(orderStatusSelect, orderStatusError, '');
        limpiarBanner(orderFeedbackEl);
    });

    if (refreshOrdersBtn) {
        refreshOrdersBtn.addEventListener('click', () => cargarPedidos());
    }

    if (orderSearchInput) {
        orderSearchInput.addEventListener('input', renderizarSelectorPedidos);
    }

    if (orderQuickSelect) {
        orderQuickSelect.addEventListener('change', () => {
            const idSeleccionado = orderQuickSelect.value;
            if (!idSeleccionado) {
                renderizarResumenPedido(null);
                return;
            }
            seleccionarPedidoPorId(idSeleccionado, { rellenarCampos: true });
        });
    }

    if (generateTrackingBtn) {
        generateTrackingBtn.addEventListener('click', () => {
            const codigo = generarCodigoSeguimiento();
            orderTrackingInput.value = codigo;
            orderTrackingInput.focus();
            limpiarBanner(orderFeedbackEl);
            notificar(`Código generado: ${codigo}`, 'info');
        });
    }

    let pedidoPendienteConfirmar = null;

    const ejecutarActualizacionPedido = async ({ orderId, status, trackingCode }) => {
        updateOrderBtn.disabled = true;
        updateOrderBtn.textContent = 'Actualizando...';
        if (confirmOrderStatusBtn) confirmOrderStatusBtn.disabled = true;

        try {
            const payload = trackingCode ? { status, trackingCode } : { status };
            const res = await API.patch(`/orders/${encodeURIComponent(orderId)}/status`, payload);
            orderForm.reset();
            if (orderQuickSelect) orderQuickSelect.value = '';
            renderizarResumenPedido(null);
            mostrarBanner(orderFeedbackEl, res?.message || `Pedido #${orderId} actualizado.`, 'success');
            notificar(`Pedido #${orderId} actualizado.`, 'success');
            await cargarPedidos();
        } catch (error) {
            mostrarBanner(orderFeedbackEl, error.message || 'No se pudo actualizar el pedido.', 'error');
            notificar(error.message || 'Error al actualizar pedido.', 'error');
        } finally {
            updateOrderBtn.disabled = false;
            updateOrderBtn.textContent = 'Actualizar estado de pedido';
            if (confirmOrderStatusBtn) confirmOrderStatusBtn.disabled = false;
            pedidoPendienteConfirmar = null;
        }
    };

    orderForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        limpiarBanner(orderFeedbackEl);

        const orderId = orderIdInput.value.trim();
        const status = orderStatusSelect.value;
        const trackingCode = orderTrackingInput.value.trim();

        const okId = marcarErrorCampo(orderIdInput, orderIdError, orderId ? '' : 'Ingresa el ID del pedido.');
        const okStatus = marcarErrorCampo(orderStatusSelect, orderStatusError, status ? '' : 'Selecciona un estado.');
        if (!okId || !okStatus) return;

        if (status === 'cancelado' || status === 'entregado') {
            pedidoPendienteConfirmar = { orderId, status, trackingCode };
            if (orderConfirmText) {
                orderConfirmText.textContent = `Vas a marcar el pedido #${orderId} como "${status.toUpperCase()}". Esta acción impacta al cliente.`;
            }
            abrirModal(orderConfirmModalBackdrop, orderConfirmModal, updateOrderBtn);
            return;
        }

        await ejecutarActualizacionPedido({ orderId, status, trackingCode });
    });

    if (blogPreviewCloseBtn) {
        blogPreviewCloseBtn.addEventListener('click', () => cerrarModal(blogPreviewModalBackdrop));
    }

    if (cancelOrderConfirmBtn) {
        cancelOrderConfirmBtn.addEventListener('click', () => {
            pedidoPendienteConfirmar = null;
            cerrarModal(orderConfirmModalBackdrop);
        });
    }

    if (confirmOrderStatusBtn) {
        confirmOrderStatusBtn.addEventListener('click', async () => {
            if (!pedidoPendienteConfirmar) return;
            const datos = pedidoPendienteConfirmar;
            cerrarModal(orderConfirmModalBackdrop);
            await ejecutarActualizacionPedido(datos);
        });
    }

    // Cierre unificado de modales con clic en fondo o tecla Escape (priorizando confirmaciones)
    const modalesPorPrioridad = [
        deleteModalBackdrop,
        approveModalBackdrop,
        orderConfirmModalBackdrop,
        roleModalBackdrop,
        userModalBackdrop,
        productModalBackdrop,
        blogEditorModalBackdrop,
        blogPreviewModalBackdrop,
        ticketModalBackdrop
    ].filter(Boolean);
    modalesPorPrioridad.forEach((backdrop) => {
        backdrop.addEventListener('click', (event) => {
            if (event.target === backdrop) cerrarModal(backdrop);
        });
    });

    document.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape') return;
        const abierto = modalesPorPrioridad.find((backdrop) => !backdrop.hidden);
        if (abierto) cerrarModal(abierto);
    });

    window.addEventListener('storemx:session-changed', (event) => {
        if (event?.detail?.redirigiendo) return;
        if (!Auth.estaAutenticado()) {
            window.location.replace(Auth.resolverRutaVista('login.html?redirect=admin.html'));
        } else if (Auth.obtenerRolUsuario().id !== 4) {
            window.location.replace(Auth.resolverRutaVista('index.html'));
        }
    });

    cargarUsuarios();
    cargarCategorias();
    cargarProductos();
    cargarBlog();
    cargarTickets();
    cargarPedidos();
});
