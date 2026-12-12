# Etapa 0 — Matriz de Pruebas, Entornos y Criterios (Store MX)

Este documento define la estrategia, entornos, roles y formato oficial de registro para ejecutar las pruebas reales del proyecto **Bike Store MX (`store-mx-frontend` + `store-mx-backend`)**.

---

## 1. Etapas del Plan de Pruebas

| Etapa | Alcance | Documento de Reporte |
| :--- | :--- | :--- |
| **Etapa 0** | Documentación base, entornos, roles, reglas y formato de evidencia | `00-matriz-y-entorno.md` |
| **Etapa 1** | Pruebas unitarias (`node --test`), integración (`/api/v1/...`), sistema y aceptación | `01-unitarias-e-integracion.md` (y siguientes) |
| **Etapa 2** | Pruebas funcionales, seguridad (JWT/RBAC/XSS), usabilidad y compatibilidad | Por generar en Etapa 2 |
| **Etapa 3** | Pruebas de caja negra, caja blanca y caja gris | Por generar en Etapa 3 |
| **Etapa 4** | Pruebas manuales (checklist navegador) y automatizadas (scripts/runners) | Por generar en Etapa 4 |

---

## 2. Entornos de Ejecución

### Backend (`store-mx-backend/`)
- **URL base API:** `http://localhost:3000/api/v1`
- **Health check público:** `GET http://localhost:3000/api/v1/health`
- **Comando de arranque:** `npm run dev` (o `npm start`) dentro de `store-mx-backend/`
- **Base de datos:** Supabase PostgreSQL (configurada mediante `.env`, nunca versionada en Git).

### Frontend (`store-mx-frontend/`)
- **Vistas HTML (`views/`):** `index.html`, `login.html`, `catalog.html`, `product.html`, `blog.html`, `cart.html`, `checkout.html`, `orders.html`, `favorites.html`, `support.html`, `profile.html`, `seller.html`, `admin.html`, `maintenance.html`.
- **Módulos JS (`js/`):** `api.js`, `layout.js`, `auth.js`, `index.js`, `catalog.js`, `product.js`, `blog.js`, `cart.js`, `checkout.js`, `orders.js`, `favorites.js`, `support.js`, `profile.js`, `seller.js`, `admin.js`, `maintenance.js`.
- **Estilos (`css/`):** `theme.css` (única hoja de estilos con variables oficiales).
- **Servidor estático recomendado:** `npx serve store-mx-frontend -l 5500` o extensión Live Server apuntando a `http://localhost:5500/views/index.html`.
- **Runner de pruebas Node.js:** `node --test store-mx-frontend/tests/unit.test.js` (Node.js `v24.15.0` o superior).

---

## 3. Roles y Matriz de Acceso (RBAC)

| Rol | `role_id` | Vistas Permitidas | Rutas Backend Principales |
| :--- | :---: | :--- | :--- |
| **Visitante** | `1` (sin sesión) | `index.html`, `login.html`, `catalog.html`, `product.html`, `blog.html`, `cart.html` (invitado) | `/auth/*`, `GET /products`, `GET /blog`, `GET /blog/:id/comments`, `GET /health` |
| **Cliente** | `2` | Todas las públicas + `cart.html`, `checkout.html`, `orders.html`, `favorites.html`, `support.html`, `profile.html` | `/cart/*`, `/favorites/*`, `/orders/checkout`, `/orders/my-orders`, `/payments/intent`, `/tickets/*`, `POST /blog/:id/comments`, `GET /auth/perfil` |
| **Vendedor** | `3` | Públicas + `seller.html`, `profile.html` | `GET /tickets`, `/tickets/:id/messages`, `PATCH /orders/:id/status`, `POST /blog`, `GET /auth/perfil` |
| **Administrador** | `4` | Públicas + `admin.html`, `profile.html` | `GET /admin/users`, `PATCH /admin/users/:id/role`, `POST /products`, `PATCH /blog/:id/approve`, `GET/POST /tickets*`, `PATCH /orders/:id/status`, `GET /auth/perfil` |
| **Técnico** | `5` | Públicas + `maintenance.html`, `profile.html` | `GET /admin/health`, `GET /admin/logs`, `GET /auth/perfil` |

---

## 4. Reglas de Calidad Auditadas (`AGENT_RULES.md`)

1. **Cero estilos en línea:** Prohibidos atributos `style="..."` y bloques `<style>` en HTML/JS.
2. **Cero diálogos nativos:** Prohibidos `alert()`, `confirm()` y `prompt()`; usar banners `.alert-banner`, modales estilizados y `StoreMX.UI.mostrarToast`.
3. **Estética Store MX:** Uso exclusivo de variables CSS definidas en `store-mx-frontend/css/theme.css`.
4. **Seguridad:** Sin secretos en frontend, prevención de XSS mediante `textContent` / `createElement`, protección de rutas por `role_id` y validación de redirecciones relativas seguras.
5. **Integridad del backend:** No modificar archivos de `store-mx-backend/` durante las pruebas de frontend.

---

## 5. Formato Estándar de Registro de Resultados

Cada caso de prueba documentado en las etapas 1 a 4 debe registrar:

```markdown
| ID | Tipo | Caso / Objetivo | Estado | Evidencia / Resultado | Comandos o Pasos |
| :--- | :--- | :--- | :---: | :--- | :--- |
| PRU-XX | Unitaria / Integración | Descripción breve | PASS / FAIL / PENDIENTE | Salida observada o código HTTP | Comando exacto o pasos |
```
