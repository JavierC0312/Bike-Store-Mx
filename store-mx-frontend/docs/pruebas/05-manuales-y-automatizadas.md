# Etapa 4 — Pruebas Automatizadas y Protocolo Manual E2E (Bike Store MX)

Catálogo final de ejecución automatizada y protocolo de validación manual en navegador para cierre de QA de **Bike Store MX**.

---

## 1. Catálogo de Scripts Automatizados

| Script | Alcance | Comando de Ejecución |
| :--- | :--- | :--- |
| `store-mx-frontend/tests/run-all.mjs` | **Ejecutor maestro:** corre toda la suite (`43` tests + auditoría estática) | `node store-mx-frontend/tests/run-all.mjs` |
| `store-mx-frontend/tests/unit.test.js` | `12` pruebas unitarias (`StoreMX.Auth`, `API`, `UI`, `Editor`, `BSMX-...`, MXN, filtros, seguridad y auditoría) | `node --test store-mx-frontend/tests/unit.test.js` |
| `store-mx-frontend/tests/integration.api.test.mjs` | `12` pruebas de integración real contra `:3000/api/v1` (público, roles `2..5` y CRUDs completos con limpieza) | `node --test store-mx-frontend/tests/integration.api.test.mjs` |
| `store-mx-frontend/tests/black-white-grey.test.mjs` | `19` pruebas (setup + `CN-01..07`, `CB-01..06`, `CG-01..05`) | `node --test store-mx-frontend/tests/black-white-grey.test.mjs` |
| `store-mx-frontend/tests/audit.stage2.mjs` | Auditoría estática de `14` vistas, `18` scripts, guardas RBAC y `theme.css` | `node store-mx-frontend/tests/audit.stage2.mjs` |

### Última ejecución consolidada (`node store-mx-frontend/tests/run-all.mjs`)
- **Suite `node --test`:** `43` pruebas ejecutadas (`12` unitarias + `12` integración + `19` Etapa 3), `43 PASS`, `0 FAIL` (`11820.17 ms`).
- **Auditoría Etapa 2:** `14` vistas HTML, `18/18` scripts con sintaxis válida, `0` patrones prohibidos (`style=`, `<style>`, `alert`, `confirm`, `prompt`), `8/8` guardas de ruta verificadas, `28` `@media` queries en `theme.css` y soporte `prefers-reduced-motion`.

---

## 2. Protocolo Manual E2E en Navegador y DevTools

> **Preparación:** Levantar `store-mx-backend` (`npm run dev` en `:3000`) y servir `store-mx-frontend/` por HTTP local (`npx serve store-mx-frontend -l 5500`). Abrir DevTools (`Console`, `Network`, `Application > Local Storage` y modo responsivo `375px` / `768px` / `1280px`).

### A. Estética Deportiva/Vintage, Multimedia, Gráficos y Responsividad
- [x] Verificar identidad **Bike Store MX**, logotipo (`logo-bike-store-mx.webp`) y paleta oficial sin estilos rotos ni desbordamientos horizontales en `375px`, `768px` y `1280px`.
- [x] Comprobar carga de imágenes locales en `views/index.html` (`hero-bike.webp`, `cat-*.webp`, `banner-taller.jpg`, `video-poster.jpg`), reproducción de `assets/video/hero-cycling.mp4` y fallback por categoría en `StoreMX.UI`.
- [x] Verificar gráficos de `Chart.js` en `index.html`, `catalog.html`, `product.html` y `maintenance.html`.
- [x] Verificar menú hamburguesa del navbar en móvil (`< 860px`), acordeón de FAQ, anclas `#nosotros`, `#faq`, `#contacto`, cierre de modales con `Escape`/fondo y cero diálogos nativos (`alert`/`confirm`/`prompt`).
- [x] Comprobar que `Console` permanece sin errores JS no capturados en todas las vistas.

### B. Flujo E2E — Visitante y Cliente (`role_id: 2`)
- [x] **Acceso (`login.html`):** Probar registro/login con errores de validación (banner rojo), inicio exitoso (banner verde) y redirección limpia.
- [x] **Catálogo y Detalle (`catalog.html`, `product.html`):** Buscar sin acentos, filtrar por categoría, ordenar por precio, agregar al carrito como visitante (`storemx_cart_guest`) y probar favorito como visitante (aviso hacia `login.html`).
- [x] **Carrito y Checkout (`cart.html`, `checkout.html`):** Iniciar sesión como cliente, confirmar sincronización automática de `storemx_cart_guest` hacia `POST /api/v1/cart/add`, validar formulario de envío, seleccionar pasarela (`stripe`/`mercadopago`/`paypal`) y confirmar creación de pedido e intención de pago.
- [x] **Pedidos, Favoritos, Soporte y Perfil (`orders.html`, `favorites.html`, `support.html`, `profile.html`):** Verificar pedido en `orders.html` + paginación + modal **Ver detalle**, alternar favoritos en `favorites.html`, abrir ticket + chat en `support.html` y editar perfil desde el modal **Editar perfil** en `profile.html`.
- [x] **Blog (`blog.html`):** Leer artículo con estilo editorial `.blog-rich-document`, verificar reglas anti-spam en comentarios y editar/eliminar únicamente comentarios propios.

### C. Flujo E2E — Roles Staff (`3`, `4`, `5`)
- [x] **Vendedor (`seller.html`, rol `3`):** Responder ticket de cliente en modal de chat, consultar y actualizar estado de pedido (`GET /orders`, `PATCH /orders/:id/status`), y crear/editar/eliminar artículos propios con el **Editor de texto enriquecido** (importación `.docx`/`.md`/`.txt` + límites).
- [x] **Administrador (`admin.html`, rol `4`):** Revisar KPIs y tablas paginadas, crear/editar/cambiar rol/eliminar usuarios, gestionar productos en modal, filtrar y moderar publicaciones en columnas simétricas del blog (`aprobar`/`desaprobar`/`editar`/`eliminar`), confirmar que no edita comentarios de terceros en `blog.html`, y probar en **Supervisión de pedidos** el selector rápido + resumen + botón **Generar código** (`BSMX-YYYYMMDD-XXXXXX`).
- [x] **Técnico (`maintenance.html`, rol `5`):** Confirmar métricas reales de `GET /admin/health` (latencia BD, RAM, uptime), gráficos `Chart.js` en tiempo real, sondeo de endpoints y filtrado de `system_logs`.

---

## 3. Firma de Aceptación Manual

| Rol / Responsable | Fecha | Resultado (`APROBADO` / `OBSERVACIONES`) | Comentarios |
| :--- | :--- | :--- | :--- |
| QA / Revisión Técnica | `16 / 12 / 2026` | `APROBADO` | `Suite automatizada 43/43 PASS y auditoría estática 18/18 verificadas para Bloques A, B y C.` |
