// store-mx-frontend/tests/integration.api.test.mjs
// Pruebas de integración real contra http://localhost:3000/api/v1 (sin modificar el backend).

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envTestPath = path.join(__dirname, '.env.test');
if (fs.existsSync(envTestPath) && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(envTestPath);
}

const API_BASE = process.env.API_BASE_URL || 'http://localhost:3000/api/v1';

async function apiRequest(endpoint, { method = 'GET', token = null, body = undefined } = {}) {
    const headers = {};
    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }
    if (body !== undefined) {
        headers['Content-Type'] = 'application/json';
    }

    const response = await fetch(`${API_BASE}${endpoint}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined
    });

    const data = await response.json().catch(() => null);
    return { status: response.status, ok: response.ok, data };
}

let clientToken = null;
let sampleProductId = null;

test('INT-01: GET /health responde 200 y estado activo', async () => {
    const res = await apiRequest('/health');
    assert.equal(res.status, 200);
    assert.equal(res.data?.status, 'success');
});

test('INT-02: Endpoints públicos GET /products y GET /blog responden 200 con arreglos', async () => {
    const resProducts = await apiRequest('/products');
    assert.equal(resProducts.status, 200);
    assert.equal(resProducts.data?.status, 'success');
    assert.ok(Array.isArray(resProducts.data?.data));

    const conStock = resProducts.data.data.find((p) => Number(p.stock) > 0);
    if (conStock) {
        sampleProductId = conStock.id;
    }

    const resBadPrice = await apiRequest('/products?min_price=99999&max_price=10');
    assert.equal(resBadPrice.status, 400);

    const resBlog = await apiRequest('/blog');
    assert.equal(resBlog.status, 200);
    assert.equal(resBlog.data?.status, 'success');
    assert.ok(Array.isArray(resBlog.data?.data));
});

test('INT-03: Rutas protegidas rechazan peticiones sin token JWT con 401', async () => {
    const rutasProtegidas = [
        '/auth/perfil',
        '/cart',
        '/favorites',
        '/orders/my-orders',
        '/tickets',
        '/admin/users',
        '/admin/health',
        '/admin/logs'
    ];

    for (const ruta of rutasProtegidas) {
        const res = await apiRequest(ruta);
        assert.equal(res.status, 401, `Se esperaba 401 en ${ruta} sin token`);
    }
});

test('INT-04: Login inválido responde 401 y registro + perfil de cliente aislado responden 201/200', async () => {
    const badLogin = await apiRequest('/auth/login', {
        method: 'POST',
        body: { email: 'noexiste.qa@storemx.test', password: 'wrongpassword' }
    });
    assert.equal(badLogin.status, 401);

    const uniqueEmail = `qa.cliente.${Date.now()}@storemx.test`;
    const reg = await apiRequest('/auth/register', {
        method: 'POST',
        body: {
            email: uniqueEmail,
            password: 'QaPassword123!',
            first_name: 'QA',
            last_name: 'Cliente'
        }
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.data?.status, 'success');
    assert.ok(reg.data?.data?.token);
    assert.equal(reg.data?.data?.user?.role_id, 2);

    clientToken = reg.data.data.token;

    const perfil = await apiRequest('/auth/perfil', { token: clientToken });
    assert.equal(perfil.status, 200);
    assert.equal(perfil.data?.datosUsuarioDelToken?.role, 2);
});

test('INT-05: RBAC bloquea con 403 al rol Cliente (2) en rutas de Vendedor, Admin y Técnico', async () => {
    assert.ok(clientToken, 'Requiere token de cliente de INT-04');

    const rutasRestringidas = [
        { endpoint: '/admin/users', method: 'GET' },
        { endpoint: '/admin/health', method: 'GET' },
        { endpoint: '/admin/logs', method: 'GET' },
        { endpoint: '/products', method: 'POST', body: { sku: 'QA-X', name: 'Test', price: 100, stock: 1, brand: 'QA' } },
        { endpoint: '/blog', method: 'POST', body: { title: 'Test QA', content: 'Contenido de prueba' } },
        { endpoint: '/orders/1/status', method: 'PATCH', body: { status: 'confirmado' } }
    ];

    for (const item of rutasRestringidas) {
        const res = await apiRequest(item.endpoint, {
            method: item.method,
            token: clientToken,
            body: item.body
        });
        assert.equal(res.status, 403, `Se esperaba 403 para cliente en ${item.method} ${item.endpoint}`);
    }
});

test('INT-06: Carrito y Favoritos de cliente funcionan y se limpian sin dejar basura', async () => {
    assert.ok(clientToken, 'Requiere token de cliente de INT-04');

    const emptyCart = await apiRequest('/cart', { token: clientToken });
    assert.equal(emptyCart.status, 200);
    assert.deepEqual(emptyCart.data?.data?.items, []);

    if (sampleProductId) {
        const addRes = await apiRequest('/cart/add', {
            method: 'POST',
            token: clientToken,
            body: { productId: sampleProductId, quantity: 1 }
        });
        assert.equal(addRes.status, 200);

        const cartWithItem = await apiRequest('/cart', { token: clientToken });
        assert.equal(cartWithItem.status, 200);
        assert.equal(cartWithItem.data?.data?.items?.length, 1);

        const delRes = await apiRequest(`/cart/remove/${encodeURIComponent(sampleProductId)}`, {
            method: 'DELETE',
            token: clientToken
        });
        assert.equal(delRes.status, 200);

        const favOn = await apiRequest('/favorites/toggle', {
            method: 'POST',
            token: clientToken,
            body: { productId: sampleProductId }
        });
        assert.equal(favOn.status, 200);
        assert.equal(favOn.data?.data?.added, true);

        const favList = await apiRequest('/favorites', { token: clientToken });
        assert.equal(favList.status, 200);
        assert.ok(favList.data?.data?.some((f) => String(f.product_id) === String(sampleProductId)));

        const favOff = await apiRequest('/favorites/toggle', {
            method: 'POST',
            token: clientToken,
            body: { productId: sampleProductId }
        });
        assert.equal(favOff.status, 200);
        assert.equal(favOff.data?.data?.added, false);
    }
});

test('INT-07: Pedidos y Tickets validan entradas y devuelven arreglos para el cliente', async () => {
    assert.ok(clientToken, 'Requiere token de cliente de INT-04');

    const orders = await apiRequest('/orders/my-orders', { token: clientToken });
    assert.equal(orders.status, 200);
    assert.ok(Array.isArray(orders.data?.data));

    const emptyCheckout = await apiRequest('/orders/checkout', {
        method: 'POST',
        token: clientToken,
        body: { shippingAddress: { calle: 'Av. Reforma', ciudad: 'CDMX', cp: '06700' } }
    });
    assert.equal(emptyCheckout.status, 400);

    const tickets = await apiRequest('/tickets', { token: clientToken });
    assert.equal(tickets.status, 200);
    assert.ok(Array.isArray(tickets.data?.data));

    const emptyTicket = await apiRequest('/tickets', {
        method: 'POST',
        token: clientToken,
        body: { subject: '' }
    });
    assert.equal(emptyTicket.status, 400);
});

async function loginStaff(emailEnv, passEnv, expectedRoleId, label) {
    const email = process.env[emailEnv];
    const password = process.env[passEnv];
    assert.ok(email && password, `Faltan credenciales en .env.test para ${label}`);

    const loginRes = await apiRequest('/auth/login', {
        method: 'POST',
        body: { email, password }
    });
    assert.equal(loginRes.status, 200, `Login fallido para ${label}`);
    assert.equal(loginRes.data?.data?.user?.role_id, expectedRoleId, `role_id inesperado para ${label}`);
    assert.ok(loginRes.data?.data?.token, `Token ausente para ${label}`);

    return {
        token: loginRes.data.data.token,
        user: loginRes.data.data.user
    };
}

test('INT-08: Vendedor (rol 3) accede a tickets, validación de pedidos/blog y es bloqueado en /admin/users', async () => {
    const { token } = await loginStaff('TEST_SELLER_EMAIL', 'TEST_SELLER_PASSWORD', 3, 'Vendedor');

    const perfil = await apiRequest('/auth/perfil', { token });
    assert.equal(perfil.status, 200);
    assert.equal(perfil.data?.datosUsuarioDelToken?.role, 3);

    const tickets = await apiRequest('/tickets', { token });
    assert.equal(tickets.status, 200);
    assert.ok(Array.isArray(tickets.data?.data));

    const blogValidation = await apiRequest('/blog', {
        method: 'POST',
        token,
        body: { title: '', content: '' }
    });
    assert.equal(blogValidation.status, 400);

    const orderValidation = await apiRequest('/orders/0/status', {
        method: 'PATCH',
        token,
        body: { status: 'estado_invalido' }
    });
    assert.equal(orderValidation.status, 400);

    const forbiddenAdmin = await apiRequest('/admin/users', { token });
    assert.equal(forbiddenAdmin.status, 403);
});

test('INT-09: Administrador (rol 4) lista usuarios, valida alta de producto y protege su propio rol', async () => {
    const { token, user } = await loginStaff('TEST_ADMIN_EMAIL', 'TEST_ADMIN_PASSWORD', 4, 'Administrador');

    const perfil = await apiRequest('/auth/perfil', { token });
    assert.equal(perfil.status, 200);
    assert.equal(perfil.data?.datosUsuarioDelToken?.role, 4);

    const users = await apiRequest('/admin/users', { token });
    assert.equal(users.status, 200);
    assert.ok(Array.isArray(users.data?.data));

    const productValidation = await apiRequest('/products', {
        method: 'POST',
        token,
        body: {}
    });
    assert.equal(productValidation.status, 400);

    const selfRoleGuard = await apiRequest(`/admin/users/${encodeURIComponent(user.id)}/role`, {
        method: 'PATCH',
        token,
        body: { roleId: 2 }
    });
    assert.equal(selfRoleGuard.status, 400);

    const forbiddenTech = await apiRequest('/admin/logs', { token });
    assert.equal(forbiddenTech.status, 403);
});

test('INT-10: Técnico (rol 5) consulta /admin/health y /admin/logs y es bloqueado en /admin/users', async () => {
    const { token } = await loginStaff('TEST_TECH_EMAIL', 'TEST_TECH_PASSWORD', 5, 'Técnico');

    const perfil = await apiRequest('/auth/perfil', { token });
    assert.equal(perfil.status, 200);
    assert.equal(perfil.data?.datosUsuarioDelToken?.role, 5);

    const health = await apiRequest('/admin/health', { token });
    assert.equal(health.status, 200);
    assert.equal(health.data?.status, 'success');
    assert.ok(health.data?.data?.estado_base_de_datos);
    assert.equal(typeof health.data?.data?.latencia_bd_ms, 'number');

    const logs = await apiRequest('/admin/logs', { token });
    assert.equal(logs.status, 200);
    assert.ok(Array.isArray(logs.data?.data));

    const forbiddenAdmin = await apiRequest('/admin/users', { token });
    assert.equal(forbiddenAdmin.status, 403);
});

test('INT-11: CRUD completo de Blog y Comentarios, anti-spam y restricción de edición para Admin', async () => {
    assert.ok(clientToken, 'Requiere token de cliente de INT-04');
    const { token: sellerToken } = await loginStaff('TEST_SELLER_EMAIL', 'TEST_SELLER_PASSWORD', 3, 'Vendedor');
    const { token: adminToken } = await loginStaff('TEST_ADMIN_EMAIL', 'TEST_ADMIN_PASSWORD', 4, 'Administrador');

    let tempPostId = null;

    try {
        const createdPost = await apiRequest('/blog', {
            method: 'POST',
            token: sellerToken,
            body: {
                title: `Artículo QA Integración ${Date.now()}`,
                content: '<h2>Prueba</h2><p>Contenido enriquecido válido para validación QA.</p>'
            }
        });
        assert.equal(createdPost.status, 201);
        tempPostId = createdPost.data?.data?.id;
        assert.ok(tempPostId);
        assert.equal(createdPost.data?.data?.is_approved, false);

        const managed = await apiRequest('/blog/manage', { token: sellerToken });
        assert.equal(managed.status, 200);
        assert.ok(managed.data?.data?.some((p) => String(p.id) === String(tempPostId)));

        const editedPost = await apiRequest(`/blog/${encodeURIComponent(tempPostId)}`, {
            method: 'PUT',
            token: sellerToken,
            body: {
                title: `Artículo QA Editado ${Date.now()}`,
                content: '<p>Contenido actualizado por vendedor.</p>'
            }
        });
        assert.equal(editedPost.status, 200);

        const approved = await apiRequest(`/blog/${encodeURIComponent(tempPostId)}/status`, {
            method: 'PATCH',
            token: adminToken,
            body: { is_approved: true }
        });
        assert.equal(approved.status, 200);
        assert.equal(approved.data?.data?.is_approved, true);

        const commentRes = await apiRequest(`/blog/${encodeURIComponent(tempPostId)}/comments`, {
            method: 'POST',
            token: clientToken,
            body: { content: 'Comentario QA inicial sobre la ruta.' }
        });
        assert.equal(commentRes.status, 201);
        const commentId = commentRes.data?.data?.id;
        assert.ok(commentId);

        const selfReplyRes = await apiRequest(`/blog/${encodeURIComponent(tempPostId)}/comments`, {
            method: 'POST',
            token: clientToken,
            body: { content: 'Auto respuesta consecutiva bloqueada.' }
        });
        assert.equal(selfReplyRes.status, 429);

        const adminEditComment = await apiRequest(
            `/blog/${encodeURIComponent(tempPostId)}/comments/${encodeURIComponent(commentId)}`,
            {
                method: 'PUT',
                token: adminToken,
                body: { content: 'Intento de edición por admin.' }
            }
        );
        assert.equal(adminEditComment.status, 403);

        const clientEditComment = await apiRequest(
            `/blog/${encodeURIComponent(tempPostId)}/comments/${encodeURIComponent(commentId)}`,
            {
                method: 'PUT',
                token: clientToken,
                body: { content: 'Comentario QA editado por su autor.' }
            }
        );
        assert.equal(clientEditComment.status, 200);

        const adminDeleteComment = await apiRequest(
            `/blog/${encodeURIComponent(tempPostId)}/comments/${encodeURIComponent(commentId)}`,
            {
                method: 'DELETE',
                token: adminToken
            }
        );
        assert.equal(adminDeleteComment.status, 200);

        const unapproved = await apiRequest(`/blog/${encodeURIComponent(tempPostId)}/status`, {
            method: 'PATCH',
            token: adminToken,
            body: { is_approved: false }
        });
        assert.equal(unapproved.status, 200);
        assert.equal(unapproved.data?.data?.is_approved, false);
    } finally {
        if (tempPostId) {
            const delPost = await apiRequest(`/blog/${encodeURIComponent(tempPostId)}`, {
                method: 'DELETE',
                token: adminToken
            });
            assert.equal(delPost.status, 200);
        }
    }
});

test('INT-12: CRUD de Productos y Usuarios + listado GET /orders para Vendedor/Admin', async () => {
    assert.ok(clientToken, 'Requiere token de cliente de INT-04');
    const { token: sellerToken } = await loginStaff('TEST_SELLER_EMAIL', 'TEST_SELLER_PASSWORD', 3, 'Vendedor');
    const { token: adminToken, user: adminUser } = await loginStaff(
        'TEST_ADMIN_EMAIL',
        'TEST_ADMIN_PASSWORD',
        4,
        'Administrador'
    );

    const ordersAdmin = await apiRequest('/orders', { token: adminToken });
    assert.equal(ordersAdmin.status, 200);
    assert.ok(Array.isArray(ordersAdmin.data?.data));

    const ordersSeller = await apiRequest('/orders', { token: sellerToken });
    assert.equal(ordersSeller.status, 200);
    assert.ok(Array.isArray(ordersSeller.data?.data));

    const ordersClient = await apiRequest('/orders', { token: clientToken });
    assert.equal(ordersClient.status, 403);

    let tempProductId = null;
    let tempUserId = null;

    try {
        const suffix = Date.now();
        const createdProduct = await apiRequest('/products', {
            method: 'POST',
            token: adminToken,
            body: {
                sku: `QA-SKU-${suffix}`,
                name: `Producto QA ${suffix}`,
                brand: 'Bike Store QA',
                description: 'Producto temporal de integración QA',
                price: 499,
                stock: 5
            }
        });
        assert.equal(createdProduct.status, 201);
        tempProductId = createdProduct.data?.data?.id;
        assert.ok(tempProductId);

        const productDetail = await apiRequest(`/products/${encodeURIComponent(tempProductId)}`);
        assert.equal(productDetail.status, 200);

        const updatedProduct = await apiRequest(`/products/${encodeURIComponent(tempProductId)}`, {
            method: 'PUT',
            token: adminToken,
            body: { price: 549, stock: 7 }
        });
        assert.equal(updatedProduct.status, 200);

        const deletedProduct = await apiRequest(`/products/${encodeURIComponent(tempProductId)}`, {
            method: 'DELETE',
            token: adminToken
        });
        assert.equal(deletedProduct.status, 200);
        tempProductId = null;

        const createdUser = await apiRequest('/admin/users', {
            method: 'POST',
            token: adminToken,
            body: {
                email: `qa.admin.user.${suffix}@storemx.test`,
                password: 'QaUserPass123!',
                first_name: 'Usuario',
                last_name: 'TemporalQA',
                role_id: 2
            }
        });
        assert.equal(createdUser.status, 201);
        tempUserId = createdUser.data?.data?.id;
        assert.ok(tempUserId);

        const fetchedUser = await apiRequest(`/admin/users/${encodeURIComponent(tempUserId)}`, {
            token: adminToken
        });
        assert.equal(fetchedUser.status, 200);

        const updatedUser = await apiRequest(`/admin/users/${encodeURIComponent(tempUserId)}`, {
            method: 'PUT',
            token: adminToken,
            body: { first_name: 'UsuarioEditadoQA' }
        });
        assert.equal(updatedUser.status, 200);

        const selfDeleteGuard = await apiRequest(`/admin/users/${encodeURIComponent(adminUser.id)}`, {
            method: 'DELETE',
            token: adminToken
        });
        assert.equal(selfDeleteGuard.status, 400);
    } finally {
        if (tempProductId) {
            await apiRequest(`/products/${encodeURIComponent(tempProductId)}`, {
                method: 'DELETE',
                token: adminToken
            });
        }
        if (tempUserId) {
            const delUser = await apiRequest(`/admin/users/${encodeURIComponent(tempUserId)}`, {
                method: 'DELETE',
                token: adminToken
            });
            assert.equal(delUser.status, 200);
        }
    }
});
