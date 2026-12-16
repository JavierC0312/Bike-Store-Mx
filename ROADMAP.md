# Hoja de Ruta del Proyecto — Bike Store MX (`Bike-Store-Mx`)

Este documento refleja el estado real de desarrollo del proyecto para guiar el trabajo por bloques y la validación previa a despliegue.

## Estado General
- **Backend (`store-mx-backend/`):** Implementado y estructurado por capas (`routes`, `controllers`, `services`, `repositories`, `middlewares`, `config`, `utils`). API REST operativa en `/api/v1/...` con CRUDs completos por rol, soporte de payloads de hasta `10mb`, RBAC y reglas anti-spam.
- **Frontend (`store-mx-frontend/`):** Completado en su arquitectura modular sin frameworks (`css/theme.css`, `14` vistas HTML en `views/`, `18` módulos JS en `js/` incluyendo `charts.js` y `editor.js`, `11` imágenes y video MP4 local en `assets/`).
- **Documentación y QA (`README.md`, `store-mx-frontend/docs/pruebas/`, `store-mx-frontend/tests/`):** Suite automatizada con pruebas unitarias, integración real contra `/api/v1`, caja negra/blanca/gris y auditoría estática (`0` estilos inline, `0` diálogos nativos).

---

## Fases del Proyecto

### Infraestructura y Backend (Base Completada)
- [x] **Fase 1: Configuración inicial** — Estructura del repositorio, Express, variables de entorno y Git.
- [x] **Fase 2: Base de datos** — Esquema relacional en Supabase PostgreSQL (usuarios, roles, productos, categorías, carrito, favoritos, pedidos, pagos, tickets, mensajes, publicaciones, comentarios, reseñas y logs).
- [x] **Fase 3: Backend** — Arquitectura modular y API REST `/api/v1/...` operativa.
- [x] **Fase 11: Seguridad (Backend)** — JWT, OAuth (Google/Facebook), bcrypt, middlewares de autenticación y control de acceso por roles (RBAC).

---

### Desarrollo Frontend e Integración por Bloques (Pendiente / En Curso)

#### Bloque 1 — Base Visual y Autenticación (Fase 4 + Fase 5)
- [x] Backend: Registro, login tradicional y endpoint `/api/v1/auth/oauth`.
- [x] Frontend: Variables de tema (`css/theme.css`) y estructura inicial de `views/login.html` + `js/auth.js`.
- [x] Frontend: Validar y pulir `login.html` / `auth.js` (reemplazar `alert()` nativos por feedback visual en interfaz, agregar vista/modo de registro y redirección tras iniciar sesión).
- [x] Frontend: Crear componentes base compartidos (barra de navegación dinámica según sesión/rol, footer y utilidades de fetch con token JWT).

#### Bloque 2 — Inicio y Catálogo de Productos (Fase 4 + Fase 6)
- [x] Backend: Endpoints de productos, categorías, filtros y favoritos (`/api/v1/products`, `/api/v1/favorites`).
- [x] Frontend: Página de inicio (`views/index.html`) con identidad deportiva/vintage, secciones informativas (Nosotros, FAQ, Contacto) y navegación principal.
- [x] Frontend: Catálogo (`views/catalog.html` + `js/catalog.js`) con búsqueda, filtros (categoría, marca, precio mínimo/máximo, tipo, tamaño, color), vista de detalle de producto y botón para guardar en favoritos.

#### Bloque 3 — Carrito, Pagos y Seguimiento de Pedidos (Fase 7)
- [x] Backend: Endpoints de carrito (`/api/v1/cart`), órdenes (`/api/v1/orders`) e intenciones/webhooks de pago (`/api/v1/payments`).
- [x] Frontend: Vista de Carrito (`views/cart.html` + `js/cart.js`) para agregar, eliminar, actualizar cantidades y calcular totales.
- [x] Frontend: Flujo de Checkout y selección de pasarela (Stripe, PayPal, Mercado Pago).
- [x] Frontend: Seguimiento de Pedidos (`views/orders.html` + `js/orders.js`) con estados (`pendiente`, `confirmado`, `preparando`, `enviado`, `entregado`, `cancelado`).
- [x] Frontend: Vista de Favoritos (`views/favorites.html` + `js/favorites.js`).
- [x] Frontend: Perfil de usuario (`views/profile.html` + `js/profile.js`).

#### Bloque 4 — Soporte, Chat y Blog Comunitario (Fase 8 + Fase 9)
- [x] Backend: Endpoints de tickets/mensajes (`/api/v1/tickets`) y blog/comentarios con aprobación administrativa (`/api/v1/blog`).
- [x] Frontend: Centro de Soporte y Chat cliente-vendedor (`views/support.html` + `js/support.js`).
- [x] Frontend: Blog de ciclismo (`views/blog.html` + `js/blog.js`) para lectura pública, comentarios de clientes y creación/gestión de artículos por vendedores.

#### Bloque 5 — Paneles por Rol (Fase 10)
- [x] Backend: Endpoints administrativos, gestión de roles, diagnósticos y logs (`/api/v1/admin`).
- [x] Frontend: **Panel de Vendedor** (clientes asignados, seguimiento/actualización de pedidos, respuesta a mensajes y publicaciones propias).
- [x] Frontend: **Panel Administrativo** (gestión de usuarios, vendedores, roles, productos, categorías, aprobación de publicaciones, tickets, pedidos y estadísticas).
- [x] Frontend: **Panel Técnico de Mantenimiento** (logs del sistema, diagnóstico de módulos, latencia/estado de BD y estado de APIs).

---

### Mejoras de Pulido, Multimedia, CRUDs y QA (Bloques A, B y C)
- [x] **Bloque A — Identidad Bike Store MX, Multimedia y Gráficos:** Unificación de marca a **Bike Store MX**, descarga/integración de `11` imágenes locales + video `hero-cycling.mp4`, fallbacks por categoría en `StoreMX.UI`, mejoras de contraste/animaciones en `theme.css` y gráficos interactivos con **Chart.js 4.4.7** (`js/charts.js`).
- [x] **Bloque B — CRUDs por Rol, Editor de Texto Enriquecido y Experiencia de Uso:**
  - [x] Editor de texto enriquecido (WYSIWYG / RTE) (`js/editor.js` con **Quill 2.0.3**, **Mammoth.js 1.8.0** para `.docx`/`.md`/`.txt` y **DOMPurify 3.2.4**), compresión de imágenes por `<canvas>`, límite `10mb` en Express / `50,000` caracteres, clase editorial `.blog-rich-document` y recuperación de borrador ante `401`.
  - [x] CRUDs completos en backend y frontend para artículos de blog, comentarios, productos, usuarios y listado de pedidos (`GET /api/v1/orders` para roles `3` y `4`).
  - [x] Restricción de que el Administrador (`role_id === 4`) no edita comentarios de terceros (solo modera/elimina), prevención anti-spam/auto-réplicas en comentarios (`30s` cooldown, máx. `3` por artículo, sin duplicados ni auto-respuesta consecutiva), paginación en listados extensos y formularios secundarios/perfil encapsulados en modales.
  - [x] Panel Administrativo pulido con tarjetas de blog simétricas y supervisión ágil de pedidos (buscador, selector rápido, resumen del pedido seleccionado y generador automático de código `BSMX-YYYYMMDD-XXXXXX`).
- [x] **Bloque C — Documentación y Suite de Pruebas:** Creación de `README.md`, actualización de `ROADMAP.md`, ampliación de `store-mx-frontend/tests/` y actualización de reportes en `store-mx-frontend/docs/pruebas/`.

---

### Cierre del Proyecto
- [x] **Fase 12: Pruebas** — Verificación integral end-to-end por cada rol (Visitante, Cliente, Vendedor, Admin, Técnico), responsividad móvil y manejo de errores.
- [ ] **Fase 13: Despliegue** — Configuración de entorno de producción, variables seguras y publicación.