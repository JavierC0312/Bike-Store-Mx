# Etapa 1 — Pruebas de Sistema y Aceptación (Store MX)

Escenarios end-to-end (E2E) de sistema y criterios de aceptación contrastados contra los bloques definidos en `ROADMAP.md`.

---

## 1. Matriz de Cobertura contra `ROADMAP.md`

| Bloque `ROADMAP.md` | Módulos / Vistas Implementadas | Estado |
| :--- | :--- | :---: |
| **Bloque 1 — Base Visual y Autenticación** | `css/theme.css`, `views/login.html`, `js/auth.js`, `js/api.js`, `js/layout.js` | Cubierto |
| **Bloque 2 — Inicio y Catálogo** | `views/index.html`, `js/index.js`, `views/catalog.html`, `js/catalog.js`, `views/product.html`, `js/product.js` | Cubierto |
| **Bloque 3 — Carrito, Pagos, Pedidos, Favoritos, Perfil** | `views/cart.html`, `js/cart.js`, `views/checkout.html`, `js/checkout.js`, `views/orders.html`, `js/orders.js`, `views/favorites.html`, `js/favorites.js`, `views/profile.html`, `js/profile.js` | Cubierto |
| **Bloque 4 — Soporte y Blog** | `views/support.html`, `js/support.js`, `views/blog.html`, `js/blog.js` | Cubierto |
| **Bloque 5 — Paneles por Rol** | `views/seller.html`, `js/seller.js`, `views/admin.html`, `js/admin.js`, `views/maintenance.html`, `js/maintenance.js` | Cubierto |

---

## 2. Escenarios de Sistema y Aceptación

### SIS-01: Flujo completo Visitante -> Cliente -> Compra -> Seguimiento y Soporte
- **Actor:** Visitante que se registra/autentica como Cliente (`role_id: 2`).
- **Precondición:** Backend activo en `:3000`, frontend servido por HTTP local, al menos 1 producto con `stock >= 1`.
- **Pasos:**
  1. Abrir `views/index.html`, verificar imágenes locales (`assets/img/*.webp`), acordeón FAQ y validación del formulario de contacto.
  2. Navegar a `views/catalog.html`, buscar y filtrar productos, abrir `views/product.html?id=...` y agregar 1 unidad al carrito como visitante (`storemx_cart_guest`).
  3. Abrir `views/cart.html`, confirmar cálculo en MXN y pulsar **Iniciar sesión para finalizar compra** (`login.html?redirect=cart.html`).
  4. Registrarse o iniciar sesión como Cliente (`role_id: 2`); al volver a `cart.html`, confirmar la sincronización automática de `storemx_cart_guest` hacia `POST /api/v1/cart/add` y pulsar **Proceder al pago** (`views/checkout.html`).
  5. Capturar dirección válida (`calle`, `numero`, `colonia`, `cp` 5 dígitos, `ciudad`, `estado`, `telefono`), elegir pasarela (`stripe`, `mercadopago` o `paypal`) y confirmar pedido (`POST /orders/checkout` + `POST /payments/intent`).
  6. Ir a `views/orders.html` para verificar el folio `#id` en estado `pendiente` y abrir el modal **Ver detalle**.
  7. Ir a `views/support.html`, abrir un ticket asociando el pedido recién creado y enviar un mensaje en el chat.
- **Criterio de aceptación:** Sin recargas inesperadas, cero `alert()`/`confirm()`, totales en MXN consistentes y registro persistido en Supabase.

### SIS-02: Flujo de Vendedor (`role_id: 3`)
- **Actor:** Usuario con rol Vendedor (`role_id: 3`).
- **Pasos:**
  1. Iniciar sesión en `views/login.html` y verificar que el navbar muestra **Panel Vendedor** y **Mi Perfil**.
  2. Abrir `views/seller.html`, consultar tickets de clientes en la pestaña **Tickets y clientes**, abrir el chat y enviar una respuesta.
  3. En **Seguimiento de pedidos**, actualizar un pedido a `enviado` con código de rastreo (`PATCH /api/v1/orders/:id/status`).
  4. En **Publicaciones del blog**, enviar un nuevo artículo (`POST /api/v1/blog`) y verificar su estado **Pendiente de aprobación**.
- **Criterio de aceptación:** El cliente visualiza la respuesta en `support.html` y el nuevo estado en `orders.html`; el artículo no es público hasta ser aprobado.

### SIS-03: Flujo de Administrador (`role_id: 4`)
- **Actor:** Usuario con rol Administrador (`role_id: 4`).
- **Pasos:**
  1. Abrir `views/admin.html` y verificar las 5 tarjetas KPI y tablas de resumen.
  2. En **Usuarios y roles**, cambiar el rol de un usuario mediante el modal personalizado (`PATCH /api/v1/admin/users/:id/role`).
  3. En **Productos y categorías**, crear un nuevo producto mediante el modal (`POST /api/v1/products`) y verificar su aparición en `catalog.html`.
  4. En **Aprobación de blog**, aprobar la publicación pendiente (`PATCH /api/v1/blog/:postId/approve`) y confirmar que aparece en `views/blog.html`.
- **Criterio de aceptación:** Ningún modal usa `confirm()`/`prompt()`; el propio admin no puede degradar su rol (`Protegido`).

### SIS-04: Flujo de Técnico de Mantenimiento (`role_id: 5`)
- **Actor:** Usuario con rol Técnico (`role_id: 5`).
- **Pasos:**
  1. Abrir `views/maintenance.html` desde el enlace **Panel Técnico** del navbar.
  2. Verificar métricas reales desde `GET /api/v1/admin/health` (estado servidor, estado BD, latencia ms, RAM heap, uptime).
  3. Verificar sondeo en vivo de los 5 endpoints en **Estado de módulos y APIs** y filtrar registros en `system_logs` (`GET /api/v1/admin/logs`).
  4. Pulsar **Refrescar diagnóstico** y confirmar toast de actualización.
- **Criterio de aceptación:** Cero métricas simuladas; todos los valores provienen de la respuesta real de la API.

### SIS-05: Observaciones de Alcance Backend vs Frontend
- `GET /api/v1/products/:id` no existe en `productRoutes.js`; `product.js` lo resuelve limpiamente con respaldo a `GET /api/v1/products`.
- No existe endpoint de actualización de perfil/contraseña en `authRoutes.js`; `profile.js` verifica el token con `GET /api/v1/auth/perfil` y sincroniza cambios editables en la sesión (`StoreMX.Auth.guardarSesion`).
- No existe `GET /api/v1/orders` global ni `GET /api/v1/blog/pending` en el backend actual; `seller.html` y `admin.html` operan por ID de pedido/publicación con historial local de sesión.
