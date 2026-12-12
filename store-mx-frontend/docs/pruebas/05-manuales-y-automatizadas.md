# Etapa 4 — Pruebas Automatizadas y Protocolo Manual E2E (Store MX)

Catálogo final de ejecución automatizada y protocolo de validación manual en navegador para cierre de QA de **Bike Store MX**.

---

## 1. Catálogo de Scripts Automatizados

| Script | Alcance | Comando de Ejecución |
| :--- | :--- | :--- |
| `store-mx-frontend/tests/run-all.mjs` | **Ejecutor maestro:** corre toda la suite (`35` tests + auditoría estática) | `node store-mx-frontend/tests/run-all.mjs` |
| `store-mx-frontend/tests/unit.test.js` | `9` pruebas unitarias (`StoreMX.Auth`, `API`, `UI`, MXN, filtros, seguridad) | `node --test store-mx-frontend/tests/unit.test.js` |
| `store-mx-frontend/tests/integration.api.test.mjs` | `10` pruebas de integración real contra `:3000/api/v1` (público + roles `2..5`) | `node --test store-mx-frontend/tests/integration.api.test.mjs` |
| `store-mx-frontend/tests/black-white-grey.test.mjs` | `16` pruebas (setup + `CN-01..06`, `CB-01..05`, `CG-01..04`) | `node --test store-mx-frontend/tests/black-white-grey.test.mjs` |
| `store-mx-frontend/tests/audit.stage2.mjs` | Auditoría estática de `14` vistas, `16` scripts, guardas RBAC y `theme.css` | `node store-mx-frontend/tests/audit.stage2.mjs` |

### Última ejecución consolidada (`node store-mx-frontend/tests/run-all.mjs`)
- **Suite `node --test`:** `35` pruebas ejecutadas, `35 PASS`, `0 FAIL` (`4193.0182 ms`).
- **Auditoría Etapa 2:** `14` vistas HTML, `16/16` scripts con sintaxis válida, `0` patrones prohibidos, `8/8` guardas de ruta verificadas, `23` `@media` queries en `theme.css`.

---

## 2. Protocolo Manual E2E en Navegador y DevTools

> **Preparación:** Levantar `store-mx-backend` (`npm run dev` en `:3000`) y servir `store-mx-frontend/` por HTTP local (`npx serve store-mx-frontend -l 5500`). Abrir DevTools (`Console`, `Network`, `Application > Local Storage` y modo responsivo `375px` / `768px` / `1280px`).

### A. Estética Deportiva/Vintage, Responsividad y Exploratorio
- [x] Verificar paleta oficial (`#1b4332`, `#7f5539`, `#1a1a1a`, `#ffffff`, `#f8f9fa`, `#bc4749`) sin estilos rotos ni desbordamientos horizontales en `375px`, `768px` y `1280px`.
- [x] Comprobar carga de imágenes en `views/index.html` (`hero-bike.webp`, `cat-bicicletas.webp`, `cat-refacciones.webp`, `cat-accesorios.webp`) y fallback visual en productos sin `image_url`.
- [x] Verificar menú hamburguesa del navbar en móvil (`< 860px`), acordeón de FAQ, anclas `#nosotros`, `#faq`, `#contacto` y cero diálogos nativos (`alert`/`confirm`/`prompt`).
- [x] Comprobar que `Console` permanece sin errores JS no capturados en todas las vistas.

### B. Flujo E2E — Visitante y Cliente (`role_id: 2`)
- [x] **Acceso (`login.html`):** Probar registro/login con errores de validación (banner rojo), inicio exitoso (banner verde) y redirección limpia.
- [x] **Catálogo y Detalle (`catalog.html`, `product.html`):** Buscar sin acentos, filtrar por categoría, ordenar por precio, agregar al carrito como visitante (`storemx_cart_guest`) y probar favorito como visitante (aviso hacia `login.html`).
- [x] **Carrito y Checkout (`cart.html`, `checkout.html`):** Iniciar sesión como cliente, confirmar sincronización automática de `storemx_cart_guest` hacia `POST /api/v1/cart/add`, validar formulario de envío, seleccionar pasarela (`stripe`/`mercadopago`/`paypal`) y confirmar creación de pedido e intención de pago.
- [x] **Pedidos, Favoritos, Soporte y Perfil (`orders.html`, `favorites.html`, `support.html`, `profile.html`):** Verificar pedido en `orders.html` + modal **Ver detalle**, alternar favoritos en `favorites.html`, abrir ticket + chat en `support.html` y actualizar nombre en `profile.html` comprobando refresco en el navbar.

### C. Flujo E2E — Roles Staff (`3`, `4`, `5`)
- [x] **Vendedor (`seller.html`, rol `3`):** Responder ticket de cliente en modal de chat, actualizar estado de pedido (`PATCH /orders/:id/status`) y enviar artículo a revisión (`POST /blog`).
- [x] **Administrador (`admin.html`, rol `4`):** Revisar KPIs, cambiar rol de un usuario en modal, crear producto en modal (`POST /products`) y aprobar publicación (`PATCH /blog/:id/approve`).
- [x] **Técnico (`maintenance.html`, rol `5`):** Confirmar métricas reales de `GET /admin/health` (latencia BD, RAM, uptime), sondeo de endpoints y filtrado de `system_logs`.

---

## 3. Firma de Aceptación Manual

| Rol / Responsable | Fecha | Resultado (`APROBADO` / `OBSERVACIONES`) | Comentarios |
| :--- | :--- | :--- | :--- |
| QA / Revisión Técnica | `11 / 12 / 2026` | `APROBADO` | `A cumplido las expectativas esperadas` |
