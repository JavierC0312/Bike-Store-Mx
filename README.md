# Bike Store MX (`Bike-Store-Mx`)

Plataforma web de comercio electrónico, blog comunitario, soporte mediante tickets/chat y paneles operativos por rol para **Bike Store MX**, con estética deportiva/vintage y arquitectura desacoplada entre frontend modular y API REST.

---

## 1. Arquitectura General

- **Backend (`store-mx-backend/`):** API REST en **Node.js** + **Express 5**, organizada por capas (`routes`, `controllers`, `services`, `repositories`, `middlewares`, `config`, `utils`) y conectada a **Supabase PostgreSQL**. Implementa autenticación JWT + OAuth, control de acceso basado en roles (`RBAC`), seguridad con `helmet` y `cors`, límite de payload `10mb` para artículos enriquecidos, registro de eventos con `morgan` y soporte para pasarelas de pago (**Stripe**, **Mercado Pago** y **PayPal**).
- **Frontend (`store-mx-frontend/`):** Interfaz web modular en **HTML5**, **CSS3** y **JavaScript clásico (patrón IIFE bajo `window.StoreMX`)**, sin frameworks ni bundlers:
  - **`css/theme.css`:** Hoja única de estilos y variables oficiales (paleta verde bosque, café cuero, negro carbón, crema, blanco puro y rojo acento; diseño responsivo con `28` reglas `@media` y soporte `prefers-reduced-motion`). Cero atributos `style="..."` inline, cero etiquetas `<style>` y cero diálogos nativos (`alert`, `confirm`, `prompt`).
  - **`views/` (`14` vistas):** `index.html`, `login.html`, `catalog.html`, `product.html`, `blog.html`, `cart.html`, `checkout.html`, `orders.html`, `favorites.html`, `support.html`, `profile.html`, `seller.html`, `admin.html`, `maintenance.html`.
  - **`js/` (`18` módulos):** `api.js`, `layout.js`, `auth.js`, `index.js`, `catalog.js`, `product.js`, `blog.js`, `cart.js`, `checkout.js`, `orders.js`, `favorites.js`, `support.js`, `profile.js`, `seller.js`, `admin.js`, `maintenance.js`, `charts.js` y `editor.js`.
  - **`assets/`:** `11` imágenes locales en `assets/img/` (`logo-bike-store-mx.webp`, `hero-bike.webp`, `cat-bicicletas.webp`, `cat-refacciones.webp`, `cat-accesorios.webp`, `cat-ropa.jpg`, `banner-taller.jpg`, `blog-mecanica.jpg`, `blog-montana.jpg`, `blog-ruta.jpg`, `video-poster.jpg`), `1` video local en `assets/video/hero-cycling.mp4` y helper en `StoreMX.UI` para asignar fallbacks locales por categoría cuando una imagen falta o falla al cargar.

---

## 2. Librerías y Dependencias

### Backend (`store-mx-backend/package.json`)
| Paquete | Versión | Uso principal |
| :--- | :--- | :--- |
| `express` | `^5.2.1` | Servidor HTTP y enrutamiento `/api/v1/...` |
| `@supabase/supabase-js` | `^2.108.1` | Cliente de base de datos PostgreSQL en Supabase |
| `jsonwebtoken` | `^9.0.3` | Emisión y verificación de tokens JWT |
| `bcryptjs` | `^3.0.3` | Hashing seguro de contraseñas |
| `helmet` | `^8.2.0` | Cabeceras HTTP de seguridad |
| `cors` | `^2.8.6` | Control de acceso entre orígenes |
| `morgan` | `^1.11.0` | Logging de peticiones HTTP |
| `dotenv` | `^17.4.2` | Carga de variables de entorno |
| `stripe` | `^22.2.0` | Pasarela de pagos Stripe |
| `mercadopago` | `^3.1.0` | Pasarela de pagos Mercado Pago |
| `@paypal/checkout-server-sdk` | `^1.0.3` | Pasarela de pagos PayPal |
| `nodemon` *(dev)* | `^3.1.14` | Recarga en desarrollo (`npm run dev`) |

### Frontend (CDN jsDelivr sin dependencias de build)
| Librería | Versión | Vistas donde se carga | Uso principal |
| :--- | :--- | :--- | :--- |
| `Chart.js` | `4.4.7` | `index.html`, `catalog.html`, `product.html`, `maintenance.html` | Gráficos estadísticos en `js/charts.js` con respaldo tabular/KPI |
| `Quill` | `2.0.3` | `blog.html`, `seller.html`, `admin.html` | Editor de texto enriquecido (WYSIWYG / RTE) |
| `Mammoth.js` | `1.8.0` | `blog.html`, `seller.html`, `admin.html` | Importación de documentos `.docx` al editor (además de `.md` y `.txt`) |
| `DOMPurify` | `3.2.4` | `blog.html`, `seller.html`, `admin.html` | Sanitización estricta HTML anti-XSS en `js/editor.js` |

---

## 3. Matriz de Roles (RBAC), Funcionalidades y Endpoints

| Rol | `role_id` | Vistas habilitadas | Capacidades principales |
| :--- | :---: | :--- | :--- |
| **Visitante** | `1` (sin sesión) | `index.html`, `login.html`, `catalog.html`, `product.html`, `blog.html`, `cart.html` | Navegación pública, filtros del catálogo, lectura de blog/comentarios y carrito invitado en `localStorage` (`storemx_cart_guest`) con sincronización al iniciar sesión |
| **Cliente** | `2` | Vistas públicas + `checkout.html`, `orders.html`, `favorites.html`, `support.html`, `profile.html` | Carrito persistente, favoritos, checkout, historial y detalle de pedidos, tickets y chat con soporte, reseñas, comentarios en blog (crear/editar/borrar propios) y perfil en modal |
| **Vendedor** | `3` | Públicas + `seller.html`, `profile.html` | Atención de tickets/chat, seguimiento y actualización de estado de pedidos (`GET /orders`, `PATCH /orders/:id/status`), creación/edición/eliminación de artículos propios del blog |
| **Administrador** | `4` | Públicas + `admin.html`, `profile.html` | Estadísticas generales, CRUD de usuarios y roles (`GET/POST/PUT/PATCH/DELETE /admin/users`), CRUD de productos (`/products`), CRUD y aprobación/desaprobación de publicaciones de blog (`/blog`), moderación/eliminación de comentarios (sin edición de comentarios de terceros), tickets y supervisión ágil de pedidos con generador automático de rastreo (`BSMX-YYYYMMDD-XXXXXX`) |
| **Técnico** | `5` | Públicas + `maintenance.html`, `profile.html` | Diagnóstico del sistema (`GET /admin/health`), latencia de BD, memoria RAM, sondeo en vivo de APIs, gráficos de rendimiento y logs (`GET /admin/logs`) |

### Controles clave implementados
- **Editor de texto enriquecido (WYSIWYG / RTE, `js/editor.js`) + documento editorial (`.blog-rich-document`):** Límite de `50,000` caracteres de texto y `8 MB` de HTML (`10 MB` de payload en Express), compresión automática de imágenes mediante `<canvas>` (`1000 px` ancho máx., calidad `0.8`), recuperación de borrador local ante expiración de sesión (`401`) y sanitización con `DOMPurify` (prohibiendo `<script>`, `<style>`, `<iframe>` y atributos `style=`/`on*`).
- **Anti-spam y moderación de comentarios (`blogService.js` + `blog.js`):** Cooldown de `30` segundos entre comentarios, máximo `3` comentarios por usuario en un mismo artículo, bloqueo de duplicados normalizados y bloqueo de auto-respuestas consecutivas (`429`). El Administrador (`role_id === 4`) únicamente modera/elimina comentarios (`403` si intenta editar comentarios de terceros).
- **Paginación, modales y accesibilidad:** Listados paginados en blog, administración y pedidos/tickets; formularios de edición (incluyendo edición de perfil en `profile.html`) encapsulados en modales estilizados con cierre mediante botón, clic en fondo o tecla `Escape`.

---

## 4. Requisitos Previos y Puesta en Marcha

### Requisitos
- **Node.js** `v20+` (suite QA verificada en Node.js `v24.15.0`).
- Proyecto activo en **Supabase PostgreSQL**.

### Variables de entorno
1. **`store-mx-backend/.env`** *(no versionado en Git)*: Configurar puerto (`PORT=3000`), credenciales de Supabase, secreto JWT y claves de pasarelas de pago.
2. **`store-mx-frontend/tests/.env.test`** *(opcional para pruebas de integración staff, ignorado en Git)*: Copiar desde [`store-mx-frontend/tests/.env.test.example`](store-mx-frontend/tests/.env.test.example) y completar `TEST_SELLER_EMAIL`, `TEST_SELLER_PASSWORD`, `TEST_ADMIN_EMAIL`, `TEST_ADMIN_PASSWORD`, `TEST_TECH_EMAIL` y `TEST_TECH_PASSWORD`.

### Arranque local
1. **Backend:**
   ```bash
   cd store-mx-backend
   npm install
   npm run dev
   ```
   Disponible en `http://localhost:3000/api/v1` (verificación rápida en `GET /api/v1/health`).
2. **Frontend (servidor estático):**
   ```bash
   npx serve store-mx-frontend -l 5500
   ```
   Abrir `http://localhost:5500/views/index.html`.

---

## 5. Pruebas y Auditoría QA

Con el backend ejecutándose en `http://localhost:3000`, correr la suite completa (unitarias, integración real contra API, caja negra/blanca/gris y auditoría estática de `AGENT_RULES.md`):

```bash
node store-mx-frontend/tests/run-all.mjs
```

Documentación detallada por etapas disponible en [`store-mx-frontend/docs/pruebas/`](store-mx-frontend/docs/pruebas/00-matriz-y-entorno.md).

---

## 6. Estado del Proyecto

- [x] Bloques 1 a 5 completados (autenticación, catálogo, carrito/checkout/pedidos, favoritos, perfil, soporte/chat, blog y paneles Vendedor/Admin/Técnico).
- [x] Bloques A, B y C completados (identidad **Bike Store MX**, multimedia local, `Chart.js`, editor de texto enriquecido, CRUDs completos por rol, anti-spam, paginación, modales, generador de códigos de seguimiento, documentación y suite QA).
- [ ] **Fase 13: Despliegue** (pendiente).
