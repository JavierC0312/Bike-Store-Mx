// Bike Store MX-frontend/js/api.js
// Utilidades compartidas para consumo de API con JWT y gestión segura de sesión en localStorage.

(function (global) {
    'use strict';

    const API_BASE_URL = 'http://localhost:3000/api/v1';
    const CLAVE_TOKEN = 'token';
    const CLAVE_USUARIO = 'user';

    const ROLES_POR_ID = {
        1: { id: 1, clave: 'visitante', etiqueta: 'Visitante' },
        2: { id: 2, clave: 'cliente', etiqueta: 'Cliente' },
        3: { id: 3, clave: 'vendedor', etiqueta: 'Vendedor' },
        4: { id: 4, clave: 'admin', etiqueta: 'Administrador' },
        5: { id: 5, clave: 'tecnico', etiqueta: 'Técnico' }
    };

    const resolverRutaVista = (archivoVista) => {
        const rutaActual = global.location?.pathname || '';
        if (rutaActual.includes('/views/')) {
            return archivoVista;
        }
        return `views/${archivoVista}`;
    };

    const normalizarToken = (valor) => {
        if (!valor || typeof valor !== 'string') return null;
        const limpio = valor
            .trim()
            .replace(/^["']|["']$/g, '')
            .replace(/^Bearer\s+/i, '')
            .trim();
        return limpio || null;
    };

    const obtenerToken = () => {
        try {
            return normalizarToken(global.localStorage.getItem(CLAVE_TOKEN));
        } catch {
            return null;
        }
    };

    const obtenerUsuario = () => {
        try {
            const raw = global.localStorage.getItem(CLAVE_USUARIO);
            if (!raw) return null;

            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
                global.localStorage.removeItem(CLAVE_USUARIO);
                return null;
            }
            return parsed;
        } catch {
            try {
                global.localStorage.removeItem(CLAVE_USUARIO);
            } catch {
                // Ignorar si localStorage no está disponible
            }
            return null;
        }
    };

    const estaAutenticado = () => Boolean(obtenerToken());

    const obtenerRolUsuario = (usuario = obtenerUsuario()) => {
        if (!usuario) return ROLES_POR_ID[1];

        const roleId = Number(usuario.role_id);
        if (ROLES_POR_ID[roleId]) {
            return ROLES_POR_ID[roleId];
        }

        const nombreRol = usuario.roles?.name?.toLowerCase?.();
        const encontrado = Object.values(ROLES_POR_ID).find((rol) => rol.clave === nombreRol);
        return encontrado || ROLES_POR_ID[2];
    };

    const guardarSesion = (token, usuario) => {
        const tokenLimpio = normalizarToken(token);
        if (!tokenLimpio) {
            throw new Error('Token de autenticación inválido.');
        }
        global.localStorage.setItem(CLAVE_TOKEN, tokenLimpio);
        global.localStorage.setItem(CLAVE_USUARIO, JSON.stringify(usuario || {}));
        global.dispatchEvent(new CustomEvent('storemx:session-changed', {
            detail: { autenticado: true, usuario: usuario || {} }
        }));
    };

    const limpiarSesion = (opciones = {}) => {
        const { redirigiendo = false } = opciones;
        try {
            global.localStorage.removeItem(CLAVE_TOKEN);
            global.localStorage.removeItem(CLAVE_USUARIO);
        } catch {
            // Ignorar si localStorage no está disponible
        }
        global.dispatchEvent(new CustomEvent('storemx:session-changed', {
            detail: { autenticado: false, usuario: null, redirigiendo: Boolean(redirigiendo) }
        }));
    };

    const cerrarSesion = (opciones = {}) => {
        const {
            redirigir = true,
            destino = resolverRutaVista('login.html?sesion=cerrada')
        } = opciones;

        limpiarSesion({ redirigiendo: Boolean(redirigir) });

        if (redirigir) {
            global.location.replace(destino);
        }
    };

    const requerirAutenticacion = (rolesPermitidos = [], opciones = {}) => {
        const { redirigir = true } = opciones;
        const autenticado = estaAutenticado();
        const usuario = obtenerUsuario();
        const rol = obtenerRolUsuario(usuario);

        if (!autenticado) {
            if (redirigir) {
                const actual = global.location?.pathname?.split('/').pop() || 'catalog.html';
                const destino = resolverRutaVista(`login.html?redirect=${encodeURIComponent(actual)}`);
                global.location.replace(destino);
            }
            return { autenticado: false, autorizado: false, usuario: null, rol: ROLES_POR_ID[1] };
        }

        const autorizado =
            !Array.isArray(rolesPermitidos) ||
            rolesPermitidos.length === 0 ||
            rolesPermitidos.includes(rol.id);

        if (!autorizado && redirigir) {
            global.location.replace(resolverRutaVista('catalog.html'));
        }

        return { autenticado: true, autorizado, usuario, rol };
    };

    const construirUrl = (endpoint) => {
        if (/^https?:\/\//i.test(endpoint)) {
            return endpoint;
        }
        const ruta = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
        return `${API_BASE_URL}${ruta}`;
    };

    const apiFetch = async (endpoint, opciones = {}) => {
        const {
            method = 'GET',
            headers = {},
            body,
            conAuth = true,
            manejarNoAutorizado = true,
            redirigirEn401 = false
        } = opciones;

        const cabeceras = { ...headers };
        let cuerpoFinal = body;

        const esFormData = typeof FormData !== 'undefined' && body instanceof FormData;
        if (body !== undefined && body !== null && !esFormData && typeof body !== 'string') {
            cuerpoFinal = JSON.stringify(body);
            if (!cabeceras['Content-Type']) {
                cabeceras['Content-Type'] = 'application/json';
            }
        }

        const token = conAuth ? obtenerToken() : null;
        if (token && !cabeceras.Authorization) {
            cabeceras.Authorization = `Bearer ${token}`;
        }

        const response = await global.fetch(construirUrl(endpoint), {
            method,
            headers: cabeceras,
            body: cuerpoFinal
        });

        const payload = await response.json().catch(() => null);

        if (response.status === 401 && conAuth && token && manejarNoAutorizado) {
            limpiarSesion();
            global.dispatchEvent(new CustomEvent('storemx:unauthorized', {
                detail: { endpoint, mensaje: payload?.message || 'Tu sesión expiró.' }
            }));
            if (redirigirEn401) {
                const actual = global.location?.pathname?.split('/').pop() || 'catalog.html';
                global.location.replace(resolverRutaVista(`login.html?redirect=${encodeURIComponent(actual)}`));
            }
        }

        if (!response.ok || (payload && payload.status === 'error')) {
            const error = new Error(
                payload?.message || `Error ${response.status} al comunicarse con el servidor.`
            );
            error.status = response.status;
            error.data = payload;
            throw error;
        }

        return payload;
    };

    const apiGet = (endpoint, opciones = {}) => apiFetch(endpoint, { ...opciones, method: 'GET' });
    const apiPost = (endpoint, body, opciones = {}) => apiFetch(endpoint, { ...opciones, method: 'POST', body });
    const apiPatch = (endpoint, body, opciones = {}) => apiFetch(endpoint, { ...opciones, method: 'PATCH', body });
    const apiPut = (endpoint, body, opciones = {}) => apiFetch(endpoint, { ...opciones, method: 'PUT', body });
    const apiDelete = (endpoint, opciones = {}) => apiFetch(endpoint, { ...opciones, method: 'DELETE' });

    global.StoreMX = global.StoreMX || {};
    global.StoreMX.config = { API_BASE_URL };
    global.StoreMX.Auth = {
        ROLES_POR_ID,
        obtenerToken,
        obtenerUsuario,
        estaAutenticado,
        obtenerRolUsuario,
        guardarSesion,
        limpiarSesion,
        cerrarSesion,
        requerirAutenticacion,
        resolverRutaVista
    };
    global.StoreMX.API = {
        fetch: apiFetch,
        get: apiGet,
        post: apiPost,
        patch: apiPatch,
        put: apiPut,
        delete: apiDelete
    };
})(window);
