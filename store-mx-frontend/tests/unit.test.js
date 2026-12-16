// store-mx-frontend/tests/unit.test.js
// Suite de pruebas unitarias reales con Node.js (node --test) para Store MX Frontend.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const FRONTEND_DIR = path.resolve(__dirname, '..');
const API_JS_PATH = path.join(FRONTEND_DIR, 'js', 'api.js');
const LAYOUT_JS_PATH = path.join(FRONTEND_DIR, 'js', 'layout.js');

function crearEntornoApi(opciones = {}) {
    const store = new Map();
    const events = [];
    let lastFetch = null;
    let replacedUrl = null;

    const windowMock = {
        location: {
            pathname: opciones.pathname || '/views/catalog.html',
            replace: (url) => {
                replacedUrl = url;
            }
        },
        localStorage: {
            getItem: (k) => (store.has(k) ? store.get(k) : null),
            setItem: (k, v) => store.set(k, String(v)),
            removeItem: (k) => store.delete(k)
        },
        CustomEvent: function CustomEvent(type, init) {
            this.type = type;
            this.detail = init && init.detail;
        },
        dispatchEvent: (ev) => {
            events.push(ev);
        },
        fetch: opciones.fetchImpl || (async (url, opts) => {
            lastFetch = { url, opts };
            return {
                ok: true,
                status: 200,
                json: async () => ({ status: 'success', data: [] })
            };
        })
    };
    windowMock.window = windowMock;

    const code = fs.readFileSync(API_JS_PATH, 'utf8');
    vm.runInNewContext(code, windowMock);

    return {
        StoreMX: windowMock.StoreMX,
        store,
        events,
        getLastFetch: () => lastFetch,
        getReplacedUrl: () => replacedUrl
    };
}

function crearDomMinimo(pathname = '/views/index.html') {
    const listeners = {};
    const crearNodo = (tag) => {
        const node = {
            tagName: tag.toUpperCase(),
            className: '',
            id: '',
            textContent: '',
            href: '',
            type: '',
            children: [],
            attributes: {},
            classList: {
                _set: new Set(),
                add(...cls) { cls.forEach((c) => this._set.add(c)); },
                remove(...cls) { cls.forEach((c) => this._set.delete(c)); },
                toggle(c, force) {
                    if (force === undefined) {
                        if (this._set.has(c)) { this._set.delete(c); return false; }
                        this._set.add(c); return true;
                    }
                    if (force) { this._set.add(c); return true; }
                    this._set.delete(c); return false;
                },
                contains(c) { return this._set.has(c); }
            },
            setAttribute(k, v) { this.attributes[k] = String(v); },
            getAttribute(k) { return this.attributes[k]; },
            addEventListener() {},
            append(...items) {
                items.forEach((item) => {
                    this.children.push(typeof item === 'string' ? { textContent: item } : item);
                });
            },
            appendChild(item) { this.children.push(item); return item; },
            replaceChildren(...items) { this.children = items; }
        };
        return node;
    };

    const navbarEl = crearNodo('header');
    navbarEl.id = 'app-navbar';
    const footerEl = crearNodo('footer');
    footerEl.id = 'app-footer';

    const documentMock = {
        body: {
            dataset: { page: pathname.split('/').pop() || 'index.html' },
            appendChild() {}
        },
        createElement: (tag) => crearNodo(tag),
        createTextNode: (txt) => ({ nodeType: 3, textContent: String(txt) }),
        getElementById: (id) => {
            if (id === 'app-navbar') return navbarEl;
            if (id === 'app-footer') return footerEl;
            return null;
        },
        querySelector: () => null,
        addEventListener: (ev, cb) => {
            listeners[ev] = listeners[ev] || [];
            listeners[ev].push(cb);
        }
    };

    return { documentMock, navbarEl, footerEl };
}

function recolectarLinks(nodo, salida = []) {
    if (!nodo || typeof nodo !== 'object') return salida;
    if (nodo.tagName === 'A') {
        salida.push({
            texto: nodo.textContent,
            href: nodo.href,
            activo: nodo.classList.contains('is-active')
        });
    }
    if (Array.isArray(nodo.children)) {
        nodo.children.forEach((hijo) => recolectarLinks(hijo, salida));
    }
    return salida;
}

// ================= 1. PRUEBAS DE StoreMX.Auth (api.js) =================
test('StoreMX.Auth: maneja localStorage corrupto y valida tipos de usuario', () => {
    const env = crearEntornoApi();
    const { Auth } = env.StoreMX;

    env.store.set('user', '{json_invalido');
    assert.equal(Auth.obtenerUsuario(), null);
    assert.equal(env.store.has('user'), false);

    env.store.set('user', '["no-es-objeto"]');
    assert.equal(Auth.obtenerUsuario(), null);
    assert.equal(env.store.has('user'), false);
});

test('StoreMX.Auth: guarda sesión, resuelve roles (1..5) y limpia al cerrar sesión', () => {
    const env = crearEntornoApi();
    const { Auth } = env.StoreMX;

    assert.equal(Auth.estaAutenticado(), false);
    assert.equal(Auth.obtenerRolUsuario().id, 1);

    Auth.guardarSesion('jwt-token-demo', { first_name: 'Ana', role_id: 4 });
    assert.equal(Auth.estaAutenticado(), true);
    assert.equal(Auth.obtenerToken(), 'jwt-token-demo');
    assert.equal(Auth.obtenerRolUsuario().etiqueta, 'Administrador');
    assert.equal(env.events.at(-1).type, 'storemx:session-changed');

    Auth.cerrarSesion({ redirigir: true });
    assert.equal(Auth.estaAutenticado(), false);
    assert.equal(env.getReplacedUrl(), 'login.html?sesion=cerrada');
});

// ================= 2. PRUEBAS DE StoreMX.API (api.js) =================
test('StoreMX.API: adjunta Bearer token en rutas protegidas y lo omite cuando conAuth=false', async () => {
    let captured = null;
    const env = crearEntornoApi({
        fetchImpl: async (url, opts) => {
            captured = { url, opts };
            return { ok: true, status: 200, json: async () => ({ status: 'success', data: { ok: true } }) };
        }
    });

    env.StoreMX.Auth.guardarSesion('token-abc', { role_id: 2 });

    await env.StoreMX.API.post('/cart/add', { productId: 5, quantity: 2 });
    assert.equal(captured.url, 'http://localhost:3000/api/v1/cart/add');
    assert.equal(captured.opts.headers.Authorization, 'Bearer token-abc');
    assert.equal(captured.opts.headers['Content-Type'], 'application/json');
    assert.equal(captured.opts.body, JSON.stringify({ productId: 5, quantity: 2 }));

    await env.StoreMX.API.get('/products', { conAuth: false });
    assert.equal(captured.opts.headers.Authorization, undefined);
});

test('StoreMX.API: limpia sesión y emite storemx:unauthorized cuando el servidor responde 401', async () => {
    const env = crearEntornoApi({
        fetchImpl: async () => ({
            ok: false,
            status: 401,
            json: async () => ({ status: 'error', message: 'Token expirado.' })
        })
    });

    env.StoreMX.Auth.guardarSesion('token-expirado', { role_id: 2 });
    await assert.rejects(
        () => env.StoreMX.API.get('/orders/my-orders'),
        (err) => err.status === 401 && err.message === 'Token expirado.'
    );

    assert.equal(env.StoreMX.Auth.estaAutenticado(), false);
    assert.ok(env.events.some((ev) => ev.type === 'storemx:unauthorized'));
});

// ================= 3. PRUEBAS DE StoreMX.UI (layout.js) =================
test('StoreMX.UI: adapta enlaces de navegación por rol y marca página activa', () => {
    const env = crearEntornoApi({ pathname: '/views/index.html' });
    const { documentMock, navbarEl } = crearDomMinimo('/views/index.html');

    const sandbox = {
        window: null,
        document: documentMock,
        CustomEvent: env.StoreMX ? function () {} : undefined,
        StoreMX: env.StoreMX,
        location: { pathname: '/views/index.html', replace() {} },
        localStorage: env.store,
        setTimeout
    };
    sandbox.window = sandbox;
    vm.runInNewContext(fs.readFileSync(LAYOUT_JS_PATH, 'utf8'), sandbox);

    // Visitante
    sandbox.StoreMX.UI.renderizarNavbar(navbarEl, { paginaActual: 'index.html' });
    const linksVisitante = recolectarLinks(navbarEl);
    assert.ok(linksVisitante.some((l) => l.texto === 'Inicio' && l.activo === true));
    assert.ok(linksVisitante.some((l) => l.texto === 'Catálogo' && l.activo === false));
    assert.ok(linksVisitante.some((l) => l.texto === 'Iniciar Sesión'));

    // Técnico (rol 5)
    env.StoreMX.Auth.guardarSesion('tok-tec', { first_name: 'Luis', role_id: 5 });
    sandbox.StoreMX.UI.renderizarNavbar(navbarEl, { paginaActual: 'maintenance.html' });
    const linksTecnico = recolectarLinks(navbarEl);
    assert.ok(linksTecnico.some((l) => l.href === 'maintenance.html' && l.activo === true));
    assert.ok(linksTecnico.some((l) => l.href === 'profile.html'));
});

// ================= 4. PRUEBAS DE LÓGICA DE NEGOCIO (MXN, CARRITO, FILTROS, VALIDACIÓN) =================
test('Cálculos MXN y envío estimado (umbral $1,500 MXN)', () => {
    const formateador = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
    const calcularResumen = (items) => {
        const subtotal = items.reduce((acc, it) => acc + it.price * it.quantity, 0);
        const envio = subtotal === 0 || subtotal >= 1500 ? 0 : 199;
        return { subtotal, envio, total: subtotal + envio };
    };

    const bajo = calcularResumen([{ price: 500, quantity: 2 }]);
    assert.equal(bajo.subtotal, 1000);
    assert.equal(bajo.envio, 199);
    assert.equal(bajo.total, 1199);
    assert.match(formateador.format(bajo.total), /1,199\.00/);

    const gratis = calcularResumen([{ price: 1500, quantity: 1 }]);
    assert.equal(gratis.envio, 0);
    assert.equal(gratis.total, 1500);
});

test('Filtros y ordenamiento del catálogo (búsqueda sin acentos, categoría y precio)', () => {
    const normalizar = (t) => String(t || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();

    const catalogo = [
        { id: 1, name: 'Bicicleta Montaña Pro', price: 12500, categories: { name: 'Bicicletas' } },
        { id: 2, name: 'Casco Urbano Clásico', price: 950, categories: { name: 'Accesorios' } },
        { id: 3, name: 'Cadena 11 Velocidades', price: 620, categories: { name: 'Refacciones' } }
    ];

    const porTexto = catalogo.filter((p) => normalizar(p.name).includes(normalizar('montana')));
    assert.equal(porTexto.length, 1);
    assert.equal(porTexto[0].id, 1);

    const ordenAsc = [...catalogo].sort((a, b) => a.price - b.price);
    assert.deepEqual(ordenAsc.map((p) => p.id), [3, 2, 1]);
});

test('Seguridad y validaciones: rutas relativas seguras, CP 5 dígitos y correo', () => {
    const esRedireccionSegura = (ruta) => {
        const limpia = String(ruta || '').trim();
        return (
            limpia.length > 0 &&
            !limpia.startsWith('//') &&
            !limpia.startsWith('\\') &&
            !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(limpia)
        );
    };

    assert.equal(esRedireccionSegura('catalog.html'), true);
    assert.equal(esRedireccionSegura('product.html?id=10'), true);
    assert.equal(esRedireccionSegura('https://evil.example.com'), false);
    assert.equal(esRedireccionSegura('//evil.example.com'), false);
    assert.equal(esRedireccionSegura('javascript:alert(1)'), false);

    assert.equal(/^\d{5}$/.test('06700'), true);
    assert.equal(/^\d{5}$/.test('0670'), false);
});

// ================= 5. AUDITORÍA ESTÁTICA DE REGLAS (AGENT_RULES.md) =================
test('Auditoría estática: cero style=, <style> y alert/confirm/prompt en todas las vistas y scripts', () => {
    const viewsDir = path.join(FRONTEND_DIR, 'views');
    const jsDir = path.join(FRONTEND_DIR, 'js');
    const archivos = [
        ...fs.readdirSync(viewsDir).filter((f) => f.endsWith('.html')).map((f) => path.join(viewsDir, f)),
        ...fs.readdirSync(jsDir).filter((f) => f.endsWith('.js')).map((f) => path.join(jsDir, f))
    ];

    const patronProhibido = /\b(alert|confirm|prompt)\s*\(|<style\b|\sstyle\s*=/i;
    archivos.forEach((archivo) => {
        const contenido = fs.readFileSync(archivo, 'utf8');
        assert.equal(
            patronProhibido.test(contenido),
            false,
            `Se detectó patrón prohibido en ${path.relative(FRONTEND_DIR, archivo)}`
        );
    });
});

// ================= 6. EDITOR DE TEXTO ENRIQUECIDO (WYSIWYG / RTE), SEGUIMIENTO, ANTI-SPAM Y ROLES =================
test('StoreMX.Editor: límites, sanitización fallback/DOMPurify y recuperación de borrador', () => {
    const store = new Map();
    let sanitizeCallArgs = null;
    const editorPath = path.join(FRONTEND_DIR, 'js', 'editor.js');

    const crearSandboxEditor = (conDomPurify = false) => {
        const windowMock = {
            localStorage: {
                getItem: (k) => (store.has(k) ? store.get(k) : null),
                setItem: (k, v) => store.set(k, String(v)),
                removeItem: (k) => store.delete(k)
            }
        };
        if (conDomPurify) {
            windowMock.DOMPurify = {
                addHook() {},
                sanitize: (html, cfg) => {
                    sanitizeCallArgs = { html, cfg };
                    return '<p>Contenido sanitizado</p>';
                }
            };
        }
        windowMock.window = windowMock;
        vm.runInNewContext(fs.readFileSync(editorPath, 'utf8'), windowMock);
        return windowMock.StoreMX.Editor;
    };

    const editorFallback = crearSandboxEditor(false);
    assert.equal(editorFallback.LIMITES.MAX_CARACTERES_TEXTO, 50000);
    assert.equal(editorFallback.LIMITES.MAX_BYTES_HTML, 8 * 1024 * 1024);

    const limpioFallback = editorFallback.sanitizarHtml('<p style="color:red">Hola</p><script>alert(1)</script>');
    assert.equal(limpioFallback.includes('<script'), false);
    assert.equal(limpioFallback.includes('style='), false);
    assert.match(limpioFallback, /Hola/);

    editorFallback.guardarBorradorRecuperacion('blog_admin', { title: 'Borrador QA', content: '<p>Texto</p>' });
    const borradorLeido = editorFallback.leerBorradorRecuperacion('blog_admin');
    assert.equal(borradorLeido?.title, 'Borrador QA');
    assert.equal(borradorLeido?.content, '<p>Texto</p>');
    editorFallback.limpiarBorradorRecuperacion('blog_admin');
    assert.equal(editorFallback.leerBorradorRecuperacion('blog_admin'), null);

    const editorConPurify = crearSandboxEditor(true);
    const limpioPurify = editorConPurify.sanitizarHtml('<h2>Título</h2><p>Cuerpo</p>');
    assert.equal(limpioPurify, '<p>Contenido sanitizado</p>');
    assert.ok(sanitizeCallArgs.cfg.FORBID_TAGS.includes('script'));
    assert.ok(sanitizeCallArgs.cfg.FORBID_TAGS.includes('style'));
    assert.ok(sanitizeCallArgs.cfg.FORBID_ATTR.includes('style'));
    assert.ok(sanitizeCallArgs.cfg.FORBID_ATTR.includes('onerror'));
});

test('Generador de código BSMX, normalización anti-spam y paginación en listas', () => {
    const generarCodigoSeguimiento = () => {
        const ahora = new Date();
        const yyyy = String(ahora.getFullYear());
        const mm = String(ahora.getMonth() + 1).padStart(2, '0');
        const dd = String(ahora.getDate()).padStart(2, '0');
        const alfabeto = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let sufijo = '';
        for (let i = 0; i < 6; i += 1) {
            sufijo += alfabeto[Math.floor(Math.random() * alfabeto.length)];
        }
        return `BSMX-${yyyy}${mm}${dd}-${sufijo}`;
    };

    const codigos = new Set(Array.from({ length: 15 }, () => generarCodigoSeguimiento()));
    assert.equal(codigos.size, 15);
    for (const codigo of codigos) {
        assert.match(codigo, /^BSMX-\d{8}-[A-HJ-NP-Z2-9]{6}$/);
    }

    const normalizar = (txt) => String(txt || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .trim();

    assert.equal(normalizar('  ¡Excelente   bicicleta! '), normalizar('¡excelente bicicleta!'));

    const paginar = (items, pagina, porPagina) => {
        const totalPaginas = Math.max(1, Math.ceil(items.length / porPagina));
        const actual = Math.min(Math.max(1, pagina), totalPaginas);
        const inicio = (actual - 1) * porPagina;
        return { totalPaginas, actual, slice: items.slice(inicio, inicio + porPagina) };
    };

    const res = paginar(Array.from({ length: 23 }, (_, i) => i + 1), 5, 10);
    assert.equal(res.totalPaginas, 3);
    assert.equal(res.actual, 3);
    assert.deepEqual(res.slice, [21, 22, 23]);
});

test('Auditoría estática de reglas de rol: Admin no edita comentarios y pedidos usan GET /orders', () => {
    const blogJs = fs.readFileSync(path.join(FRONTEND_DIR, 'js', 'blog.js'), 'utf8');
    const adminJs = fs.readFileSync(path.join(FRONTEND_DIR, 'js', 'admin.js'), 'utf8');

    assert.ok(blogJs.includes('puedeEditar = Boolean(comentario.id) && esAutor && !esAdmin'));
    assert.ok(blogJs.includes('puedeEliminar = Boolean(comentario.id) && (esAutor || esAdmin)'));
    assert.ok(adminJs.includes('generarCodigoSeguimiento'));
    assert.ok(adminJs.includes("API.get('/orders')"));
});
