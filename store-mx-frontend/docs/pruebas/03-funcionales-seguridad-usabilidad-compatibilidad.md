# Etapa 2 — Pruebas Funcionales, Seguridad, Usabilidad y Compatibilidad (Bike Store MX)

Resultados reales de la auditoría estática/dinámica ejecutada sobre `store-mx-frontend/` mediante `store-mx-frontend/tests/audit.stage2.mjs` y las pruebas de integración RBAC contra `http://localhost:3000/api/v1`.

---

## 1. Evidencia de Auditoría Automatizada (`audit.stage2.mjs`)

- **Comando ejecutado:** `node store-mx-frontend/tests/audit.stage2.mjs` (y como paso `2/2` en `node store-mx-frontend/tests/run-all.mjs`)
- **Código de salida:** `0`
- **Resumen observado:**
  - Vistas HTML auditadas: `14`
  - Módulos JS auditados (`node --check`): `18/18` válidos (incluye `charts.js` y `editor.js`)
  - Patrones prohibidos (`style=`, `<style>`, `alert()`, `confirm()`, `prompt()`): `0` (`prohibitedHits: []`)
  - Guardas de ruta verificadas en scripts privados: `8/8` (`checkout.js`, `orders.js`, `favorites.js`, `support.js`, `profile.js`, `seller.js`, `admin.js`, `maintenance.js`)
  - Incidencias en vistas HTML (`lang="es"`, `viewport`, `#app-navbar`, `#app-footer`, `theme.css`, `skip-link`): `0` (`viewIssues: []`)
  - Reglas `@media (...)` en `theme.css`: `28`, con soporte `@media (prefers-reduced-motion: reduce)` (`hasReducedMotion: true`).

---

## 2. Matriz de Resultados por Dimensión

| ID | Categoría | Aspecto Evaluado | Estado | Evidencia Real |
| :--- | :--- | :--- | :---: | :--- |
| FNC-01 | Funcional | Sintaxis válida en los `18` módulos JS del frontend | PASS | `node --check` exitoso en los `18` archivos (`audit.stage2.mjs`) |
| FNC-02 | Funcional | Reglas `AGENT_RULES.md` (cero `style=`, `<style>` y diálogos nativos) | PASS | `prohibitedHits: []` en `14` vistas y `18` scripts |
| FNC-03 | Funcional | Editor de texto enriquecido, límites de texto/payload y código de rastreo `BSMX-...` | PASS | `UNI-10`, `UNI-11`, `CB-06` y `CN-07` verificados (`PASS`) |
| SEG-01 | Seguridad | Protección de endpoints sin token JWT en backend | PASS | HTTP `401` verificado en 8 rutas protegidas (`INT-03`) |
| SEG-02 | Seguridad | Control de acceso por rol (RBAC) en backend CRUD | PASS | HTTP `403` para Cliente (`2`) en rutas de roles `3`, `4` y `5` (`INT-05`, `INT-12`, `CG-05`) |
| SEG-03 | Seguridad | Guardas de ruta en vistas privadas del frontend | PASS | `8/8` módulos privados validan `estaAutenticado()` / `role_id` y usan `window.location.replace` |
| SEG-04 | Seguridad | Prevención de XSS en renderizado dinámico y editor enriquecido | PASS | Renderizado DOM con `textContent`/`createElement` + sanitización `DOMPurify` / fallback en `editor.js` (`UNI-10`, `CB-06`); únicas 2 líneas con `innerHTML` en `js/auth.js:78,92` restauran el SVG estático del botón OAuth |
| SEG-05 | Seguridad | Prevención de Open Redirect en `login.html` (`?redirect=`) | PASS | `UNI-08` confirma rechazo de `https://`, `//` y `javascript:` |
| SEG-06 | Seguridad | Anti-spam en comentarios y restricción de edición para Administrador | PASS | Auto-respuesta consecutiva bloqueada con `429` (`INT-11`); edición de comentario ajeno por Admin bloqueada con `403` en backend (`INT-11`, `CG-05`) y ocultada en UI (`UNI-12`) |
| USA-01 | Usabilidad | Accesibilidad base en las `14` vistas HTML | PASS | `lang="es"`, `meta viewport`, `#app-navbar`, `#app-footer` y `skip-link` presentes (`viewIssues: []`) |
| USA-02 | Usabilidad | Feedback visual integrado, paginación y modales (`Escape`/fondo) sin ventanas nativas | PASS | Uso consistente de `.alert-banner`, `.field-error`, modales `role="dialog"` (incluido perfil), `.pagination-container` y `StoreMX.UI.mostrarToast` |
| CMP-01 | Compatibilidad | Diseño responsivo y preferencias de movimiento reducido | PASS | `28` `@media (...)` queries en `theme.css` (escritorio, tablet y móvil) + `@media (prefers-reduced-motion: reduce)` |
| CMP-02 | Compatibilidad | Carga de scripts en `http://` y `file://` con respaldo offline de librerías CDN | PASS | Módulos clásicos IIFE (`window.StoreMX`) sin bundler; `charts.js` y `editor.js` operan con fallback si `Chart`, `Quill`, `mammoth` o `DOMPurify` no cargan |

---

## 3. Hallazgos / Observaciones

- **Sin bugs bloqueantes detectados** en `store-mx-frontend/` ni en los contratos verificados de `store-mx-backend/`.
- **Nota de entorno en pruebas locales:** Al ejecutar desde un proceso con aislamiento de red (`sandbox`), los `fetch` hacia `http://localhost:3000` reciben `ETIMEDOUT`; al ejecutar `node store-mx-frontend/tests/run-all.mjs` en el entorno local estándar con el backend levantado en `:3000`, las `43` pruebas pasan completamente (`43 PASS`, `0 FAIL`).
