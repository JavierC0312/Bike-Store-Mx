# Etapa 0 — Matriz de Pruebas, Entornos y Criterios (Bike Store MX)

Este documento define la estrategia, entornos, roles y formato oficial de registro para ejecutar las pruebas reales del proyecto **Bike Store MX (`store-mx-frontend` + `store-mx-backend`)**.

---

## 1. Etapas del Plan de Pruebas

| Etapa | Alcance | Documento de Reporte |
| :--- | :--- | :--- |
| **Etapa 0** | Documentación base, entornos, roles, reglas y formato de evidencia | [`00-matriz-y-entorno.md`](00-matriz-y-entorno.md) |
| **Etapa 1** | Pruebas unitarias (`node --test`), integración (`/api/v1/...`), sistema y aceptación | [`01-unitarias-e-integracion.md`](01-unitarias-e-integracion.md) y [`02-sistema-y-aceptacion.md`](02-sistema-y-aceptacion.md) |
| **Etapa 2** | Pruebas funcionales, seguridad (JWT/RBAC/XSS/DOMPurify), usabilidad y compatibilidad | [`03-funcionales-seguridad-usabilidad-compatibilidad.md`](03-funcionales-seguridad-usabilidad-compatibilidad.md) |
| **Etapa 3** | Pruebas de caja negra, caja blanca y caja gris | [`04-caja-negra-blanca-gris.md`](04-caja-negra-blanca-gris.md) |
| **Etapa 4** | Pruebas manuales (checklist navegador) y automatizadas (scripts/runners) | [`05-manuales-y-automatizadas.md`](05-manuales-y-automatizadas.md) |

---

## 2. Entornos de Ejecución

### Backend (`store-mx-backend/`)
- **URL base API:** `http://localhost:3000/api/v1`
- **Health check público:** `GET http://localhost:3000/api/v1/health`
- **Comando de arranque:** `npm run dev` (o `npm start`) dentro de `store-mx-backend/`
- **Base de datos:** Supabase PostgreSQL (configurada mediante `.env`, nunca versionada en Git).
- **Límite de payload configurado:** `express.json({ limit: '10mb' })` y `express.urlencoded({ extended: true, limit: '10mb' })`.

### Frontend (`store-mx-frontend/`)
- **Vistas HTML (`views/`, `14` archivos):** `index.html`, `login.html`, `catalog.html`, `product.html`, `blog.html`, `cart.html`, `checkout.html`, `orders.html`, `favorites.html`, `support.html`, `profile.html`, `seller.html`, `admin.html`, `maintenance.html`.
- **Módulos JS (`js/`, `18` archivos):** `api.js`, `layout.js`, `auth.js`, `index.js`, `catalog.js`, `product.js`, `blog.js`, `cart.js`, `checkout.js`, `orders.js`, `favorites.js`, `support.js`, `profile.js`, `seller.js`, `admin.js`, `maintenance.js`, `charts.js`, `editor.js`.
- **Librerías CDN (jsDelivr):** `Chart.js 4.4.7`, `Quill 2.0.3`, `Mammoth.js 1.8.0` y `DOMPurify 3.2.4`.
- **Multimedia local (`assets/`):** `11` imágenes en `assets/img/` y video `assets/video/hero-cycling.mp4` con fallbacks locales por categoría en `StoreMX.UI`.
- **Estilos (`css/`):** `theme.css` (única hoja de estilos con variables oficiales, `28` media queries y clase editorial `.blog-rich-document`).
- **Servidor estático recomendado:** `npx serve store-mx-frontend -l 5500` apuntando a `http://localhost:5500/views/index.html`.
- **Ejecutor maestro QA en Node.js:** `node store-mx-frontend/tests/run-all.mjs` (Node.js `v24.15.0` o superior; credenciales staff en `store-mx-frontend/tests/.env.test`, ignorado por Git).

---

## 3. Roles y Matriz de Acceso (RBAC)

| Rol | `role_id` | Vistas Permitidas | Rutas Backend Principales |
| :--- | :---: | :--- | :--- |
| **Visitante** | `1` (sin sesión) | `index.html`, `login.html`, `catalog.html`, `product.html`, `blog.html`, `cart.html` (invitado) | `/auth/*`, `GET /products`, `GET /products/:id`, `GET /blog`, `GET /blog/:postId`, `GET /blog/:postId/comments`, `GET /health` |
| **Cliente** | `2` | Todas las públicas + `cart.html`, `checkout.html`, `orders.html`, `favorites.html`, `support.html`, `profile.html` | `/cart/*`, `/favorites/*`, `/orders/checkout`, `/orders/my-orders`, `/payments/intent`, `/tickets/*`, `POST/PUT/PATCH/DELETE /blog/:postId/comments*` (propios, con anti-spam `429`), `GET /auth/perfil` |
| **Vendedor** | `3` | Públicas + `seller.html`, `profile.html` | `GET /tickets`, `/tickets/:id/messages`, `GET /orders`, `PATCH /orders/:id/status`, `GET /blog/manage`, `POST/PUT/PATCH/DELETE /blog*` (propios), `GET /auth/perfil` |
| **Administrador** | `4` | Públicas + `admin.html`, `profile.html` | `GET/POST/PUT/PATCH/DELETE /admin/users*`, `PATCH /admin/users/:id/role`, `GET/POST/PUT/PATCH/DELETE /products*`, `GET /blog/manage`, `POST/PUT/PATCH/DELETE /blog*`, `PATCH /blog/:postId/approve`, `PATCH /blog/:postId/status`, `DELETE /blog/:postId/comments/:commentId` *(no puede editar comentarios de terceros -> `403`)*, `GET/POST /tickets*`, `GET /orders`, `PATCH /orders/:id/status`, `GET /auth/perfil` |
| **Técnico** | `5` | Públicas + `maintenance.html`, `profile.html` | `GET /admin/health`, `GET /admin/logs`, `GET /auth/perfil` |

---

## 4. Reglas de Calidad Auditadas (`AGENT_RULES.md`)

1. **Cero estilos en línea:** Prohibidos atributos `style="..."` y bloques `<style>` en HTML/JS.
2. **Cero diálogos nativos:** Prohibidos `alert()`, `confirm()` y `prompt()`; usar banners `.alert-banner`, modales estilizados (`role="dialog"`) y `StoreMX.UI.mostrarToast`.
3. **Estética Bike Store MX:** Uso exclusivo de variables CSS definidas en `store-mx-frontend/css/theme.css`.
4. **Seguridad:** Sin secretos en frontend, prevención de XSS mediante `textContent`/`createElement` y `DOMPurify` en contenido enriquecido del blog, protección de rutas por `role_id`, reglas anti-spam en comentarios y validación de redirecciones relativas seguras.
5. **Integridad del backend:** Contratos REST documentados y validados sin exponer `password_hash` ni trazas internas.

---

## 5. Formato Estándar de Registro de Resultados

```markdown
| ID | Tipo | Caso / Objetivo | Estado | Evidencia / Resultado | Comandos o Pasos |
| :--- | :--- | :--- | :---: | :--- | :--- |
| PRU-XX | Unitaria / Integración | Descripción breve | PASS / FAIL / PENDIENTE | Salida observada o código HTTP | Comando exacto o pasos |
```
