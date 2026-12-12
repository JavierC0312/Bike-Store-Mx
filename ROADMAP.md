# Hoja de Ruta del Proyecto — Store MX (`Bike-Store-Mx`)

Este documento refleja el estado real de desarrollo del proyecto para guiar el trabajo por bloques con agentes de IA.

## Estado General
- **Backend (`store-mx-backend/`):** Implementado y estructurado por capas (`routes`, `controllers`, `services`, `repositories`, `middlewares`). Listo para ser consumido en `/api/v1/...`.
- **Frontend (`store-mx-frontend/`):** En progreso. Actualmente cuenta con `css/theme.css`, `views/login.html` y `js/auth.js`.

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

### Cierre del Proyecto
- [x] **Fase 12: Pruebas** — Verificación integral end-to-end por cada rol (Visitante, Cliente, Vendedor, Admin, Técnico), responsividad móvil y manejo de errores.
- [ ] **Fase 13: Despliegue** — Configuración de entorno de producción, variables seguras y publicación.