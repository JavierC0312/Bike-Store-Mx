// Bike Store MX-frontend/js/api.js
// Utilidades compartidas para consumo de API con JWT y gestión segura de sesión en localStorage.

(function (global) {
    'use strict';

    // Único punto de configuración para la URL del backend en producción (ej. 'https://api.bikestoremx.com/api/v1').
    // Si permanece vacío, en hosts remotos usa `${location.origin}/api/v1`.
    const API_PROD_URL = '';

    const resolverApiBaseUrl = () => {
        const limpiar = (url) => String(url || '').trim().replace(/\/+$/, '');

        const overrideGlobal = limpiar(global.STOREMX_API_BASE_URL);
        if (overrideGlobal) return overrideGlobal;

        if (typeof global.document?.querySelector === 'function') {
            const metaApi = global.document.querySelector('meta[name="storemx-api-base"]');
            const metaUrl = limpiar(metaApi?.getAttribute?.('content'));
            if (metaUrl) return metaUrl;
        }

        const hostname = String(global.location?.hostname || '').toLowerCase();
        const protocol = String(global.location?.protocol || '').toLowerCase();
        const esLocal =
            !hostname ||
            hostname === 'localhost' ||
            hostname === '127.0.0.1' ||
            hostname === '::1' ||
            protocol === 'file:';

        if (esLocal) {
            return 'http://localhost:3000/api/v1';
        }

        if (API_PROD_URL) {
            return limpiar(API_PROD_URL);
        }

        const origin = limpiar(global.location?.origin);
        return origin ? `${origin}/api/v1` : '/api/v1';
    };

    const API_BASE_URL = resolverApiBaseUrl();
    const CLAVE_TOKEN = 'token';
    const CLAVE_USUARIO = 'user';
    const PREFIJO_CACHE_GET = 'storemx_api_cache_';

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

    const obtenerRecursoBase = (urlCompleta) => {
        try {
            const ruta = String(urlCompleta || '').replace(API_BASE_URL, '').split('?')[0];
            const primerSegmento = ruta.split('/').filter(Boolean)[0];
            return primerSegmento ? `/${primerSegmento}` : '';
        } catch {
            return '';
        }
    };

    const limpiarCache = (prefijoEndpoint = '') => {
        try {
            if (!global.sessionStorage) return;
            const prefijoNormalizado = String(prefijoEndpoint || '').trim();
            const clavesABorrar = [];
            for (let i = 0; i < global.sessionStorage.length; i += 1) {
                const k = global.sessionStorage.key(i);
                if (!k || !k.startsWith(PREFIJO_CACHE_GET)) continue;
                if (!prefijoNormalizado || k.includes(prefijoNormalizado)) {
                    clavesABorrar.push(k);
                }
            }
            clavesABorrar.forEach((k) => global.sessionStorage.removeItem(k));
        } catch {
            // Ignorar si sessionStorage no está disponible
        }
    };

    const leerCacheGet = (urlCompleta, ttlMs) => {
        if (!(Number(ttlMs) > 0)) return null;
        try {
            if (!global.sessionStorage) return null;
            const raw = global.sessionStorage.getItem(`${PREFIJO_CACHE_GET}${urlCompleta}`);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== 'object' || Date.now() > Number(parsed.expiresAt)) {
                global.sessionStorage.removeItem(`${PREFIJO_CACHE_GET}${urlCompleta}`);
                return null;
            }
            return parsed.payload ?? null;
        } catch {
            return null;
        }
    };

    const guardarCacheGet = (urlCompleta, payload, ttlMs) => {
        if (!(Number(ttlMs) > 0) || !payload) return;
        try {
            if (!global.sessionStorage) return;
            global.sessionStorage.setItem(
                `${PREFIJO_CACHE_GET}${urlCompleta}`,
                JSON.stringify({ expiresAt: Date.now() + Number(ttlMs), payload })
            );
        } catch {
            // Ignorar si sessionStorage alcanzó cuota o no está disponible
        }
    };

    const apiFetch = async (endpoint, opciones = {}) => {
        const {
            method = 'GET',
            headers = {},
            body,
            conAuth = true,
            manejarNoAutorizado = true,
            redirigirEn401 = false,
            cacheTtlMs = 0
        } = opciones;

        const metodoUpper = String(method || 'GET').toUpperCase();
        const urlFinal = construirUrl(endpoint);

        if (metodoUpper === 'GET' && Number(cacheTtlMs) > 0) {
            const cacheado = leerCacheGet(urlFinal, cacheTtlMs);
            if (cacheado) {
                return cacheado;
            }
        }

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

        const response = await global.fetch(urlFinal, {
            method: metodoUpper,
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

        if (metodoUpper === 'GET' && Number(cacheTtlMs) > 0) {
            guardarCacheGet(urlFinal, payload, cacheTtlMs);
        } else if (metodoUpper !== 'GET') {
            limpiarCache(obtenerRecursoBase(urlFinal));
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
        delete: apiDelete,
        limpiarCache
    };
})(window);
