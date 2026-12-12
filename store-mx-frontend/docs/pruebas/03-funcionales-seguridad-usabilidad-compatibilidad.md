# Etapa 2 — Pruebas Funcionales, Seguridad, Usabilidad y Compatibilidad (Store MX)

Resultados reales de la auditoría estática/dinámica ejecutada sobre `store-mx-frontend/` mediante `store-mx-frontend/tests/audit.stage2.mjs` y las pruebas de integración RBAC contra `http://localhost:3000/api/v1`.

---

## 1. Evidencia de Auditoría Automatizada (`audit.stage2.mjs`)

- **Comando ejecutado:** `node store-mx-frontend/tests/audit.stage2.mjs`
- **Código de salida:** `0`
- **Resumen observado:**
  - Vistas HTML auditadas: `14`
  - Módulos JS auditados (`node --check`): `16/16` válidos
  - Patrones prohibidos (`style=`, `<style>`, `alert()`, `confirm()`, `prompt()`): `0`
  - Guardas de ruta verificadas en scripts privados: `8/8` (`checkout.js`, `orders.js`, `favorites.js`, `support.js`, `profile.js`, `seller.js`, `admin.js`, `maintenance.js`)
  - Reglas `@media (...)` en `theme.css`: `23`, con soporte `prefers-reduced-motion: reduce`.

---

## 2. Matriz de Resultados por Dimensión

| ID | Categoría | Aspecto Evaluado | Estado | Evidencia Real |
| :--- | :--- | :--- | :---: | :--- |
| FNC-01 | Funcional | Sintaxis válida en los 16 módulos JS del frontend | PASS | `node --check` exitoso en los `16` archivos (`audit.stage2.mjs`) |
| FNC-02 | Funcional | Reglas `AGENT_RULES.md` (cero `style=`, `<style>` y diálogos nativos) | PASS | `prohibitedHits: []` en `14` vistas y `16` scripts |
| SEG-01 | Seguridad | Protección de endpoints sin token JWT en backend | PASS | HTTP `401` verificado en 8 rutas protegidas (`INT-03`) |
| SEG-02 | Seguridad | Control de acceso por rol (RBAC) en backend | PASS | HTTP `403` para Cliente (`2`) en rutas de roles `3`, `4` y `5` (`INT-05`) |
| SEG-03 | Seguridad | Guardas de ruta en vistas privadas del frontend | PASS | `8/8` módulos privados validan `estaAutenticado()` / `role_id` y usan `window.location.replace` |
| SEG-04 | Seguridad | Prevención de XSS en renderizado dinámico | PASS | Todo dato de API se renderiza con `textContent`/`createElement`; únicas 2 referencias a `innerHTML` en `auth.js` restauran el SVG estático del botón OAuth |
| SEG-05 | Seguridad | Prevención de Open Redirect en `login.html` (`?redirect=`) | PASS | `UNI-08` confirma rechazo de `https://`, `//` y `javascript:` |
| USA-01 | Usabilidad | Accesibilidad base en las `14` vistas HTML | PASS | `lang="es"`, `meta viewport`, `#app-navbar`, `#app-footer` y `skip-link` presentes sin incidencias (`viewIssues: []`) |
| USA-02 | Usabilidad | Feedback visual integrado sin ventanas nativas | PASS | Uso consistente de `.alert-banner`, `.field-error`, modales `role="dialog"` y `StoreMX.UI.mostrarToast` |
| CMP-01 | Compatibilidad | Diseño responsivo y preferencias de movimiento reducido | PASS | `23` media queries en `theme.css` (escritorio, tablet y móvil) + `@media (prefers-reduced-motion: reduce)` |
| CMP-02 | Compatibilidad | Carga de scripts en `http://` y `file://` | PASS | Módulos clásicos IIFE con namespace `window.StoreMX` sin dependencias de bundler ni `type="module"` |

---

## 3. Hallazgos / Observaciones

- **Sin bugs bloqueantes detectados** en el código productivo de `store-mx-frontend/` ni en los contratos verificados de `store-mx-backend/`.
- **Nota de alcance:** Las pruebas de compatibilidad visual entre navegadores (Chrome/Edge/Firefox y viewport móvil real) se documentan para validación manual en navegador dentro de la **Etapa 4**.
