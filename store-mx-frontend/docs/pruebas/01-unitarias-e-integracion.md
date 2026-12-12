# Etapa 1 — Pruebas Unitarias y de Integración (Store MX)

Registro de ejecución de la suite unitaria en Node.js (`store-mx-frontend/tests/unit.test.js`) y de las pruebas de integración real ejecutadas contra `http://localhost:3000/api/v1` (`store-mx-frontend/tests/integration.api.test.mjs`).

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

## 2. Pruebas de Integración Real Ejecutadas contra `http://localhost:3000/api/v1`

- **Comando ejecutado:** `node --test store-mx-frontend/tests/integration.api.test.mjs`
- **Entorno:** Backend Express en `http://localhost:3000/api/v1` conectado a Supabase PostgreSQL (credenciales staff cargadas localmente desde `store-mx-frontend/tests/.env.test`, ignorado por Git)
- **Resultado global:** `10` pruebas ejecutadas, `10` `PASS`, `0` `FAIL` (`4568.3033 ms`).

| ID | Tipo | Endpoint / Flujo | Rol | Estado | Evidencia / HTTP Observado | Comandos o Pasos |
| :--- | :--- | :--- | :---: | :---: | :--- | :--- |
| INT-01 | Integración | `GET /api/v1/health` | Público | PASS | HTTP `200`, `status: "success"` (`38.8092 ms`) | `node --test store-mx-frontend/tests/integration.api.test.mjs` |
| INT-02 | Integración | `GET /api/v1/products`, filtro inválido `min_price > max_price` y `GET /api/v1/blog` | Público | PASS | HTTP `200` en listados y `400` en rango inválido (`354.3879 ms`) | `node --test store-mx-frontend/tests/integration.api.test.mjs` |
| INT-03 | Integración | Protección sin token JWT en `/auth/perfil`, `/cart`, `/favorites`, `/orders/my-orders`, `/tickets`, `/admin/*` | Sin token | PASS | HTTP `401` en las 8 rutas protegidas (`10.047 ms`) | `node --test store-mx-frontend/tests/integration.api.test.mjs` |
| INT-04 | Integración | `POST /auth/login` inválido, `POST /auth/register` aislado y `GET /auth/perfil` | Cliente (`2`) | PASS | Login inválido `401`; registro `201` (`role_id: 2`); perfil `200` (`610.7657 ms`) | `node --test store-mx-frontend/tests/integration.api.test.mjs` |
| INT-05 | Integración | Bloqueo RBAC para Cliente (`2`) en `/admin/users`, `/admin/health`, `/admin/logs`, `POST /products`, `POST /blog`, `PATCH /orders/1/status` | Cliente (`2`) | PASS | HTTP `403` en las 6 rutas restringidas a staff (`8.6446 ms`) | `node --test store-mx-frontend/tests/integration.api.test.mjs` |
| INT-06 | Integración | Carrito (`GET`, `POST /cart/add`, `DELETE /cart/remove/:id`) y Favoritos (`POST /favorites/toggle`, `GET /favorites`) con limpieza | Cliente (`2`) | PASS | HTTP `200` en ciclo completo y limpieza final (`1435.2209 ms`) | `node --test store-mx-frontend/tests/integration.api.test.mjs` |
| INT-07 | Integración | `GET /orders/my-orders`, validación `POST /orders/checkout` carrito vacío, `GET /tickets`, validación `POST /tickets` asunto vacío | Cliente (`2`) | PASS | HTTP `200` en lecturas y `400` en validaciones (`416.7493 ms`) | `node --test store-mx-frontend/tests/integration.api.test.mjs` |
| INT-08 | Integración | Login rol `3`, `GET /auth/perfil`, `GET /tickets`, validaciones `POST /blog` y `PATCH /orders/0/status`, bloqueo RBAC `GET /admin/users` | Vendedor (`3`) | PASS | Login `200`, perfil `200`, tickets `200`, validaciones `400`, admin `403` (`338.8726 ms`) | `node --test store-mx-frontend/tests/integration.api.test.mjs` |
| INT-09 | Integración | Login rol `4`, `GET /auth/perfil`, `GET /admin/users`, validación `POST /products`, guardia auto-cambio de rol, bloqueo RBAC `GET /admin/logs` | Admin (`4`) | PASS | Login `200`, usuarios `200`, validaciones/guardia `400`, logs `403` (`326.8944 ms`) | `node --test store-mx-frontend/tests/integration.api.test.mjs` |
| INT-10 | Integración | Login rol `5`, `GET /auth/perfil`, `GET /admin/health` (BD + latencia), `GET /admin/logs`, bloqueo RBAC `GET /admin/users` | Técnico (`5`) | PASS | Login `200`, health `200` (`latencia_bd_ms` numérico), logs `200`, users `403` (`587.2818 ms`) | `node --test store-mx-frontend/tests/integration.api.test.mjs` |
