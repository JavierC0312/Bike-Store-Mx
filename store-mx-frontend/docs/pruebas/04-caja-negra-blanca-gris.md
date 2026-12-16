# Etapa 3 — Pruebas de Caja Negra, Caja Blanca y Caja Gris (Bike Store MX)

Registro de ejecución automatizada mediante `store-mx-frontend/tests/black-white-grey.test.mjs` contra `http://localhost:3000/api/v1` y los módulos de `store-mx-frontend/js/`.

- **Comando ejecutado:** `node store-mx-frontend/tests/run-all.mjs` (incluye `store-mx-frontend/tests/black-white-grey.test.mjs`)
- **Resultado parcial Etapa 3:** `19` pruebas ejecutadas (Setup + `CN-01..07`, `CB-01..06`, `CG-01..05`), `19 PASS`, `0 FAIL`.
- **Resultado global de la suite completa:** `43` pruebas ejecutadas (`Unitarias + Integración + Etapa 3`), `43 PASS`, `0 FAIL` (`11820.17 ms`).

---

## 1. Caja Negra (Entradas Límite y Erróneas)

| ID | Técnica | Caso / Entrada | Estado | Evidencia / HTTP Observado |
| :--- | :--- | :--- | :---: | :--- |
| CN-01 | Caja Negra | `POST /api/v1/auth/register` con campos obligatorios faltantes | PASS | HTTP `400`, `status: "error"` (`2.767 ms`) |
| CN-02 | Caja Negra | `POST /api/v1/cart/add` con cantidad `0` y negativa `-3` | PASS | HTTP `400` en ambos casos (`7.2627 ms`) |
| CN-03 | Caja Negra | `POST /api/v1/cart/add` con `productId` inexistente (`00000000-...`) | PASS | HTTP `400` (`167.4565 ms`) |
| CN-04 | Caja Negra | `POST /api/v1/cart/add` solicitando `stock + 1000` | PASS | HTTP `400` con mensaje de stock insuficiente (`142.7232 ms`) |
| CN-05 | Caja Negra | `POST /api/v1/orders/checkout` con dirección incompleta | PASS | HTTP `400` (`2.7591 ms`) |
| CN-06 | Caja Negra | Ruta inexistente `GET /api/v1/no-existe-qa` | PASS | HTTP `404` (`3.6014 ms`) |
| CN-07 | Caja Negra | `POST /api/v1/blog` con título de `201` caracteres (límite máx. `200`) | PASS | HTTP `400` (`221.0199 ms`) |

---

## 2. Caja Blanca (Cobertura de Ramas Internas en Frontend)

| ID | Técnica | Rama / Lógica Cubierta | Estado | Evidencia Observada |
| :--- | :--- | :--- | :---: | :--- |
| CB-01 | Caja Blanca | `api.js`: `construirUrl` (relativa/absoluta) y `body` (`FormData` vs JSON) | PASS | Prefija `/api/v1/`, respeta `https://` y omite `Content-Type` en `FormData` (`3.523 ms`) |
| CB-02 | Caja Blanca | `api.js`: `obtenerRolUsuario` (`null`, `role_id`, `roles.name`, rol desconocido) | PASS | Resuelve `1`, `3`, `5` y respaldo `2` (`1.3946 ms`) |
| CB-03 | Caja Blanca | `api.js`: respuesta HTTP `500` con cuerpo no-JSON | PASS | No falla en `response.json().catch()` y lanza `Error` con `status: 500` (`2.0175 ms`) |
| CB-04 | Caja Blanca | Fusión parcial de `storemx_cart_guest` con `Promise.allSettled` | PASS | Conserva únicamente ítems rechazados por stock (`0.9793 ms`) |
| CB-05 | Caja Blanca | Fallback de imagen en `catalog.js`, `product.js` y `favorites.js` | PASS | Los 3 módulos escuchan `error` en `<img>` y llaman `crearFallbackImagen` (`0.9162 ms`) |
| CB-06 | Caja Blanca | `editor.js`: sanitización anti-XSS sin `DOMPurify` y rechazo de extensiones no válidas (`.exe`) | PASS | Remueve `<script>` y `style=`; rechaza con `Formato no compatible` (`2.404 ms`) |

---

## 3. Caja Gris (Manipulación de Estados, JWT y RBAC)

| ID | Técnica | Escenario / Estado Manipulado | Estado | Evidencia / HTTP Observado |
| :--- | :--- | :--- | :---: | :--- |
| CG-01 | Caja Gris | `GET /api/v1/auth/perfil` con token malformado o firma falsa | PASS | HTTP `401` en ambos tokens inválidos (`6.4026 ms`) |
| CG-02 | Caja Gris | Escalamiento horizontal en `GET /api/v1/tickets/0/messages` como Cliente (`2`) | PASS | HTTP `403` (`138.5573 ms`) |
| CG-03 | Caja Gris | Escalamiento vertical desde Cliente (`2`) en `PATCH /blog/1/approve`, `PATCH /orders/1/status` y `PATCH /admin/users/1/role` | PASS | HTTP `403` en las 3 rutas administrativas/staff (`7.2386 ms`) |
| CG-04 | Caja Gris | `POST /api/v1/payments/intent` con `orderId` inexistente o no autorizado | PASS | HTTP `400` (`140.1356 ms`) |
| CG-05 | Caja Gris | Escalamiento RBAC en nuevos CRUDs (`GET /orders`, `GET /blog/manage`, `PATCH /blog/1/status`, `DELETE /products/1`, `DELETE /admin/users/1` como Cliente `2`; `PUT /blog/1/comments/1` como Admin `4`) | PASS | HTTP `403` en todos los intentos no autorizados (`214.3585 ms`) |
