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

    // Productos
    const productSearchInput = document.getElementById('admin-product-search');
    const openProductModalBtn = document.getElementById('btn-open-product-modal');
    const productsCountEl = document.getElementById('admin-products-count');
    const productsFeedbackEl = document.getElementById('admin-products-feedback');
    const productsLoadingEl = document.getElementById('admin-products-loading');
    const productsTableWrap = document.getElementById('admin-products-table-wrap');
    const productsBody = document.getElementById('admin-products-body');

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
    const blogListEl = document.getElementById('admin-blog-list');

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

    // Modal confirmar cambio crítico de pedido
    const orderConfirmModalBackdrop = document.getElementById('admin-order-confirm-modal-backdrop');
    const orderConfirmModal = document.getElementById('admin-order-confirm-modal');
    const orderConfirmText = document.getElementById('admin-order-confirm-text');
    const cancelOrderConfirmBtn = document.getElementById('btn-cancel-order-confirm');
    const confirmOrderStatusBtn = document.getElementById('btn-confirm-order-status');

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
    let usuarioEnEdicion = null;
    let productoEnEdicion = null;
    let postEnEdicionAdmin = null;
    let accionBlogPendiente = null;
    let accionEliminarPendiente = null;
    let ticketActivo = null;
    let mensajesActivos = [];
    let ultimoElementoEnfocado = null;

    const adminBlogEditor = Editor
        ? Editor.crearEditor({
            hostEl: adminBlogEditorHost,
            fileInputEl: adminBlogDocInput,
            importBtnEl: adminBlogImportDocBtn,
            onImportar: (res) => {
                if (res.ok) {
                    if (adminBlogContentError) adminBlogContentError.textContent = '';
                    if (blogEditorFeedback) {
                        mostrarBanner(blogEditorFeedback, `Documento "${res.nombre}" importado al editor.`, 'info');
                    }
                    notificar('Documento importado correctamente.', 'success');
                } else if (blogEditorFeedback) {
                    mostrarBanner(blogEditorFeedback, res.error, 'error');
                }
            },
            onCambio: () => {
                if (adminBlogContentError) adminBlogContentError.textContent = '';
                if (blogEditorFeedback) limpiarBanner(blogEditorFeedback);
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

    const abrirModalProducto = (producto = null, botonOrigen = null) => {
        productoEnEdicion = producto;
        limpiarBanner(productFormFeedback);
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
        }

        abrirModal(blogEditorModalBackdrop, blogEditorModal, botonOrigen);
    };

    const crearTarjetaBlog = (post, aprobado) => {
        const card = document.createElement('article');
        card.className = 'ticket-card';

        const header = document.createElement('div');
        header.className = 'ticket-card-header';

        const wrap = document.createElement('div');
        const meta = document.createElement('span');
        meta.className = 'ticket-card-folio';
        meta.textContent = `ID #${post.id} · Autor: ${obtenerNombreAutorBlog(post)}`;

        const title = document.createElement('h3');
        title.className = 'ticket-card-subject';
        title.textContent = post.title || 'Artículo';

        wrap.append(meta, title);

        const badge = document.createElement('span');
        badge.className = `order-status-badge ${
            aprobado ? 'ticket-status-abierto' : 'ticket-status-revision'
        }`;
        badge.textContent = aprobado ? 'Aprobado' : 'Pendiente';

        header.append(wrap, badge);

        const footer = document.createElement('div');
        footer.className = 'ticket-card-footer';

        const fecha = document.createElement('time');
        fecha.className = 'ticket-card-date';
        fecha.textContent = formatearFecha(post.created_at);

        const previewBtn = document.createElement('button');
        previewBtn.type = 'button';
        previewBtn.className = 'panel-action-btn';
        previewBtn.textContent = 'Vista previa';
        previewBtn.addEventListener('click', () => abrirVistaPreviaBlog(post, aprobado, previewBtn));

        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'panel-action-btn';
        editBtn.textContent = 'Editar';
        editBtn.addEventListener('click', () => abrirModalEditorBlog({ ...post, is_approved: aprobado }, editBtn));

        footer.append(fecha, previewBtn, editBtn);

        if (aprobado) {
            const link = document.createElement('a');
            link.className = 'panel-action-btn';
            link.href = Auth.resolverRutaVista(`blog.html?post=${encodeURIComponent(post.slug || post.id)}`);
            link.textContent = 'Ver en blog';

            const unapproveBtn = document.createElement('button');
            unapproveBtn.type = 'button';
            unapproveBtn.className = 'panel-action-btn';
            unapproveBtn.textContent = 'Desaprobar';
            unapproveBtn.addEventListener('click', () => abrirModalAccionBlog('desaprobar', post, unapproveBtn));

            footer.append(link, unapproveBtn);
        } else {
            const approveBtn = document.createElement('button');
            approveBtn.type = 'button';
            approveBtn.className = 'btn-nav btn-nav-primary';
            approveBtn.textContent = 'Aprobar';
            approveBtn.addEventListener('click', () => abrirModalAccionBlog('aprobar', post, approveBtn));

            footer.append(approveBtn);
        }

        const deleteBtn = document.createElement('button');
        deleteBtn.type = 'button';
        deleteBtn.className = 'btn-nav btn-nav-logout';
        deleteBtn.textContent = 'Eliminar';
        deleteBtn.addEventListener('click', () => abrirModalAccionBlog('eliminar', post, deleteBtn));

        footer.append(deleteBtn);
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
            } else {
                const fragPendientes = document.createDocumentFragment();
                pendientesFiltrados.forEach((post) => {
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
            } else {
                const fragAprobados = document.createDocumentFragment();
                aprobadosFiltrados.forEach((post) => {
                    fragAprobados.appendChild(crearTarjetaBlog(post, true));
                });
                blogListEl.replaceChildren(fragAprobados);
            }
        }
    };

    const abrirVistaPreviaBlog = (post, aprobado, triggerEl) => {
        if (!blogPreviewModalBackdrop || !blogPreviewModal) return;
        blogPreviewBadge.className = `order-status-badge ${
            aprobado ? 'ticket-status-abierto' : 'ticket-status-revision'
        }`;
        blogPreviewBadge.textContent = aprobado ? 'Aprobado' : 'Pendiente';
        blogPreviewTitle.textContent = post.title || 'Publicación';
        const autor = obtenerNombreAutorBlog(post);
        const fecha = post.created_at ? formatearFecha(post.created_at) : 'Reciente';
        blogPreviewMeta.textContent = `ID #${post.id} · Autor: ${autor} · ${fecha}`;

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

    productSearchInput.addEventListener('input', renderizarProductos);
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
        blogSearchInput.addEventListener('input', renderizarBlog);
    }

    if (blogStatusFilter) {
        blogStatusFilter.addEventListener('change', renderizarBlog);
    }

    if (clearBlogFilterBtn) {
        clearBlogFilterBtn.addEventListener('click', () => {
            if (blogSearchInput) blogSearchInput.value = '';
            if (blogStatusFilter) blogStatusFilter.value = '';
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
        cancelBlogEditorBtn.addEventListener('click', () => cerrarModal(blogEditorModalBackdrop));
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

            const esEdicion = Boolean(postEnEdicionAdmin);
            const textoOriginal = saveBlogPostBtn.textContent;
            saveBlogPostBtn.disabled = true;
            saveBlogPostBtn.textContent = 'Guardando...';

            try {
                const res = esEdicion
                    ? await API.put(`/blog/${encodeURIComponent(postEnEdicionAdmin.id)}`, {
                        title,
                        content,
                        is_approved
                    })
                    : await API.post('/blog', { title, content, is_approved });

                cerrarModal(blogEditorModalBackdrop);
                const msg = res?.message || (esEdicion ? 'Publicación actualizada.' : 'Publicación creada.');
                mostrarBanner(blogFeedbackEl, msg, 'success');
                notificar(msg, 'success');
                await cargarBlog();
            } catch (error) {
                mostrarBanner(blogEditorFeedback, error.message || 'No se pudo guardar la publicación.', 'error');
            } finally {
                saveBlogPostBtn.disabled = false;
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

    let pedidoPendienteConfirmar = null;

    const ejecutarActualizacionPedido = async ({ orderId, status, trackingCode }) => {
        updateOrderBtn.disabled = true;
        updateOrderBtn.textContent = 'Actualizando...';
        if (confirmOrderStatusBtn) confirmOrderStatusBtn.disabled = true;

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

    // Cierre unificado de modales con clic en fondo o tecla Escape
    const modales = [
        roleModalBackdrop,
        userModalBackdrop,
        productModalBackdrop,
        approveModalBackdrop,
        blogEditorModalBackdrop,
        deleteModalBackdrop,
        ticketModalBackdrop,
        blogPreviewModalBackdrop,
        orderConfirmModalBackdrop
    ].filter(Boolean);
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
