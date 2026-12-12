# Etapa 1 — Pruebas Unitarias y de Integración (Store MX)

Registro de ejecución de la suite unitaria en Node.js (`store-mx-frontend/tests/unit.test.js`) y matriz de pruebas de integración real contra la API REST `http://localhost:3000/api/v1`.

---

## 1. Pruebas Unitarias Ejecutadas (`node --test`)

- **Comando ejecutado:** `node --test store-mx-frontend/tests/unit.test.js`
- **Entorno:** Node.js `v24.15.0`
- **Resultado global:** `9` pruebas ejecutadas, `9` `PASS`, `0` `FAIL` (`100.3098 ms`).

| ID | Tipo | Caso / Objetivo | Estado | Evidencia / Resultado | Comandos o Pasos |
| :--- | :--- | :--- | :---: | :--- | :--- |
| UNI-01 | Unitaria | `StoreMX.Auth`: limpieza de JSON corrupto y rechazo de arreglos en `localStorage` | PASS | `obtenerUsuario()` retorna `null` y elimina clave corrupta (`1.7085 ms`) | `node --test store-mx-frontend/tests/unit.test.js` |
| UNI-02 | Unitaria | `StoreMX.Auth`: `guardarSesion`, resolución de roles `1..5` y `cerrarSesion` | PASS | Emite `storemx:session-changed` y redirige a `login.html?sesion=cerrada` (`0.945 ms`) | `node --test store-mx-frontend/tests/unit.test.js` |
| UNI-03 | Unitaria | `StoreMX.API`: inyección de `Authorization: Bearer` y omisión con `conAuth: false` | PASS | Cabeceras y URL `/api/v1/cart/add` y `/api/v1/products` verificadas (`1.6263 ms`) | `node --test store-mx-frontend/tests/unit.test.js` |
| UNI-04 | Unitaria | `StoreMX.API`: manejo de `401` limpiando sesión y emitiendo `storemx:unauthorized` | PASS | Rechaza con `status: 401`, limpia token y dispara evento (`1.1838 ms`) | `node --test store-mx-frontend/tests/unit.test.js` |
| UNI-05 | Unitaria | `StoreMX.UI`: navbar dinámico por rol (`Visitante` y `Técnico` rol `5`) y enlace activo | PASS | Marca `.is-active` en `index.html` y `maintenance.html` (`2.6528 ms`) | `node --test store-mx-frontend/tests/unit.test.js` |
| UNI-06 | Unitaria | Cálculos en MXN y umbral de envío gratuito (`>= $1,500 MXN`) | PASS | Subtotal `$1,000` -> envío `$199`; `$1,500` -> envío `$0` (`12.4863 ms`) | `node --test store-mx-frontend/tests/unit.test.js` |
| UNI-07 | Unitaria | Búsqueda sin acentos y ordenamiento por precio en catálogo | PASS | `"montana"` encuentra `"Montaña"` y orden ascendente `[3, 2, 1]` (`0.7601 ms`) | `node --test store-mx-frontend/tests/unit.test.js` |
| UNI-08 | Unitaria | Validación de redirecciones seguras (anti open-redirect) y CP de 5 dígitos | PASS | Bloquea `https://`, `//` y `javascript:` (`0.2322 ms`) | `node --test store-mx-frontend/tests/unit.test.js` |
| UNI-09 | Auditoría | Reglas `AGENT_RULES.md` en todas las vistas `views/*.html` y scripts `js/*.js` | PASS | `0` coincidencias de `style=`, `<style>`, `alert`, `confirm`, `prompt` (`9.3609 ms`) | `node --test store-mx-frontend/tests/unit.test.js` |

---

## 2. Pruebas de Integración Real contra `/api/v1/...`

> **Nota de estado:** Las siguientes pruebas requieren tener `store-mx-backend` encendido en `http://localhost:3000` (`npm run dev`) con conexión a Supabase y cuentas de prueba por rol (`2`, `3`, `4`, `5`).

| ID | Tipo | Endpoint / Flujo | Rol | Estado | Resultado Esperado | Pasos / Verificación |
| :--- | :--- | :--- | :---: | :---: | :--- | :--- |
| INT-01 | Integración | `GET /api/v1/health` | Público | PENDIENTE | HTTP `200`, `{ status: 'success' }` | Invocar desde `maintenance.js` o `curl http://localhost:3000/api/v1/health` |
| INT-02 | Integración | `POST /api/v1/auth/register` y `POST /api/v1/auth/login` | Visitante | PENDIENTE | HTTP `201`/`200` con `{ token, user }` y guardado en `localStorage` | Probar registro/login en `views/login.html` |
| INT-03 | Integración | `GET /api/v1/auth/perfil` | Roles `2..5` | PENDIENTE | HTTP `200` con `datosUsuarioDelToken` (`id`, `role`) | Abrir `views/profile.html` con sesión activa |
| INT-04 | Integración | `GET /api/v1/products` | Público | PENDIENTE | HTTP `200` con arreglo `data` y `categories(name)` | Abrir `views/catalog.html` y `views/product.html?id=...` |
| INT-05 | Integración | `GET /api/v1/favorites` y `POST /api/v1/favorites/toggle` | Cliente (`2`) | PENDIENTE | HTTP `200` alternando estado `added: true/false` | Marcar/quitar favorito en `catalog.html` y `favorites.html` |
| INT-06 | Integración | `GET /api/v1/cart`, `POST /api/v1/cart/add`, `DELETE /api/v1/cart/remove/:productId` | Cliente (`2`) | PENDIENTE | Sincronización de `storemx_cart_guest` y cálculo de subtotal | Agregar en `catalog.html`, editar en `cart.html` |
| INT-07 | Integración | `POST /api/v1/orders/checkout` + `POST /api/v1/payments/intent` + `GET /api/v1/orders/my-orders` | Cliente (`2`) | PENDIENTE | Orden `201` (`pendiente`), intención `200` (`stripe`/`paypal`/`mercadopago`) y listado en `orders.html` | Completar `views/checkout.html` y abrir `views/orders.html` |
| INT-08 | Integración | `GET /api/v1/tickets`, `POST /api/v1/tickets`, `GET/POST /api/v1/tickets/:id/messages` | Cliente (`2`) y Vendedor (`3`) | PENDIENTE | Creación de ticket `201`, chat bidireccional y visualización por rol | Abrir ticket en `support.html` y responder en `seller.html` |
| INT-09 | Integración | `GET /api/v1/blog`, `POST /api/v1/blog`, `PATCH /api/v1/blog/:id/approve`, `POST /api/v1/blog/:id/comments` | Roles `3`, `4`, `2` | PENDIENTE | Vendedor crea (`201`), Admin aprueba (`200`), Cliente comenta (`201`) | Flujo completo entre `seller.html`, `admin.html` y `blog.html` |
| INT-10 | Integración | `PATCH /api/v1/orders/:id/status` | Vendedor (`3`) / Admin (`4`) | PENDIENTE | HTTP `200` actualizando estado y `tracking_code` | Actualizar pedido en `seller.html` o `admin.html` |
| INT-11 | Integración | `GET /api/v1/admin/users`, `PATCH /api/v1/admin/users/:id/role`, `POST /api/v1/products` | Admin (`4`) | PENDIENTE | Listado de usuarios, cambio de rol (`200`) y alta de producto (`201`) | Ejecutar desde pestañas de `views/admin.html` |
| INT-12 | Integración | `GET /api/v1/admin/health` y `GET /api/v1/admin/logs` | Técnico (`5`) | PENDIENTE | HTTP `200` con latencia BD, RAM, uptime y `system_logs` | Abrir `views/maintenance.html` y pulsar **Refrescar diagnóstico** |
