# Etapa 3 — Pruebas de Caja Negra, Caja Blanca y Caja Gris (Store MX)

Registro de ejecución automatizada mediante `store-mx-frontend/tests/black-white-grey.test.mjs` contra `http://localhost:3000/api/v1` y los módulos de `store-mx-frontend/js/`.

- **Comando ejecutado:** `node --test store-mx-frontend/tests/black-white-grey.test.mjs` (y dentro de `node store-mx-frontend/tests/run-all.mjs`)
- **Resultado global de la suite completa:** `35` pruebas ejecutadas (`Unitarias + Integración + Etapa 3`), `35 PASS`, `0 FAIL`.

---

## 1. Caja Negra (Entradas Límite y Erróneas)

| ID | Técnica | Caso / Entrada | Estado | Evidencia / HTTP Observado |
| :--- | :--- | :--- | :---: | :--- |
| CN-01 | Caja Negra | `POST /api/v1/auth/register` con campos obligatorios faltantes | PASS | HTTP `400`, `status: "error"` (`1.6588 ms`) |
| CN-02 | Caja Negra | `POST /api/v1/cart/add` con cantidad `0` y negativa `-3` | PASS | HTTP `400` en ambos casos (`3.3832 ms`) |
| CN-03 | Caja Negra | `POST /api/v1/cart/add` con `productId` inexistente (`00000000-...`) | PASS | HTTP `400` (`137.2168 ms`) |
| CN-04 | Caja Negra | `POST /api/v1/cart/add` solicitando `stock + 1000` | PASS | HTTP `400` con mensaje de stock insuficiente (`129.1617 ms`) |
| CN-05 | Caja Negra | `POST /api/v1/orders/checkout` con dirección incompleta | PASS | HTTP `400` (`3.8314 ms`) |
| CN-06 | Caja Negra | Ruta inexistente `GET /api/v1/no-existe-qa` | PASS | HTTP `404` (`3.1129 ms`) |

---

## 2. Caja Blanca (Cobertura de Ramas Internas en Frontend)

| ID | Técnica | Rama / Lógica Cubierta | Estado | Evidencia Observada |
| :--- | :--- | :--- | :---: | :--- |
| CB-01 | Caja Blanca | `api.js`: `construirUrl` (relativa/absoluta) y `body` (`FormData` vs JSON) | PASS | Prefija `/api/v1/`, respeta `https://` y omite `Content-Type` en `FormData` (`2.2247 ms`) |
| CB-02 | Caja Blanca | `api.js`: `obtenerRolUsuario` (`null`, `role_id`, `roles.name`, rol desconocido) | PASS | Resuelve `1`, `3`, `5` y respaldo `2` (`1.4283 ms`) |
| CB-03 | Caja Blanca | `api.js`: respuesta HTTP `500` con cuerpo no-JSON | PASS | No falla en `response.json().catch()` y lanza `Error` con `status: 500` (`1.6265 ms`) |
| CB-04 | Caja Blanca | Fusión parcial de `storemx_cart_guest` con `Promise.allSettled` | PASS | Conserva únicamente ítems rechazados por stock (`0.6123 ms`) |
| CB-05 | Caja Blanca | Fallback de imagen en `catalog.js`, `product.js` y `favorites.js` | PASS | Los 3 módulos escuchan `error` en `<img>` y llaman `crearFallbackImagen` (`2.038 ms`) |

---

## 3. Caja Gris (Manipulación de Estados, JWT y RBAC)

| ID | Técnica | Escenario / Estado Manipulado | Estado | Evidencia / HTTP Observado |
| :--- | :--- | :--- | :---: | :--- |
| CG-01 | Caja Gris | `GET /api/v1/auth/perfil` con token malformado o firma falsa | PASS | HTTP `401` en ambos tokens inválidos (`3.6361 ms`) |
| CG-02 | Caja Gris | Escalamiento horizontal en `GET /api/v1/tickets/0/messages` como Cliente (`2`) | PASS | HTTP `403` (`127.5178 ms`) |
| CG-03 | Caja Gris | Escalamiento vertical desde Cliente (`2`) en `PATCH /blog/1/approve`, `PATCH /orders/1/status` y `PATCH /admin/users/1/role` | PASS | HTTP `403` en las 3 rutas administrativas/staff (`4.3118 ms`) |
| CG-04 | Caja Gris | `POST /api/v1/payments/intent` con `orderId` inexistente o no autorizado | PASS | HTTP `400` (`132.5012 ms`) |
