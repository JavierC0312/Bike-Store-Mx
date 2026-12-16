// Bike Store MX-frontend/js/profile.js
// Lógica de Perfil de usuario: verificación de sesión en /auth/perfil, resumen y actualización de datos.

document.addEventListener('DOMContentLoaded', () => {
    'use strict';

    const Auth = window.StoreMX?.Auth;
    const API = window.StoreMX?.API;
    const UI = window.StoreMX?.UI;

    if (!Auth || !API) return;

    // Protección de ruta: cualquier usuario autenticado puede entrar; visitantes van a login
    if (!Auth.estaAutenticado()) {
        window.location.replace(Auth.resolverRutaVista('login.html?redirect=profile.html'));
        return;
    }

    const feedbackEl = document.getElementById('profile-feedback');
    const clientStatsEl = document.getElementById('profile-client-stats');
    const ordersCountEl = document.getElementById('profile-orders-count');
    const favoritesCountEl = document.getElementById('profile-favorites-count');
    const ticketsCountEl = document.getElementById('profile-tickets-count');

    const roleBadgeEl = document.getElementById('profile-role-badge');
    const detailsGridEl = document.getElementById('profile-details-grid');
    const openProfileModalBtn = document.getElementById('btn-open-profile-modal');
    const primaryLinkEl = document.getElementById('profile-primary-link');
    const logoutBtn = document.getElementById('btn-profile-logout');

    const profileModalBackdrop = document.getElementById('profile-edit-modal-backdrop');
    const profileModal = document.getElementById('profile-edit-modal');
    const profileModalCloseBtn = document.getElementById('profile-edit-modal-close');
    const cancelProfileModalBtn = document.getElementById('btn-cancel-profile-modal');

    const profileForm = document.getElementById('profile-form');
    const formFeedbackEl = document.getElementById('profile-form-feedback');
    const firstNameInput = document.getElementById('profile-first-name');
    const firstNameError = document.getElementById('profile-first-name-error');
    const lastNameInput = document.getElementById('profile-last-name');
    const lastNameError = document.getElementById('profile-last-name-error');
    const emailInput = document.getElementById('profile-email');
    const phoneInput = document.getElementById('profile-phone');
    const phoneError = document.getElementById('profile-phone-error');
    const addressInput = document.getElementById('profile-address');
    const addressError = document.getElementById('profile-address-error');
    const saveProfileBtn = document.getElementById('btn-save-profile');

    const RUTAS_POR_ROL = {
        2: { archivo: 'orders.html', etiqueta: 'Ver mis pedidos' },
        3: { archivo: 'seller.html', etiqueta: 'Ir al Panel Vendedor' },
        4: { archivo: 'admin.html', etiqueta: 'Ir al Panel Admin' },
        5: { archivo: 'maintenance.html', etiqueta: 'Ir al Panel Técnico' }
    };

    let datosTokenServidor = null;
    let ultimoElementoEnfocado = null;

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

    const crearDetalle = (etiqueta, valor) => {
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

    const renderizarResumenCuenta = () => {
        const usuario = Auth.obtenerUsuario() || {};
        const rol = Auth.obtenerRolUsuario(usuario);
        const nombreCompleto = [usuario.first_name, usuario.last_name].filter(Boolean).join(' ').trim() || 'Sin nombre';

        roleBadgeEl.textContent = rol.etiqueta;

        const destino = RUTAS_POR_ROL[rol.id] || { archivo: 'catalog.html', etiqueta: 'Ir al catálogo' };
        primaryLinkEl.href = Auth.resolverRutaVista(destino.archivo);
        primaryLinkEl.textContent = destino.etiqueta;

        const items = [
            crearDetalle('Nombre completo', nombreCompleto),
            crearDetalle('Correo electrónico', usuario.email || 'No disponible'),
            crearDetalle('Rol asignado', `${rol.etiqueta} (Rol ${rol.id})`),
            crearDetalle('ID de usuario', String(datosTokenServidor?.id || usuario.id || 'Verificado por JWT')),
            crearDetalle('Teléfono de contacto', usuario.phone || 'No registrado'),
            crearDetalle('Dirección de referencia', usuario.address || 'No registrada')
        ];

        detailsGridEl.replaceChildren(...items);
    };

    const poblarFormulario = () => {
        const usuario = Auth.obtenerUsuario() || {};
        firstNameInput.value = usuario.first_name || '';
        lastNameInput.value = usuario.last_name || '';
        emailInput.value = usuario.email || '';
        phoneInput.value = usuario.phone || '';
        addressInput.value = usuario.address || '';
    };

    const cargarEstadisticasCliente = async () => {
        const rol = Auth.obtenerRolUsuario();
        if (rol.id !== 2) {
            clientStatsEl.hidden = true;
            return;
        }

        clientStatsEl.hidden = false;
        const [resOrders, resFavs, resTickets] = await Promise.all([
            API.get('/orders/my-orders').catch(() => null),
            API.get('/favorites').catch(() => null),
            API.get('/tickets').catch(() => null)
        ]);

        ordersCountEl.textContent = String(Array.isArray(resOrders?.data) ? resOrders.data.length : 0);
        favoritesCountEl.textContent = String(Array.isArray(resFavs?.data) ? resFavs.data.length : 0);
        ticketsCountEl.textContent = String(Array.isArray(resTickets?.data) ? resTickets.data.length : 0);
    };

    const cargarPerfil = async () => {
        limpiarBanner(feedbackEl);

        try {
            const res = await API.get('/auth/perfil');
            datosTokenServidor = res?.datosUsuarioDelToken || null;
        } catch (error) {
            if (error.status === 401) {
                return;
            }
            mostrarBanner(
                feedbackEl,
                'Mostrando datos guardados en sesión local (no se pudo verificar /auth/perfil con el servidor).',
                'info'
            );
        }

        renderizarResumenCuenta();
        poblarFormulario();
        await cargarEstadisticasCliente();
    };

    const abrirModalPerfil = (botonOrigen = null) => {
        if (!profileModalBackdrop || !profileModal) return;
        ultimoElementoEnfocado = botonOrigen || document.activeElement;
        poblarFormulario();
        limpiarBanner(formFeedbackEl);
        [
            [firstNameInput, firstNameError],
            [lastNameInput, lastNameError],
            [phoneInput, phoneError],
            [addressInput, addressError]
        ].forEach(([i, e]) => marcarErrorCampo(i, e, ''));
        profileModalBackdrop.hidden = false;
        document.body.classList.add('modal-open');
        profileModal.focus();
    };

    const cerrarModalPerfil = () => {
        if (!profileModalBackdrop || profileModalBackdrop.hidden) return;
        profileModalBackdrop.hidden = true;
        document.body.classList.remove('modal-open');
        if (ultimoElementoEnfocado && typeof ultimoElementoEnfocado.focus === 'function') {
            ultimoElementoEnfocado.focus();
        }
        ultimoElementoEnfocado = null;
    };

    // Limpiar errores al escribir
    [
        [firstNameInput, firstNameError],
        [lastNameInput, lastNameError],
        [phoneInput, phoneError],
        [addressInput, addressError]
    ].forEach(([input, errorEl]) => {
        input.addEventListener('input', () => {
            marcarErrorCampo(input, errorEl, '');
            limpiarBanner(formFeedbackEl);
        });
    });

    profileForm.addEventListener('submit', (event) => {
        event.preventDefault();
        limpiarBanner(formFeedbackEl);

        const first_name = firstNameInput.value.trim();
        const last_name = lastNameInput.value.trim();
        const phone = phoneInput.value.trim();
        const address = addressInput.value.trim();

        const okFirst = marcarErrorCampo(
            firstNameInput,
            firstNameError,
            first_name.length >= 2 ? '' : 'Ingresa tu nombre (mínimo 2 caracteres).'
        );
        const okLast = marcarErrorCampo(
            lastNameInput,
            lastNameError,
            last_name.length >= 2 ? '' : 'Ingresa tu apellido (mínimo 2 caracteres).'
        );

        let phoneMsg = '';
        if (phone) {
            const digitos = phone.replace(/\D/g, '');
            if (digitos.length < 10 || digitos.length > 15) {
                phoneMsg = 'Si agregas teléfono, ingresa entre 10 y 15 dígitos.';
            }
        }
        const okPhone = marcarErrorCampo(phoneInput, phoneError, phoneMsg);

        const okAddress = marcarErrorCampo(
            addressInput,
            addressError,
            address.length <= 200 ? '' : 'La dirección no debe superar los 200 caracteres.'
        );

        if (!okFirst || !okLast || !okPhone || !okAddress) {
            mostrarBanner(formFeedbackEl, 'Revisa los campos marcados antes de guardar.', 'error');
            return;
        }

        const tokenActual = Auth.obtenerToken();
        if (!tokenActual) {
            window.location.replace(Auth.resolverRutaVista('login.html?redirect=profile.html'));
            return;
        }

        saveProfileBtn.disabled = true;
        saveProfileBtn.textContent = 'Guardando...';

        try {
            const usuarioPrevio = Auth.obtenerUsuario() || {};
            const usuarioActualizado = {
                ...usuarioPrevio,
                first_name,
                last_name,
                phone,
                address
            };

            // Actualiza localStorage y dispara storemx:session-changed para sincronizar el navbar
            Auth.guardarSesion(tokenActual, usuarioActualizado);
            renderizarResumenCuenta();
            cerrarModalPerfil();

            mostrarBanner(
                feedbackEl,
                'Tus datos de perfil se actualizaron en tu sesión activa.',
                'success'
            );
            notificar('Perfil actualizado correctamente.', 'success');
        } catch (error) {
            mostrarBanner(formFeedbackEl, error.message || 'No se pudieron guardar los cambios.', 'error');
            notificar('Error al actualizar perfil.', 'error');
        } finally {
            saveProfileBtn.disabled = false;
            saveProfileBtn.textContent = 'Guardar cambios';
        }
    });

    if (openProfileModalBtn) {
        openProfileModalBtn.addEventListener('click', () => abrirModalPerfil(openProfileModalBtn));
    }
    if (profileModalCloseBtn) {
        profileModalCloseBtn.addEventListener('click', cerrarModalPerfil);
    }
    if (cancelProfileModalBtn) {
        cancelProfileModalBtn.addEventListener('click', cerrarModalPerfil);
    }
    if (profileModalBackdrop) {
        profileModalBackdrop.addEventListener('click', (event) => {
            if (event.target === profileModalBackdrop) cerrarModalPerfil();
        });
    }
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && profileModalBackdrop && !profileModalBackdrop.hidden) {
            cerrarModalPerfil();
        }
    });

    logoutBtn.addEventListener('click', () => {
        Auth.cerrarSesion();
    });

    window.addEventListener('storemx:session-changed', () => {
        if (!Auth.estaAutenticado()) {
            window.location.replace(Auth.resolverRutaVista('login.html?redirect=profile.html'));
        } else {
            renderizarResumenCuenta();
        }
    });

    cargarPerfil();
});
