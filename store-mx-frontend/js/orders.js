// Bike Store MX-frontend/js/orders.js
// Lógica de historial y seguimiento de pedidos del cliente (role_id === 2).

document.addEventListener('DOMContentLoaded', () => {
    'use strict';

    const Auth = window.StoreMX?.Auth;
    const API = window.StoreMX?.API;
    const UI = window.StoreMX?.UI;

    if (!Auth || !API) return;

    // Protección de ruta: solo clientes autenticados (role_id === 2)
    if (!Auth.estaAutenticado() || Auth.obtenerRolUsuario().id !== 2) {
        window.location.replace(Auth.resolverRutaVista('login.html?redirect=orders.html'));
        return;
    }

    const filterButtons = Array.from(document.querySelectorAll('.orders-filter-btn'));
    const countEl = document.getElementById('orders-count');
    const feedbackEl = document.getElementById('orders-feedback');
    const loadingEl = document.getElementById('orders-loading');
    const emptyEl = document.getElementById('orders-empty');
    const emptyTitleEl = document.getElementById('orders-empty-title');
    const emptyMsgEl = document.getElementById('orders-empty-message');
    const showAllBtn = document.getElementById('btn-orders-show-all');
    const listEl = document.getElementById('orders-list');
    const paginationEl = document.getElementById('orders-pagination');

    const modalBackdrop = document.getElementById('order-modal-backdrop');
    const modalEl = document.getElementById('order-modal');
    const modalCloseBtn = document.getElementById('order-modal-close');
    const modalStatusEl = document.getElementById('order-modal-status');
    const modalTitleEl = document.getElementById('order-modal-title');
    const modalMetaEl = document.getElementById('order-modal-meta');
    const modalInfoEl = document.getElementById('order-modal-info');
    const modalItemsBodyEl = document.getElementById('order-modal-items-body');
    const modalTotalEl = document.getElementById('order-modal-total');

    const formateadorPrecio = new Intl.NumberFormat('es-MX', {
        style: 'currency',
        currency: 'MXN'
    });

    const ESTADOS = {
        pendiente: { etiqueta: 'Pendiente', clase: 'order-status-pendiente' },
        confirmado: { etiqueta: 'Confirmado', clase: 'order-status-confirmado' },
        pagado: { etiqueta: 'Pagado', clase: 'order-status-confirmado' },
        preparacion: { etiqueta: 'En preparación', clase: 'order-status-preparacion' },
        preparando: { etiqueta: 'En preparación', clase: 'order-status-preparacion' },
        enviado: { etiqueta: 'Enviado', clase: 'order-status-enviado' },
        entregado: { etiqueta: 'Entregado', clase: 'order-status-entregado' },
        cancelado: { etiqueta: 'Cancelado', clase: 'order-status-cancelado' }
    };

    const PASARELAS = {
        stripe: 'Stripe',
        mercadopago: 'Mercado Pago',
        paypal: 'PayPal'
    };

    const POR_PAGINA = 6;

    let pedidos = [];
    let paginaActual = 1;
    let filtroActivo = 'todos';
    let ultimoElementoEnfocado = null;

    const limpiarBanner = () => {
        feedbackEl.className = 'alert-banner';
        feedbackEl.replaceChildren();
        feedbackEl.setAttribute('role', 'status');
    };

    const mostrarBanner = (mensaje, tipo = 'error') => {
        feedbackEl.className = `alert-banner is-visible alert-${tipo}`;
        feedbackEl.setAttribute('role', tipo === 'error' ? 'alert' : 'status');
        feedbackEl.textContent = mensaje;
    };

    const obtenerInfoEstado = (status) => {
        const clave = String(status || 'pendiente').toLowerCase().trim();
        return ESTADOS[clave] || { etiqueta: clave, clase: 'order-status-pendiente' };
    };

    const formatearFecha = (fechaIso) => {
        if (!fechaIso) return 'Fecha no disponible';
        const fecha = new Date(fechaIso);
        if (Number.isNaN(fecha.getTime())) return 'Fecha no disponible';
        return fecha.toLocaleDateString('es-MX', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const obtenerMetodoPago = (order) => {
        const raw =
            order?.payments?.[0]?.provider ||
            order?.payment?.provider ||
            order?.payment_method ||
            order?.provider;
        if (!raw) return 'Por confirmar / pasarela';
        const clave = String(raw).toLowerCase().trim();
        return PASARELAS[clave] || String(raw);
    };

    const formatearDireccion = (order) => {
        const dir = order?.shipping_address;
        if (!dir) return 'Registrada en tu pedido';
        if (typeof dir === 'string') return dir;
        if (typeof dir !== 'object') return 'Registrada en tu pedido';

        const partes = [
            [dir.calle, dir.numero].filter(Boolean).join(' '),
            dir.colonia ? `Col. ${dir.colonia}` : '',
            dir.ciudad,
            dir.estado,
            dir.cp ? `CP ${dir.cp}` : ''
        ].filter(Boolean);

        return partes.length > 0 ? partes.join(', ') : 'Registrada en tu pedido';
    };

    const obtenerResumenArticulos = (order) => {
        const items = Array.isArray(order?.order_items) ? order.order_items : [];
        if (items.length === 0) return 'Sin artículos detallados';

        const totalPiezas = items.reduce((acc, item) => acc + (Number(item.quantity) || 1), 0);
        const primero = items[0]?.products?.name || 'Producto Bike Store MX';
        if (items.length === 1) {
            return `${totalPiezas} ${totalPiezas === 1 ? 'pieza' : 'piezas'} (${primero})`;
        }
        return `${totalPiezas} piezas (${primero} y ${items.length - 1} más)`;
    };

    const crearMetaItem = (etiqueta, valor) => {
        const div = document.createElement('div');
        div.className = 'order-meta-item';

        const label = document.createElement('span');
        label.className = 'order-meta-label';
        label.textContent = etiqueta;

        const text = document.createElement('span');
        text.textContent = valor;

        div.append(label, text);
        return div;
    };

    const crearDetalleModal = (etiqueta, valor) => {
        const div = document.createElement('div');
        div.className = 'checkout-detail-item';

        const label = document.createElement('span');
        label.className = 'checkout-detail-label';
        label.textContent = etiqueta;

        const text = document.createElement('span');
        text.textContent = valor;

        div.append(label, text);
        return div;
    };

    const abrirDetallePedido = (order, botonOrigen) => {
        ultimoElementoEnfocado = botonOrigen || document.activeElement;
        const infoEstado = obtenerInfoEstado(order.status);

        modalStatusEl.className = `order-status-badge ${infoEstado.clase}`;
        modalStatusEl.textContent = infoEstado.etiqueta;
        modalTitleEl.textContent = `Pedido #${order.id}`;

        const fechaSpan = document.createElement('span');
        fechaSpan.textContent = `Realizado el ${formatearFecha(order.created_at)}`;
        modalMetaEl.replaceChildren(fechaSpan);

        const detalles = [
            crearDetalleModal('Método de pago', obtenerMetodoPago(order)),
            crearDetalleModal('Código de seguimiento', order.tracking_code || 'Por asignar'),
            crearDetalleModal('Dirección de entrega', formatearDireccion(order)),
            crearDetalleModal('Estado actual', infoEstado.etiqueta)
        ];
        modalInfoEl.replaceChildren(...detalles);

        const items = Array.isArray(order?.order_items) ? order.order_items : [];
        const fragmentoFilas = document.createDocumentFragment();

        if (items.length === 0) {
            const tr = document.createElement('tr');
            const td = document.createElement('td');
            td.colSpan = 4;
            td.textContent = 'No hay desglose de productos disponible para este pedido.';
            tr.appendChild(td);
            fragmentoFilas.appendChild(tr);
        } else {
            items.forEach((item) => {
                const tr = document.createElement('tr');
                const nombre = item?.products?.name || 'Producto Bike Store MX';
                const cantidad = Math.max(1, Number(item.quantity) || 1);
                const precioUnitarioRaw = item.price_at_purchase ?? item?.products?.price;
                const tienePrecio = precioUnitarioRaw !== undefined && precioUnitarioRaw !== null;
                const precioUnitario = tienePrecio ? Number(precioUnitarioRaw) || 0 : null;

                const tdNombre = document.createElement('td');
                tdNombre.textContent = nombre;

                const tdCantidad = document.createElement('td');
                tdCantidad.textContent = String(cantidad);

                const tdPrecio = document.createElement('td');
                tdPrecio.textContent = tienePrecio
                    ? formateadorPrecio.format(precioUnitario)
                    : 'Incluido';

                const tdSubtotal = document.createElement('td');
                tdSubtotal.textContent = tienePrecio
                    ? formateadorPrecio.format(precioUnitario * cantidad)
                    : '—';

                tr.append(tdNombre, tdCantidad, tdPrecio, tdSubtotal);
                fragmentoFilas.appendChild(tr);
            });
        }

        modalItemsBodyEl.replaceChildren(fragmentoFilas);
        modalTotalEl.textContent = formateadorPrecio.format(Number(order.total_amount) || 0);

        modalBackdrop.hidden = false;
        document.body.classList.add('modal-open');
        modalEl.focus();
    };

    const cerrarModal = () => {
        if (modalBackdrop.hidden) return;
        modalBackdrop.hidden = true;
        document.body.classList.remove('modal-open');
        if (ultimoElementoEnfocado && typeof ultimoElementoEnfocado.focus === 'function') {
            ultimoElementoEnfocado.focus();
        }
        ultimoElementoEnfocado = null;
    };

    const crearTarjetaPedido = (order) => {
        const card = document.createElement('article');
        card.className = 'order-card';

        const infoEstado = obtenerInfoEstado(order.status);

        const header = document.createElement('header');
        header.className = 'order-card-header';

        const titleWrap = document.createElement('div');
        const folio = document.createElement('h2');
        folio.className = 'order-card-folio';
        folio.textContent = `Pedido #${order.id}`;

        const fecha = document.createElement('time');
        fecha.className = 'order-card-date';
        fecha.textContent = formatearFecha(order.created_at);

        titleWrap.append(folio, fecha);

        const badge = document.createElement('span');
        badge.className = `order-status-badge ${infoEstado.clase}`;
        badge.textContent = infoEstado.etiqueta;

        header.append(titleWrap, badge);

        const grid = document.createElement('div');
        grid.className = 'order-card-grid';
        grid.append(
            crearMetaItem('Método de pago', obtenerMetodoPago(order)),
            crearMetaItem('Dirección de entrega', formatearDireccion(order)),
            crearMetaItem('Seguimiento', order.tracking_code || 'Por asignar'),
            crearMetaItem('Artículos', obtenerResumenArticulos(order))
        );

        const footer = document.createElement('div');
        footer.className = 'order-card-footer';

        const total = document.createElement('span');
        total.className = 'order-card-total';
        total.textContent = `Total: ${formateadorPrecio.format(Number(order.total_amount) || 0)}`;

        const detailBtn = document.createElement('button');
        detailBtn.type = 'button';
        detailBtn.className = 'order-detail-btn';
        detailBtn.textContent = 'Ver detalle';
        detailBtn.addEventListener('click', () => abrirDetallePedido(order, detailBtn));

        footer.append(total, detailBtn);
        card.append(header, grid, footer);
        return card;
    };

    const coincideFiltro = (order) => {
        if (filtroActivo === 'todos') return true;
        const status = String(order.status || '').toLowerCase().trim();

        if (filtroActivo === 'pendiente') {
            return status === 'pendiente';
        }
        if (filtroActivo === 'en-proceso') {
            return ['confirmado', 'pagado', 'preparacion', 'preparando', 'enviado'].includes(status);
        }
        if (filtroActivo === 'entregado') {
            return status === 'entregado';
        }
        if (filtroActivo === 'cancelado') {
            return status === 'cancelado';
        }
        return true;
    };

    const renderizarPedidos = () => {
        const filtrados = pedidos.filter(coincideFiltro).sort((a, b) => {
            const fechaA = a.created_at ? new Date(a.created_at).getTime() : 0;
            const fechaB = b.created_at ? new Date(b.created_at).getTime() : 0;
            return fechaB - fechaA;
        });
        const total = pedidos.length;

        if (total === 0) {
            countEl.textContent = '0 pedidos registrados';
            emptyTitleEl.textContent = 'Aún no tienes pedidos';
            emptyMsgEl.textContent = 'Explora nuestro catálogo de bicicletas, refacciones y accesorios para realizar tu primera compra.';
            showAllBtn.hidden = true;
            emptyEl.hidden = false;
            listEl.replaceChildren();
            if (paginationEl) {
                paginationEl.hidden = true;
                paginationEl.replaceChildren();
            }
            return;
        }

        countEl.textContent = `Mostrando ${filtrados.length} de ${total} ${total === 1 ? 'pedido' : 'pedidos'}`;

        if (filtrados.length === 0) {
            emptyTitleEl.textContent = 'Sin pedidos en este estado';
            emptyMsgEl.textContent = 'No tienes pedidos registrados con el filtro seleccionado.';
            showAllBtn.hidden = false;
            emptyEl.hidden = false;
            listEl.replaceChildren();
            if (paginationEl) {
                paginationEl.hidden = true;
                paginationEl.replaceChildren();
            }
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
                    renderizarPedidos();
                }
            })
            : { inicio: 0, fin: filtrados.length, pagina: 1 };

        paginaActual = paginado.pagina;
        const fragmento = document.createDocumentFragment();
        filtrados.slice(paginado.inicio, paginado.fin).forEach((order) => {
            fragmento.appendChild(crearTarjetaPedido(order));
        });
        listEl.replaceChildren(fragmento);
    };

    const aplicarFiltro = (nuevoFiltro) => {
        filtroActivo = nuevoFiltro;
        paginaActual = 1;
        filterButtons.forEach((btn) => {
            const activo = btn.dataset.filter === nuevoFiltro;
            btn.classList.toggle('is-active', activo);
            btn.setAttribute('aria-pressed', String(activo));
        });
        renderizarPedidos();
    };

    const cargarPedidos = async () => {
        loadingEl.hidden = false;
        emptyEl.hidden = true;
        limpiarBanner();

        try {
            const res = await API.get('/orders/my-orders');
            pedidos = Array.isArray(res?.data) ? res.data : [];
            renderizarPedidos();
        } catch (error) {
            pedidos = [];
            countEl.textContent = 'No se pudieron cargar tus pedidos';
            listEl.replaceChildren();
            const mensaje = error instanceof TypeError
                ? 'Error de conexión con el servidor. Verifica que la API esté activa en el puerto 3000.'
                : (error.message || 'No se pudo obtener tu historial de pedidos.');
            mostrarBanner(mensaje, 'error');
        } finally {
            loadingEl.hidden = true;
        }
    };

    filterButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
            aplicarFiltro(btn.dataset.filter || 'todos');
        });
    });

    showAllBtn.addEventListener('click', () => aplicarFiltro('todos'));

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

    window.addEventListener('storemx:session-changed', (event) => {
        if (event?.detail?.redirigiendo) return;
        if (!Auth.estaAutenticado() || Auth.obtenerRolUsuario().id !== 2) {
            window.location.replace(Auth.resolverRutaVista('login.html?redirect=orders.html'));
        }
    });

    cargarPedidos();
});
