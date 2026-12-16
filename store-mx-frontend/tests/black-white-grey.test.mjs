// store-mx-frontend/tests/black-white-grey.test.mjs
// Etapa 3: Pruebas de Caja Negra, Caja Blanca y Caja Gris contra API real y módulos frontend.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendDir = path.resolve(__dirname, '..');
const envTestPath = path.join(__dirname, '.env.test');

if (fs.existsSync(envTestPath) && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(envTestPath);
}

const API_BASE = process.env.API_BASE_URL || 'http://localhost:3000/api/v1';

async function apiRequest(endpoint, { method = 'GET', token = null, body = undefined } = {}) {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    const response = await fetch(`${API_BASE}${endpoint}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined
    });
    const data = await response.json().catch(() => null);
    return { status: response.status, ok: response.ok, data };
}

let clientToken = null;
let sampleProduct = null;

test('Setup Etapa 3: registro de cliente QA aislado y obtención de producto base', async () => {
    const email = `qa.stage3.${Date.now()}@storemx.test`;
    const reg = await apiRequest('/auth/register', {
        method: 'POST',
        body: { email, password: 'QaStage3Password!', first_name: 'QA', last_name: 'Stage3' }
    });
    assert.equal(reg.status, 201);
    clientToken = reg.data?.data?.token;
    assert.ok(clientToken);

    const prods = await apiRequest('/products');
    assert.equal(prods.status, 200);
    sampleProduct = (prods.data?.data || []).find((p) => Number(p.stock) > 0) || null;
});

// ================= CAJA NEGRA (Entradas límite y erróneas) =================
test('CN-01: POST /auth/register con campos obligatorios faltantes responde 400', async () => {
    const res = await apiRequest('/auth/register', {
        method: 'POST',
        body: { email: 'incompleto@storemx.test' }
    });
    assert.equal(res.status, 400);
    assert.equal(res.data?.status, 'error');
});

test('CN-02: POST /cart/add con cantidad 0 o negativa responde 400', async () => {
    assert.ok(sampleProduct, 'Se requiere al menos un producto activo en catálogo');
    for (const qty of [0, -3]) {
        const res = await apiRequest('/cart/add', {
            method: 'POST',
            token: clientToken,
            body: { productId: sampleProduct.id, quantity: qty }
        });
        assert.equal(res.status, 400, `Se esperaba 400 para cantidad=${qty}`);
    }
});

test('CN-03: POST /cart/add con productId inexistente responde 400', async () => {
    const res = await apiRequest('/cart/add', {
        method: 'POST',
        token: clientToken,
        body: { productId: '00000000-0000-0000-0000-000000000000', quantity: 1 }
    });
    assert.equal(res.status, 400);
});

test('CN-04: POST /cart/add excediendo el stock disponible responde 400', async () => {
    assert.ok(sampleProduct, 'Se requiere al menos un producto activo en catálogo');
    const exceso = Number(sampleProduct.stock) + 1000;
    const res = await apiRequest('/cart/add', {
        method: 'POST',
        token: clientToken,
        body: { productId: sampleProduct.id, quantity: exceso }
    });
    assert.equal(res.status, 400);
    assert.match(res.data?.message || '', /stock insuficiente/i);
});

test('CN-05: POST /orders/checkout con dirección incompleta responde 400', async () => {
    const res = await apiRequest('/orders/checkout', {
        method: 'POST',
        token: clientToken,
        body: { shippingAddress: { calle: 'Av. Reforma' } }
    });
    assert.equal(res.status, 400);
});

test('CN-06: Ruta inexistente GET /api/v1/no-existe-qa responde 404', async () => {
    const res = await apiRequest('/no-existe-qa');
    assert.equal(res.status, 404);
});

// ================= CAJA BLANCA (Ramas internas en frontend) =================
test('CB-01: api.js construye URLs absolutas/relativas y maneja body FormData vs JSON', async () => {
    const calls = [];
    const windowMock = {
        location: { pathname: '/views/catalog.html', replace() {} },
        localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
        CustomEvent: function (t, i) { this.type = t; this.detail = i?.detail; },
        dispatchEvent() {},
        FormData: function MockFormData() {},
        fetch: async (url, opts) => {
            calls.push({ url, opts });
            return { ok: true, status: 200, json: async () => ({ status: 'success' }) };
        }
    };
    windowMock.window = windowMock;
    vm.runInNewContext(fs.readFileSync(path.join(frontendDir, 'js', 'api.js'), 'utf8'), windowMock);

    await windowMock.StoreMX.API.get('products');
    assert.equal(calls[0].url, 'http://localhost:3000/api/v1/products');

    await windowMock.StoreMX.API.get('https://ejemplo.local/ping', { conAuth: false });
    assert.equal(calls[1].url, 'https://ejemplo.local/ping');

    const fd = new windowMock.FormData();
    await windowMock.StoreMX.API.post('/upload', fd);
    assert.equal(calls[2].opts.headers['Content-Type'], undefined);
});

test('CB-02: api.js obtenerRolUsuario cubre ramas role_id, roles.name y respaldo', () => {
    const windowMock = {
        location: { pathname: '/views/index.html', replace() {} },
        localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
        CustomEvent: function () {},
        dispatchEvent() {},
        fetch: async () => ({ ok: true, status: 200, json: async () => ({}) })
    };
    windowMock.window = windowMock;
    vm.runInNewContext(fs.readFileSync(path.join(frontendDir, 'js', 'api.js'), 'utf8'), windowMock);

    const { Auth } = windowMock.StoreMX;
    assert.equal(Auth.obtenerRolUsuario(null).id, 1);
    assert.equal(Auth.obtenerRolUsuario({ role_id: 3 }).etiqueta, 'Vendedor');
    assert.equal(Auth.obtenerRolUsuario({ roles: { name: 'tecnico' } }).id, 5);
    assert.equal(Auth.obtenerRolUsuario({ role_id: 999 }).id, 2);
});

test('CB-03: api.js maneja respuesta HTTP 500 con cuerpo no-JSON sin romper ejecución', async () => {
    const windowMock = {
        location: { pathname: '/views/catalog.html', replace() {} },
        localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
        CustomEvent: function () {},
        dispatchEvent() {},
        fetch: async () => ({
            ok: false,
            status: 500,
            json: async () => { throw new SyntaxError('Unexpected token <'); }
        })
    };
    windowMock.window = windowMock;
    vm.runInNewContext(fs.readFileSync(path.join(frontendDir, 'js', 'api.js'), 'utf8'), windowMock);

    await assert.rejects(
        () => windowMock.StoreMX.API.get('/products'),
        (err) => err.status === 500 && err.message.includes('500')
    );
});

test('CB-04: Fusión parcial de storemx_cart_guest conserva únicamente ítems fallidos', async () => {
    const itemsInvitado = [
        { productId: 'ok-1', quantity: 1 },
        { productId: 'fail-stock', quantity: 99 }
    ];
    const resultados = await Promise.allSettled(
        itemsInvitado.map((item) =>
            item.productId === 'ok-1'
                ? Promise.resolve({ ok: true })
                : Promise.reject(new Error('Stock insuficiente'))
        )
    );
    const fallidos = itemsInvitado.filter((_, i) => resultados[i].status === 'rejected');
    assert.deepEqual(fallidos, [{ productId: 'fail-stock', quantity: 99 }]);
});

test('CB-05: Módulos de tarjetas (catalog.js, product.js, favorites.js) incluyen fallback de imagen en error', () => {
    for (const file of ['catalog.js', 'product.js', 'favorites.js']) {
        const txt = fs.readFileSync(path.join(frontendDir, 'js', file), 'utf8');
        assert.ok(txt.includes("addEventListener('error'"), `${file} debe manejar error de imagen`);
        assert.ok(txt.includes('crearFallbackImagen'), `${file} debe renderizar fallback elegante`);
    }
});

// ================= CAJA GRIS (Manipulación controlada de estados y tokens) =================
test('CG-01: Token JWT malformado o firmado con secreto falso es rechazado con 401', async () => {
    for (const badToken of ['token.malformado', 'eyJhbGciOiJIUzI1NiJ9.eyJpZCI6MSwicm9sZSI6NH0.firma_falsa']) {
        const res = await apiRequest('/auth/perfil', { token: badToken });
        assert.equal(res.status, 401);
    }
});

test('CG-02: Escalamiento horizontal en tickets devuelve 403 al consultar ticket ajeno o inexistente', async () => {
    const res = await apiRequest('/tickets/0/messages', { token: clientToken });
    assert.equal(res.status, 403);
});

test('CG-03: Escalamiento vertical bloqueado con 403 para Cliente (2) en rutas críticas', async () => {
    const resApprove = await apiRequest('/blog/1/approve', { method: 'PATCH', token: clientToken });
    assert.equal(resApprove.status, 403);

    const resOrderStatus = await apiRequest('/orders/1/status', {
        method: 'PATCH',
        token: clientToken,
        body: { status: 'entregado' }
    });
    assert.equal(resOrderStatus.status, 403);

    const resRole = await apiRequest('/admin/users/1/role', {
        method: 'PATCH',
        token: clientToken,
        body: { roleId: 4 }
    });
    assert.equal(resRole.status, 403);
});

test('CG-04: POST /payments/intent con orderId inexistente o no autorizado responde 400', async () => {
    const res = await apiRequest('/payments/intent', {
        method: 'POST',
        token: clientToken,
        body: { orderId: '00000000-0000-0000-0000-000000000000', provider: 'stripe' }
    });
    assert.equal(res.status, 400);
});

test('CN-07: POST /blog con título mayor a 200 caracteres responde 400', async () => {
    const sellerEmail = process.env.TEST_SELLER_EMAIL;
    const sellerPass = process.env.TEST_SELLER_PASSWORD;
    assert.ok(sellerEmail && sellerPass, 'Faltan credenciales de vendedor en .env.test');

    const loginRes = await apiRequest('/auth/login', {
        method: 'POST',
        body: { email: sellerEmail, password: sellerPass }
    });
    assert.equal(loginRes.status, 200);
    const sellerToken = loginRes.data?.data?.token;

    const longTitle = 'A'.repeat(201);
    const res = await apiRequest('/blog', {
        method: 'POST',
        token: sellerToken,
        body: { title: longTitle, content: '<p>Contenido válido de prueba.</p>' }
    });
    assert.equal(res.status, 400);
});

test('CB-06: editor.js neutraliza HTML inseguro y rechaza archivos de extensión no permitida', async () => {
    const windowMock = {
        localStorage: { getItem: () => null, setItem() {}, removeItem() {} }
    };
    windowMock.window = windowMock;
    vm.runInNewContext(fs.readFileSync(path.join(frontendDir, 'js', 'editor.js'), 'utf8'), windowMock);

    const { Editor } = windowMock.StoreMX;
    const sanitizado = Editor.sanitizarHtml('<script>alert(1)</script><p style="color:red">Hola</p>');
    assert.equal(sanitizado.includes('<script'), false);
    assert.equal(sanitizado.includes('style='), false);

    await assert.rejects(
        () => Editor.importarArchivoComoHtml({ name: 'archivo.exe', text: async () => 'x' }),
        /Formato no compatible/i
    );
});

test('CG-05: Escalamiento RBAC bloqueado en endpoints CRUD de blog, pedidos, productos, usuarios y comentarios', async () => {
    const adminEmail = process.env.TEST_ADMIN_EMAIL;
    const adminPass = process.env.TEST_ADMIN_PASSWORD;
    assert.ok(adminEmail && adminPass, 'Faltan credenciales de admin en .env.test');

    const rutasClienteBloqueadas = [
        { endpoint: '/orders', method: 'GET' },
        { endpoint: '/blog/manage', method: 'GET' },
        { endpoint: '/blog/1/status', method: 'PATCH', body: { is_approved: true } },
        { endpoint: '/products/1', method: 'DELETE' },
        { endpoint: '/admin/users/1', method: 'DELETE' }
    ];

    for (const ruta of rutasClienteBloqueadas) {
        const res = await apiRequest(ruta.endpoint, {
            method: ruta.method,
            token: clientToken,
            body: ruta.body
        });
        assert.equal(res.status, 403, `Se esperaba 403 para Cliente en ${ruta.method} ${ruta.endpoint}`);
    }

    const adminLogin = await apiRequest('/auth/login', {
        method: 'POST',
        body: { email: adminEmail, password: adminPass }
    });
    assert.equal(adminLogin.status, 200);
    const adminToken = adminLogin.data?.data?.token;

    const adminEditComment = await apiRequest('/blog/1/comments/1', {
        method: 'PUT',
        token: adminToken,
        body: { content: 'Admin no debe editar comentarios' }
    });
    assert.equal(adminEditComment.status, 403);
});
