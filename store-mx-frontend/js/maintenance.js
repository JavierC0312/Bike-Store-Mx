// Bike Store MX-frontend/js/maintenance.js
// Lógica del Panel Técnico de Mantenimiento (role_id === 5): salud del sistema, latencia BD, APIs y logs.

document.addEventListener('DOMContentLoaded', () => {
    'use strict';

    const Auth = window.StoreMX?.Auth;
    const API = window.StoreMX?.API;
    const UI = window.StoreMX?.UI;

    if (!Auth || !API) return;

    // Protección de ruta: solo técnicos autenticados (role_id === 5)
    if (!Auth.estaAutenticado()) {
        window.location.replace(Auth.resolverRutaVista('login.html?redirect=maintenance.html'));
        return;
    }
    if (Auth.obtenerRolUsuario().id !== 5) {
        window.location.replace(Auth.resolverRutaVista('index.html'));
        return;
    }

    const lastUpdatedEl = document.getElementById('maintenance-last-updated');
    const refreshAllBtn = document.getElementById('btn-refresh-all');
    const maintenanceFeedbackEl = document.getElementById('maintenance-feedback');

    const healthServerEl = document.getElementById('health-server');
    const healthDbStatusEl = document.getElementById('health-db-status');
    const healthDbLatencyEl = document.getElementById('health-db-latency');
    const healthRamEl = document.getElementById('health-ram');
    const healthUptimeEl = document.getElementById('health-uptime');

    const modulesTableBody = document.getElementById('modules-table-body');

    const logSearchInput = document.getElementById('log-search');
    const logActionFilter = document.getElementById('log-action-filter');
    const refreshLogsBtn = document.getElementById('btn-refresh-logs');
    const clearLogFiltersBtn = document.getElementById('btn-clear-log-filters');
    const exportDiagnosticsBtn = document.getElementById('btn-export-diagnostics');
    const logsCountEl = document.getElementById('logs-count');
    const logsFeedbackEl = document.getElementById('logs-feedback');
    const logsLoadingEl = document.getElementById('logs-loading');
    const logsEmptyEl = document.getElementById('logs-empty');
    const logsTableWrap = document.getElementById('logs-table-wrap');
    const logsTableBody = document.getElementById('logs-table-body');

    let logs = [];
    let modulosRecientes = [];
    let saludReciente = null;
    let refrescoEnCurso = false;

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

    const formatearFecha = (fechaIso) => {
        if (!fechaIso) return '—';
        const fecha = new Date(fechaIso);
        if (Number.isNaN(fecha.getTime())) return '—';
        return fecha.toLocaleDateString('es-MX', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        });
    };

    const formatearUptime = (segundos) => {
        const total = Math.max(0, Number(segundos) || 0);
        const horas = Math.floor(total / 3600);
        const minutos = Math.floor((total % 3600) / 60);
        const segs = total % 60;
        if (horas > 0) return `${horas}h ${minutos}m ${segs}s`;
        if (minutos > 0) return `${minutos}m ${segs}s`;
        return `${segs}s`;
    };

    const formatearUsuarioLog = (userId) => {
        if (!userId) return { texto: 'Sistema', completo: 'Sistema interno' };
        const str = String(userId).trim();
        return {
            texto: str.length > 10 ? `Usuario #${str.slice(0, 8)}` : `Usuario #${str}`,
            completo: str
        };
    };

    const formatearDetalles = (details) => {
        if (details === null || details === undefined || details === '') return '—';
        if (typeof details === 'string') return details;
        if (typeof details === 'object' && !Array.isArray(details)) {
            const etiquetas = {
                email: 'Correo',
                role_id: 'Rol',
                new_role: 'Nuevo rol',
                latency_ms: 'Latencia',
                fields: 'Campos',
                target: 'Objetivo'
            };
            const pares = Object.entries(details).map(([k, v]) => {
                const clave = etiquetas[k] || k;
                let valorStr = Array.isArray(v) ? v.join(', ') : String(v ?? '');
                if (k === 'latency_ms') valorStr = `${valorStr} ms`;
                if (k === 'target' && valorStr.length > 12) valorStr = `${valorStr.slice(0, 8)}...`;
                return `${clave}: ${valorStr}`;
            });
            if (pares.length > 0) return pares.join(' · ');
        }
        try {
            return JSON.stringify(details);
        } catch {
            return String(details);
        }
    };

    const medirEndpoint = async (nombre, endpoint, opciones = {}) => {
        const inicio = performance.now();
        try {
            const data = await API.get(endpoint, opciones);
            const duracion = Math.round(performance.now() - inicio);
            return { nombre, endpoint, ok: true, duracion, data, error: null };
        } catch (error) {
            const duracion = Math.round(performance.now() - inicio);
            return {
                nombre,
                endpoint,
                ok: false,
                duracion,
                data: null,
                error: error.message || 'Sin respuesta'
            };
        }
    };

    const limpiarSkeletonsSalud = () => {
        [healthServerEl, healthDbStatusEl, healthDbLatencyEl, healthRamEl, healthUptimeEl].forEach((el) => {
            if (el) el.classList.remove('skeleton', 'skeleton-kpi');
        });
    };

    const renderizarSalud = (resultadoHealth) => {
        limpiarSkeletonsSalud();
        if (!resultadoHealth.ok || !resultadoHealth.data?.data) {
            healthServerEl.textContent = 'Sin conexión';
            healthDbStatusEl.textContent = 'No disponible';
            healthDbLatencyEl.textContent = '—';
            healthRamEl.textContent = '—';
            healthUptimeEl.textContent = '—';
            mostrarBanner(
                maintenanceFeedbackEl,
                resultadoHealth.error || 'No se pudo obtener el diagnóstico del servidor.',
                'error'
            );
            return;
        }

        const datos = resultadoHealth.data.data;
        healthServerEl.textContent = datos.servidor || 'Activo';
        healthDbStatusEl.textContent = datos.estado_base_de_datos || 'Desconocido';
        healthDbLatencyEl.textContent = datos.latencia_bd_ms !== undefined
            ? `${datos.latencia_bd_ms} ms`
            : '—';
        healthRamEl.textContent = datos.memoria_ram_usada_mb !== undefined
            ? `${datos.memoria_ram_usada_mb} MB`
            : '—';
        healthUptimeEl.textContent = datos.tiempo_encendido_segundos !== undefined
            ? formatearUptime(datos.tiempo_encendido_segundos)
            : '—';
    };

    const renderizarModulos = (resultados) => {
        const fragmento = document.createDocumentFragment();

        resultados.forEach((res) => {
            const tr = document.createElement('tr');

            const tdNombre = document.createElement('td');
            tdNombre.textContent = res.nombre;

            const tdEndpoint = document.createElement('td');
            const code = document.createElement('code');
            code.textContent = `/api/v1${res.endpoint}`;
            tdEndpoint.appendChild(code);

            const tdEstado = document.createElement('td');
            const badge = document.createElement('span');
            badge.className = `order-status-badge ${res.ok ? 'ticket-status-abierto' : 'order-status-cancelado'}`;
            badge.textContent = res.ok ? 'Operativo' : `Error (${res.error})`;
            tdEstado.appendChild(badge);

            const tdTiempo = document.createElement('td');
            tdTiempo.textContent = `${res.duracion} ms`;

            tr.append(tdNombre, tdEndpoint, tdEstado, tdTiempo);
            fragmento.appendChild(tr);
        });

        modulesTableBody.replaceChildren(fragmento);
    };

    const sincronizarFiltroAcciones = () => {
        const seleccionPrevia = logActionFilter.value;
        const opcionBase = document.createElement('option');
        opcionBase.value = '';
        opcionBase.textContent = 'Todas las acciones';

        const accionesUnicas = Array.from(
            new Set(logs.map((l) => l.action).filter(Boolean))
        ).sort();

        const opciones = [opcionBase];
        accionesUnicas.forEach((accion) => {
            const opt = document.createElement('option');
            opt.value = accion;
            opt.textContent = accion;
            opciones.push(opt);
        });

        logActionFilter.replaceChildren(...opciones);
        if (accionesUnicas.includes(seleccionPrevia)) {
            logActionFilter.value = seleccionPrevia;
        }
    };

    const renderizarLogs = () => {
        const termino = normalizarTexto(logSearchInput.value);
        const accionFiltro = logActionFilter.value;

        const filtrados = logs.filter((log) => {
            if (accionFiltro && log.action !== accionFiltro) return false;

            if (termino) {
                const texto = normalizarTexto(
                    `${log.action || ''} ${log.user_id || ''} ${log.ip_address || ''} ${formatearDetalles(log.details)}`
                );
                if (!texto.includes(termino)) return false;
            }
            return true;
        });

        logsCountEl.textContent = `Mostrando ${filtrados.length} de ${logs.length} registros`;

        if (filtrados.length === 0) {
            logsEmptyEl.hidden = false;
            logsTableWrap.hidden = true;
            logsTableBody.replaceChildren();
            return;
        }

        logsEmptyEl.hidden = true;
        logsTableWrap.hidden = false;

        const fragmento = document.createDocumentFragment();
        filtrados.forEach((log) => {
            const tr = document.createElement('tr');

            const tdFecha = document.createElement('td');
            tdFecha.textContent = formatearFecha(log.created_at);

            const tdAccion = document.createElement('td');
            const badge = document.createElement('span');
            badge.className = 'order-status-badge ticket-status-respondido';
            badge.textContent = log.action || 'EVENTO';
            tdAccion.appendChild(badge);

            const tdUsuario = document.createElement('td');
            const infoUsuario = formatearUsuarioLog(log.user_id);
            tdUsuario.textContent = infoUsuario.texto;
            tdUsuario.title = infoUsuario.completo;

            const tdIp = document.createElement('td');
            tdIp.textContent = log.ip_address || '—';

            const tdDetalles = document.createElement('td');
            const divDetalles = document.createElement('div');
            divDetalles.className = 'log-details';
            divDetalles.textContent = formatearDetalles(log.details);
            tdDetalles.appendChild(divDetalles);

            tr.append(tdFecha, tdAccion, tdUsuario, tdIp, tdDetalles);
            fragmento.appendChild(tr);
        });

        logsTableBody.replaceChildren(fragmento);
    };

    const cargarSoloLogs = async () => {
        logsLoadingEl.hidden = false;
        logsEmptyEl.hidden = true;
        logsTableWrap.hidden = true;
        limpiarBanner(logsFeedbackEl);

        const res = await medirEndpoint('Logs del sistema', '/admin/logs');
        logsLoadingEl.hidden = true;

        if (!res.ok) {
            logs = [];
            logsCountEl.textContent = 'No se pudieron cargar los logs';
            mostrarBanner(logsFeedbackEl, res.error || 'Error al consultar registros del sistema.', 'error');
            return res;
        }

        logs = Array.isArray(res.data?.data) ? res.data.data : [];
        sincronizarFiltroAcciones();
        renderizarLogs();
        window.StoreMX?.Charts?.renderizarMantenimiento(modulosRecientes, saludReciente, logs);
        return res;
    };

    const ejecutarDiagnosticoCompleto = async (mostrarToast = false) => {
        if (refrescoEnCurso) return;
        refrescoEnCurso = true;
        refreshAllBtn.disabled = true;
        refreshAllBtn.textContent = 'Actualizando...';
        if (exportDiagnosticsBtn) exportDiagnosticsBtn.disabled = true;
        limpiarBanner(maintenanceFeedbackEl);

        logsLoadingEl.hidden = false;
        logsEmptyEl.hidden = true;
        logsTableWrap.hidden = true;
        limpiarBanner(logsFeedbackEl);

        try {
            const [resApiHealth, resAdminHealth, resLogs, resProducts, resBlog] = await Promise.all([
                medirEndpoint('Salud general API', '/health', { conAuth: false }),
                medirEndpoint('Diagnóstico y Base de Datos', '/admin/health'),
                medirEndpoint('Logs del sistema', '/admin/logs'),
                medirEndpoint('Catálogo de productos', '/products', { conAuth: false }),
                medirEndpoint('Blog comunitario', '/blog', { conAuth: false })
            ]);

            const modulosResultados = [resApiHealth, resAdminHealth, resLogs, resProducts, resBlog];
            modulosRecientes = modulosResultados;
            saludReciente = resAdminHealth.ok ? resAdminHealth.data?.data : null;
            renderizarSalud(resAdminHealth);
            renderizarModulos(modulosResultados);

            logsLoadingEl.hidden = true;
            if (resLogs.ok) {
                logs = Array.isArray(resLogs.data?.data) ? resLogs.data.data : [];
                sincronizarFiltroAcciones();
                renderizarLogs();
            } else {
                logs = [];
                logsCountEl.textContent = 'No se pudieron cargar los logs';
                mostrarBanner(logsFeedbackEl, resLogs.error || 'Error al consultar registros del sistema.', 'error');
            }

            window.StoreMX?.Charts?.renderizarMantenimiento(
                modulosResultados,
                resAdminHealth.ok ? resAdminHealth.data?.data : null,
                logs
            );

            lastUpdatedEl.textContent = `Última actualización: ${formatearFecha(new Date().toISOString())}`;

            if (mostrarToast) {
                notificar('Diagnóstico del sistema actualizado.', 'success');
            }
        } finally {
            refrescoEnCurso = false;
            refreshAllBtn.disabled = false;
            refreshAllBtn.textContent = 'Refrescar diagnóstico';
            if (exportDiagnosticsBtn) {
                exportDiagnosticsBtn.disabled = modulosRecientes.length === 0 && !saludReciente;
            }
        }
    };

    refreshAllBtn.addEventListener('click', () => ejecutarDiagnosticoCompleto(true));
    refreshLogsBtn.addEventListener('click', async () => {
        refreshLogsBtn.disabled = true;
        const res = await cargarSoloLogs();
        refreshLogsBtn.disabled = false;
        if (res.ok) {
            notificar('Registros del sistema actualizados.', 'success');
        } else {
            notificar(res.error || 'No se pudieron recargar los logs.', 'error');
        }
    });

    logSearchInput.addEventListener('input', renderizarLogs);
    logActionFilter.addEventListener('change', renderizarLogs);

    if (clearLogFiltersBtn) {
        clearLogFiltersBtn.addEventListener('click', () => {
            logSearchInput.value = '';
            logActionFilter.value = '';
            renderizarLogs();
            notificar('Filtros de logs restablecidos.', 'info');
        });
    }

    if (exportDiagnosticsBtn) {
        exportDiagnosticsBtn.addEventListener('click', () => {
            const reporte = {
                generado_en: new Date().toISOString(),
                salud_sistema: saludReciente,
                modulos: modulosRecientes.map((m) => ({
                    nombre: m.nombre,
                    endpoint: m.endpoint,
                    ok: m.ok,
                    latencia_ms: Number(m.duracion) || 0,
                    error: m.error || null
                })),
                total_logs: logs.length,
                logs
            };
            const blob = new Blob([JSON.stringify(reporte, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const enlace = document.createElement('a');
            enlace.href = url;
            enlace.download = `diagnostico-bike-store-mx-${new Date().toISOString().slice(0, 10)}.json`;
            document.body.appendChild(enlace);
            enlace.click();
            enlace.remove();
            URL.revokeObjectURL(url);
            notificar('Reporte de diagnóstico exportado en JSON.', 'success');
        });
    }

    window.addEventListener('storemx:session-changed', (event) => {
        if (event?.detail?.redirigiendo) return;
        if (!Auth.estaAutenticado()) {
            window.location.replace(Auth.resolverRutaVista('login.html?redirect=maintenance.html'));
        } else if (Auth.obtenerRolUsuario().id !== 5) {
            window.location.replace(Auth.resolverRutaVista('index.html'));
        }
    });

    ejecutarDiagnosticoCompleto(false);
});
