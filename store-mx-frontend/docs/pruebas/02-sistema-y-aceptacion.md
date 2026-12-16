# Etapa 1 — Pruebas de Sistema y Aceptación (Bike Store MX)

Escenarios end-to-end (E2E) de sistema y criterios de aceptación contrastados contra los bloques e hitos definidos en `ROADMAP.md`.

---

## 1. Matriz de Cobertura contra `ROADMAP.md`

| Bloque `ROADMAP.md` | Módulos / Vistas Implementadas | Estado |
| :--- | :--- | :---: |
| **Bloque 1 — Base Visual y Autenticación** | `css/theme.css`, `views/login.html`, `js/auth.js`, `js/api.js`, `js/layout.js` | Cubierto |
| **Bloque 2 — Inicio y Catálogo** | `views/index.html`, `js/index.js`, `views/catalog.html`, `js/catalog.js`, `views/product.html`, `js/product.js` | Cubierto |
| **Bloque 3 — Carrito, Pagos, Pedidos, Favoritos, Perfil** | `views/cart.html`, `js/cart.js`, `views/checkout.html`, `js/checkout.js`, `views/orders.html`, `js/orders.js`, `views/favorites.html`, `js/favorites.js`, `views/profile.html`, `js/profile.js` | Cubierto |
| **Bloque 4 — Soporte y Blog** | `views/support.html`, `js/support.js`, `views/blog.html`, `js/blog.js`, `js/editor.js` | Cubierto |
| **Bloque 5 — Paneles por Rol** | `views/seller.html`, `js/seller.js`, `views/admin.html`, `js/admin.js`, `views/maintenance.html`, `js/maintenance.js` | Cubierto |
| **Bloques A, B y C — Multimedia, Charts, CRUDs y QA** | `js/charts.js`, `js/editor.js`, `assets/img/*`, `assets/video/hero-cycling.mp4`, `README.md`, `store-mx-frontend/tests/*`, `store-mx-frontend/docs/pruebas/*` | Cubierto |

---

## 2. Escenarios de Sistema y Aceptación

### SIS-01: Flujo completo Visitante -> Cliente -> Compra -> Seguimiento, Soporte y Blog
- **Actor:** Visitante que se registra/autentica como Cliente (`role_id: 2`).
- **Precondición:** Backend activo en `:3000`, frontend servido por HTTP local, al menos 1 producto con `stock >= 1`.
- **Pasos:**
  1. Abrir `views/index.html`, verificar marca **Bike Store MX**, imágenes locales (`assets/img/*`), reproductor `<video>` (`assets/video/hero-cycling.mp4`), gráficos `Chart.js` en `js/charts.js`, acordeón FAQ y validación del formulario de contacto.
  2. Navegar a `views/catalog.html`, buscar y filtrar productos, revisar gráfico de catálogo, abrir `views/product.html?id=...` y agregar 1 unidad al carrito como visitante (`storemx_cart_guest`).
  3. Abrir `views/cart.html`, confirmar cálculo en MXN y pulsar **Iniciar sesión para finalizar compra** (`login.html?redirect=cart.html`).
  4. Registrarse o iniciar sesión como Cliente (`role_id: 2`); al volver a `cart.html`, confirmar la sincronización automática de `storemx_cart_guest` hacia `POST /api/v1/cart/add` y pulsar **Proceder al pago** (`views/checkout.html`).
  5. Capturar dirección válida (`calle`, `numero`, `colonia`, `cp` 5 dígitos, `ciudad`, `estado`, `telefono`), elegir pasarela (`stripe`, `mercadopago` o `paypal`) y confirmar pedido (`POST /orders/checkout` + `POST /payments/intent`).
  6. Ir a `views/orders.html` para verificar el folio `#id` en estado `pendiente`, paginación si aplica y abrir el modal **Ver detalle**.
  7. Ir a `views/support.html`, abrir un ticket asociando el pedido recién creado y enviar un mensaje en el chat.
  8. En `views/profile.html`, abrir el modal **Editar perfil**, actualizar datos editables y confirmar persistencia visual en el navbar.
  9. En `views/blog.html`, leer un artículo renderizado con `.blog-rich-document`, comentar (validando cooldown `30s`, límite de `3` comentarios y bloqueo de auto-respuesta consecutiva) y editar/eliminar comentario propio.
- **Criterio de aceptación:** Sin recargas inesperadas, cero `alert()`/`confirm()`, totales en MXN consistentes y registro persistido en Supabase.

### SIS-02: Flujo de Vendedor (`role_id: 3`)
- **Actor:** Usuario con rol Vendedor (`role_id: 3`).
- **Pasos:**
  1. Iniciar sesión en `views/login.html` y verificar que el navbar muestra **Panel Vendedor** y **Mi Perfil**.
  2. Abrir `views/seller.html`, consultar tickets de clientes en **Tickets y clientes**, abrir el chat modal y enviar una respuesta.
  3. En **Seguimiento de pedidos**, consultar `GET /api/v1/orders` y actualizar un pedido a `enviado` con código de rastreo (`PATCH /api/v1/orders/:id/status`).
  4. En **Publicaciones del blog**, usar el **Editor de texto enriquecido** (`Quill` + importación `.docx`/`.md`/`.txt` + `DOMPurify`), verificar métricas de caracteres/peso en tiempo real, crear (`POST /api/v1/blog`), editar (`PUT /api/v1/blog/:id`) o eliminar (`DELETE /api/v1/blog/:id`) artículos propios desde `GET /api/v1/blog/manage`.
- **Criterio de aceptación:** El cliente visualiza la respuesta en `support.html` y el nuevo estado en `orders.html`; el artículo editado por vendedor permanece en revisión hasta aprobación administrativa.

### SIS-03: Flujo de Administrador (`role_id: 4`)
- **Actor:** Usuario con rol Administrador (`role_id: 4`).
- **Pasos:**
  1. Abrir `views/admin.html` y verificar las tarjetas KPI y tablas paginadas de resumen.
  2. En **Usuarios y roles**, crear (`POST /admin/users`), editar (`PUT /admin/users/:id`), cambiar rol (`PATCH /admin/users/:id/role`) o eliminar usuarios (`DELETE /admin/users/:id`) mediante modales estilizados, validando la protección sobre la propia cuenta admin.
  3. En **Productos y categorías**, crear, editar (`PUT /products/:id`) y desactivar/eliminar (`DELETE /products/:id`) productos desde modales y verificar su reflejo en `catalog.html`.
  4. En **Aprobación de blog**, filtrar en tiempo real por ID/título/autor sobre tarjetas simétricas paginadas, abrir vista previa con `.blog-rich-document`, crear/editar en el editor enriquecido WYSIWYG, aprobar/desaprobar (`PATCH /blog/:postId/status`) o eliminar (`DELETE /blog/:postId`) publicaciones. Confirmar en `blog.html` que el administrador puede eliminar comentarios pero no editar comentarios de terceros.
  5. En **Supervisión de pedidos**, filtrar y elegir un pedido desde el selector rápido (`GET /api/v1/orders`), verificar el resumen del cliente/total/artículos, pulsar **Generar código** (`BSMX-YYYYMMDD-XXXXXX`) y guardar actualización (`PATCH /orders/:id/status`).
- **Criterio de aceptación:** Ningún modal usa `confirm()`/`prompt()`; las guardas de seguridad y moderación responden conforme al rol.

### SIS-04: Flujo de Técnico de Mantenimiento (`role_id: 5`)
- **Actor:** Usuario con rol Técnico (`role_id: 5`).
- **Pasos:**
  1. Abrir `views/maintenance.html` desde el enlace **Panel Técnico** del navbar.
  2. Verificar métricas reales desde `GET /api/v1/admin/health` (estado servidor, estado BD, latencia ms, RAM heap, uptime) y gráficos en tiempo real con `Chart.js` (`js/charts.js`).
  3. Verificar sondeo en vivo de endpoints en **Estado de módulos y APIs** y filtrar registros en `system_logs` (`GET /api/v1/admin/logs`).
  4. Pulsar **Refrescar diagnóstico** y confirmar toast de actualización.
- **Criterio de aceptación:** Cero métricas simuladas; todos los valores provienen de la respuesta real de la API.

### SIS-05: Observaciones y Alcance Actual Backend vs Frontend
- Las rutas CRUD agregadas en `store-mx-backend` (`GET /products/:id`, `PUT/PATCH/DELETE /products/:id`, `GET /blog/manage`, `GET/PUT/PATCH/DELETE /blog/:postId`, `PATCH /blog/:postId/status`, `PUT/PATCH/DELETE /blog/:postId/comments/:commentId`, `GET/POST/PUT/PATCH/DELETE /admin/users/:id`, `GET /orders`) quedaron conectadas y cubiertas por pruebas reales.
- **Alcance de perfil (`profile.js` vs `authRoutes.js`):** `authRoutes.js` expone `GET /api/v1/auth/perfil` sin rutas de mutación de perfil o cambio de contraseña en backend; por ello `profile.html` y `profile.js` verifican la sesión con `GET /api/v1/auth/perfil`, presentan los datos de cuenta y sincronizan cambios editables locales mediante modal con `StoreMX.Auth.guardarSesion`.
