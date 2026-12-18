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
    const statItems = [
        {
            label: document.getElementById('profile-stat-label-1'),
            value: document.getElementById('profile-stat-value-1')
        },
        {
            label: document.getElementById('profile-stat-label-2'),
            value: document.getElementById('profile-stat-value-2')
        },
        {
            label: document.getElementById('profile-stat-label-3'),
            value: document.getElementById('profile-stat-value-3')
        }
    ];
    const statsContextEl = document.getElementById('profile-stats-context');
    const statsContextTextEl = document.getElementById('profile-stats-context-text');
    const statsContextLinkEl = document.getElementById('profile-stats-context-link');

    const roleBadgeEl = document.getElementById('profile-role-badge');
    const detailsGridEl = document.getElementById('profile-details-grid');
    const openProfileModalBtn = document.getElementById('btn-open-profile-modal');
    const openPasswordModalBtn = document.getElementById('btn-open-password-modal');
    const primaryLinkEl = document.getElementById('profile-primary-link');
    const logoutBtn = document.getElementById('btn-profile-logout');

    const profileModalBackdrop = document.getElementById('profile-edit-modal-backdrop');
    const profileModal = document.getElementById('profile-edit-modal');
    const profileModalCloseBtn = document.getElementById('profile-edit-modal-close');
    const cancelProfileModalBtn = document.getElementById('btn-cancel-profile-modal');

    const passwordModalBackdrop = document.getElementById('profile-password-modal-backdrop');
    const passwordModal = document.getElementById('profile-password-modal');
    const passwordModalCloseBtn = document.getElementById('profile-password-modal-close');
    const cancelPasswordModalBtn = document.getElementById('btn-cancel-password-modal');
    const passwordForm = document.getElementById('profile-password-form');
    const passwordFeedbackEl = document.getElementById('profile-password-feedback');
    const currentPassInput = document.getElementById('profile-current-password');
    const currentPassError = document.getElementById('profile-current-password-error');
    const newPassInput = document.getElementById('profile-new-password');
    const newPassError = document.getElementById('profile-new-password-error');
    const confirmPassInput = document.getElementById('profile-confirm-password');
    const confirmPassError = document.getElementById('profile-confirm-password-error');
    const savePasswordBtn = document.getElementById('btn-save-password');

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

    const PREFIJO_PREFS_PERFIL = 'storemx_profile_prefs_';
    let datosServidor = null;
    let ultimoElementoEnfocado = null;

    const formatearFechaCuenta = (fechaIso) => {
        if (!fechaIso) return 'Cuenta activa';
        const fecha = new Date(fechaIso);
        if (Number.isNaN(fecha.getTime())) return 'Cuenta activa';
        return fecha.toLocaleDateString('es-MX', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    };

    const obtenerClavePrefs = (usuario) => {
        const uid = usuario?.id || datosServidor?.id || usuario?.email;
        return uid ? `${PREFIJO_PREFS_PERFIL}${uid}` : null;
    };

    const leerPreferenciasContacto = (usuario) => {
        const clave = obtenerClavePrefs(usuario);
        if (!clave) return { phone: '', address: '' };
        try {
            const raw = localStorage.getItem(clave);
            const parsed = raw ? JSON.parse(raw) : {};
            return {
                phone: typeof parsed.phone === 'string' ? parsed.phone : '',
                address: typeof parsed.address === 'string' ? parsed.address : ''
            };
        } catch {
            return { phone: '', address: '' };
        }
    };

    const guardarPreferenciasContacto = (usuario, { phone, address }) => {
        const clave = obtenerClavePrefs(usuario);
        if (!clave) return;
        try {
            localStorage.setItem(clave, JSON.stringify({ phone: phone || '', address: address || '' }));
        } catch {
            // Ignorar si localStorage no está disponible
        }
    };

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
        const prefs = leerPreferenciasContacto(usuario);
        const rol = Auth.obtenerRolUsuario(usuario);
        const nombreCompleto = [usuario.first_name, usuario.last_name].filter(Boolean).join(' ').trim() || 'Sin nombre';
        const telefono = usuario.phone || prefs.phone || '';
        const direccion = usuario.address || prefs.address || '';

        roleBadgeEl.textContent = rol.etiqueta;

        const destino = RUTAS_POR_ROL[rol.id] || { archivo: 'catalog.html', etiqueta: 'Ir al catálogo' };
        primaryLinkEl.href = Auth.resolverRutaVista(destino.archivo);
        primaryLinkEl.textContent = destino.etiqueta;

        const items = [
            crearDetalle('Nombre completo', nombreCompleto),
            crearDetalle('Correo electrónico', usuario.email || 'No disponible'),
            crearDetalle('Tipo de cuenta', rol.etiqueta),
            crearDetalle('Miembro desde', formatearFechaCuenta(usuario.created_at || datosServidor?.created_at)),
            crearDetalle('Teléfono de contacto (este navegador)', telefono || 'No registrado'),
            crearDetalle('Dirección de referencia (este navegador)', direccion || 'No registrada')
        ];

        detailsGridEl.replaceChildren(...items);
    };

    const poblarFormulario = () => {
        const usuario = Auth.obtenerUsuario() || {};
        const prefs = leerPreferenciasContacto(usuario);
        firstNameInput.value = usuario.first_name || '';
        lastNameInput.value = usuario.last_name || '';
        emailInput.value = usuario.email || '';
        phoneInput.value = usuario.phone || prefs.phone || '';
        addressInput.value = usuario.address || prefs.address || '';
    };

    const aplicarTarjetaKpi = (idx, etiqueta, valor, { compacto = false } = {}) => {
        const slot = statItems[idx];
        if (!slot) return;
        if (slot.label) slot.label.textContent = etiqueta;
        if (slot.value) {
            slot.value.classList.remove('skeleton', 'skeleton-kpi');
            slot.value.classList.toggle('stat-value-sm', Boolean(compacto));
            slot.value.textContent = valor;
        }
    };

    const prepararSkeletonKpis = (etiquetas = ['Resumen', 'Actividad', 'Estado']) => {
        if (clientStatsEl) clientStatsEl.hidden = false;
        statItems.forEach((slot, idx) => {
            if (slot.label) slot.label.textContent = etiquetas[idx] || 'Resumen';
            if (slot.value) {
                slot.value.classList.remove('stat-value-sm');
                slot.value.classList.add('skeleton-kpi');
                slot.value.textContent = '—';
            }
        });
        if (statsContextEl) statsContextEl.hidden = true;
    };

    const mostrarContextoKpis = (texto, enlaceTexto, archivoDestino) => {
        if (!statsContextEl || !statsContextTextEl || !statsContextLinkEl) return;
        statsContextTextEl.textContent = texto;
        statsContextLinkEl.textContent = enlaceTexto;
        statsContextLinkEl.href = Auth.resolverRutaVista(archivoDestino);
        statsContextEl.hidden = false;
    };

    const cargarEstadisticasPorRol = async () => {
        const usuario = Auth.obtenerUsuario() || {};
        const rol = Auth.obtenerRolUsuario(usuario);

        if (rol.id === 2) {
            prepararSkeletonKpis(['Pedidos realizados', 'Productos favoritos', 'Tickets de soporte']);
            const [resOrders, resFavs, resTickets] = await Promise.all([
                API.get('/orders/my-orders').catch(() => null),
                API.get('/favorites').catch(() => null),
                API.get('/tickets').catch(() => null)
            ]);

            aplicarTarjetaKpi(
                0,
                'Pedidos realizados',
                Array.isArray(resOrders?.data) ? String(resOrders.data.length) : '—'
            );
            aplicarTarjetaKpi(
                1,
                'Productos favoritos',
                Array.isArray(resFavs?.data) ? String(resFavs.data.length) : '—'
            );
            aplicarTarjetaKpi(
                2,
                'Tickets de soporte',
                Array.isArray(resTickets?.data) ? String(resTickets.data.length) : '—'
            );
            mostrarContextoKpis('Actividad de tu cuenta de cliente.', 'Ver mis pedidos', 'orders.html');
            return;
        }

        if (rol.id === 3) {
            prepararSkeletonKpis(['Tickets abiertos', 'Pedidos registrados', 'Publicaciones en blog']);
            const [resTickets, resOrders, resBlogManage] = await Promise.all([
                API.get('/tickets').catch(() => null),
                API.get('/orders').catch(() => null),
                API.get('/blog/manage').catch(() => API.get('/blog', { conAuth: false }).catch(() => null))
            ]);

            const ticketsLista = Array.isArray(resTickets?.data) ? resTickets.data : null;
            const ticketsAbiertos = ticketsLista
                ? ticketsLista.filter((t) => String(t?.status || '').toLowerCase().trim() === 'abierto').length
                : null;

            const pedidosLista = Array.isArray(resOrders?.data) ? resOrders.data : null;

            let totalBlogTexto = '—';
            if (Array.isArray(resBlogManage?.data)) {
                const tieneAuthorId = resBlogManage.data.some((p) => p?.author_id !== undefined && p?.author_id !== null);
                const propios = tieneAuthorId && usuario?.id
                    ? resBlogManage.data.filter((p) => String(p?.author_id) === String(usuario.id))
                    : resBlogManage.data;
                totalBlogTexto = String(propios.length);
            }

            aplicarTarjetaKpi(0, 'Tickets abiertos', ticketsAbiertos !== null ? String(ticketsAbiertos) : '—');
            aplicarTarjetaKpi(1, 'Pedidos registrados', pedidosLista ? String(pedidosLista.length) : '—');
            aplicarTarjetaKpi(2, 'Publicaciones en blog', totalBlogTexto);
            mostrarContextoKpis('Resumen operativo de tu gestión comercial.', 'Abrir Panel Vendedor', 'seller.html');
            return;
        }

        if (rol.id === 4) {
            prepararSkeletonKpis(['Usuarios registrados', 'Productos en catálogo', 'Publicaciones aprobadas']);
            const [resUsers, resProducts, resBlog] = await Promise.all([
                API.get('/admin/users').catch(() => null),
                API.get('/products', { conAuth: false }).catch(() => null),
                API.get('/blog/manage').catch(() => null)
            ]);

            const aprobadas = Array.isArray(resBlog?.data)
                ? resBlog.data.filter((p) => Boolean(p?.is_approved)).length
                : null;

            aplicarTarjetaKpi(
                0,
                'Usuarios registrados',
                Array.isArray(resUsers?.data) ? String(resUsers.data.length) : '—'
            );
            aplicarTarjetaKpi(
                1,
                'Productos en catálogo',
                Array.isArray(resProducts?.data) ? String(resProducts.data.length) : '—'
            );
            aplicarTarjetaKpi(
                2,
                'Publicaciones aprobadas',
                aprobadas !== null ? String(aprobadas) : '—'
            );
            mostrarContextoKpis('Resumen general de administración de Bike Store MX.', 'Abrir Panel Admin', 'admin.html');
            return;
        }

        if (rol.id === 5) {
            prepararSkeletonKpis(['Estado de base de datos', 'Latencia BD', 'Registros de auditoría']);
            const [resHealth, resLogs] = await Promise.all([
                API.get('/admin/health').catch(() => null),
                API.get('/admin/logs').catch(() => null)
            ]);

            const datosSalud = resHealth?.data || resHealth || null;
            const estadoBd = datosSalud?.estado_base_de_datos || '—';
            const latenciaBd = datosSalud?.latencia_bd_ms !== undefined && datosSalud?.latencia_bd_ms !== null
                ? `${datosSalud.latencia_bd_ms} ms`
                : '—';

            aplicarTarjetaKpi(0, 'Estado de base de datos', estadoBd, { compacto: String(estadoBd).length > 10 });
            aplicarTarjetaKpi(1, 'Latencia BD', latenciaBd, { compacto: latenciaBd.length > 8 });
            aplicarTarjetaKpi(
                2,
                'Registros de auditoría',
                Array.isArray(resLogs?.data) ? String(resLogs.data.length) : '—'
            );
            mostrarContextoKpis('Indicadores de salud y auditoría del sistema.', 'Abrir Panel Técnico', 'maintenance.html');
            return;
        }

        aplicarTarjetaKpi(0, 'Estado de cuenta', 'Activa', { compacto: true });
        aplicarTarjetaKpi(1, 'Nivel de acceso', rol.etiqueta || 'Usuario', { compacto: true });
        aplicarTarjetaKpi(2, 'Actividad', '—');
        if (statsContextEl) statsContextEl.hidden = true;
    };

    const cargarPerfil = async () => {
        limpiarBanner(feedbackEl);

        try {
            const res = await API.get('/auth/perfil');
            datosServidor = res?.data || res?.datosUsuarioDelToken || null;
            if (res?.data && typeof res.data === 'object') {
                const tokenActual = Auth.obtenerToken();
                const usuarioPrevio = Auth.obtenerUsuario() || {};
                const prefs = leerPreferenciasContacto(res.data);
                if (tokenActual) {
                    Auth.guardarSesion(tokenActual, {
                        ...usuarioPrevio,
                        ...res.data,
                        phone: usuarioPrevio.phone || prefs.phone || '',
                        address: usuarioPrevio.address || prefs.address || ''
                    });
                }
            }
        } catch (error) {
            if (error.status === 401) {
                return;
            }
            mostrarBanner(
                feedbackEl,
                'Mostrando datos guardados localmente (no se pudo sincronizar con el servidor).',
                'info'
            );
        }

        renderizarResumenCuenta();
        poblarFormulario();
        await cargarEstadisticasPorRol();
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

    const cerrarModalPassword = () => {
        if (!passwordModalBackdrop || passwordModalBackdrop.hidden) return;
        passwordModalBackdrop.hidden = true;
        document.body.classList.remove('modal-open');
        if (ultimoElementoEnfocado && typeof ultimoElementoEnfocado.focus === 'function') {
            ultimoElementoEnfocado.focus();
        }
        ultimoElementoEnfocado = null;
    };

    const abrirModalPassword = (botonOrigen = null) => {
        if (!passwordModalBackdrop || !passwordModal) return;
        ultimoElementoEnfocado = botonOrigen || document.activeElement;
        if (passwordForm) passwordForm.reset();
        limpiarBanner(passwordFeedbackEl);
        [
            [currentPassInput, currentPassError],
            [newPassInput, newPassError],
            [confirmPassInput, confirmPassError]
        ].forEach(([i, e]) => marcarErrorCampo(i, e, ''));
        passwordModalBackdrop.hidden = false;
        document.body.classList.add('modal-open');
        passwordModal.focus();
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

    [
        [currentPassInput, currentPassError],
        [newPassInput, newPassError],
        [confirmPassInput, confirmPassError]
    ].forEach(([input, errorEl]) => {
        if (!input) return;
        input.addEventListener('input', () => {
            marcarErrorCampo(input, errorEl, '');
            limpiarBanner(passwordFeedbackEl);
        });
    });

    profileForm.addEventListener('submit', async (event) => {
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
            const res = await API.put('/auth/perfil', { first_name, last_name });
            const usuarioPrevio = Auth.obtenerUsuario() || {};
            const usuarioServidor = res?.data && typeof res.data === 'object' ? res.data : {};
            const usuarioActualizado = {
                ...usuarioPrevio,
                ...usuarioServidor,
                first_name: usuarioServidor.first_name || first_name,
                last_name: usuarioServidor.last_name || last_name,
                phone,
                address
            };

            guardarPreferenciasContacto(usuarioActualizado, { phone, address });
            Auth.guardarSesion(tokenActual, usuarioActualizado);
            renderizarResumenCuenta();
            cerrarModalPerfil();

            mostrarBanner(
                feedbackEl,
                res?.message || 'Tus datos de perfil se guardaron correctamente.',
                'success'
            );
            notificar('Perfil actualizado correctamente.', 'success');
        } catch (error) {
            mostrarBanner(formFeedbackEl, error.message || 'No se pudieron guardar los cambios.', 'error');
            notificar(error.message || 'Error al actualizar perfil.', 'error');
        } finally {
            saveProfileBtn.disabled = false;
            saveProfileBtn.textContent = 'Guardar cambios';
        }
    });

    if (passwordForm) {
        passwordForm.addEventListener('submit', async (event) => {
            event.preventDefault();
            limpiarBanner(passwordFeedbackEl);

            const currentPassword = currentPassInput.value;
            const newPassword = newPassInput.value;
            const confirmPassword = confirmPassInput.value;

            const okCurr = marcarErrorCampo(
                currentPassInput,
                currentPassError,
                currentPassword ? '' : 'Ingresa tu contraseña actual.'
            );
            const okNew = marcarErrorCampo(
                newPassInput,
                newPassError,
                newPassword.length >= 6 ? '' : 'La nueva contraseña debe tener al menos 6 caracteres.'
            );
            const okConf = marcarErrorCampo(
                confirmPassInput,
                confirmPassError,
                confirmPassword === newPassword ? '' : 'Las contraseñas no coinciden.'
            );

            if (!okCurr || !okNew || !okConf) {
                mostrarBanner(passwordFeedbackEl, 'Revisa los campos marcados antes de continuar.', 'error');
                return;
            }

            savePasswordBtn.disabled = true;
            savePasswordBtn.textContent = 'Actualizando...';

            try {
                const res = await API.patch('/auth/password', {
                    currentPassword,
                    newPassword
                });
                cerrarModalPassword();
                mostrarBanner(
                    feedbackEl,
                    res?.message || 'Contraseña actualizada correctamente.',
                    'success'
                );
                notificar('Contraseña actualizada correctamente.', 'success');
            } catch (error) {
                mostrarBanner(
                    passwordFeedbackEl,
                    error.message || 'No se pudo actualizar la contraseña.',
                    'error'
                );
            } finally {
                savePasswordBtn.disabled = false;
                savePasswordBtn.textContent = 'Actualizar contraseña';
            }
        });
    }

    if (openProfileModalBtn) {
        openProfileModalBtn.addEventListener('click', () => abrirModalPerfil(openProfileModalBtn));
    }
    if (openPasswordModalBtn) {
        openPasswordModalBtn.addEventListener('click', () => abrirModalPassword(openPasswordModalBtn));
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
    if (passwordModalCloseBtn) {
        passwordModalCloseBtn.addEventListener('click', cerrarModalPassword);
    }
    if (cancelPasswordModalBtn) {
        cancelPasswordModalBtn.addEventListener('click', cerrarModalPassword);
    }
    if (passwordModalBackdrop) {
        passwordModalBackdrop.addEventListener('click', (event) => {
            if (event.target === passwordModalBackdrop) cerrarModalPassword();
        });
    }
    document.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape') return;
        if (passwordModalBackdrop && !passwordModalBackdrop.hidden) {
            cerrarModalPassword();
            return;
        }
        if (profileModalBackdrop && !profileModalBackdrop.hidden) {
            cerrarModalPerfil();
        }
    });

    logoutBtn.addEventListener('click', () => {
        Auth.cerrarSesion();
    });

    window.addEventListener('storemx:session-changed', (event) => {
        if (event?.detail?.redirigiendo) return;
        if (!Auth.estaAutenticado()) {
            window.location.replace(Auth.resolverRutaVista('login.html?redirect=profile.html'));
        } else {
            renderizarResumenCuenta();
        }
    });

    cargarPerfil();
});
