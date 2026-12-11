# Reglas de Trabajo y Arquitectura — Bike-Store-Mx (Store MX)

Este documento define las normas técnicas que debe seguir cualquier asistente o agente al trabajar en este repositorio.

## 1. Estructura y Alcance del Repositorio
- `store-mx-backend/`: API REST en Node.js / Express conectada a Supabase, organizada en capas (`routes`, `controllers`, `services`, `repositories`, `middlewares`, `config`, `utils`).
- `store-mx-frontend/`: Interfaz web en HTML5, CSS3 y JavaScript modular (`css/`, `js/`, `views/`).
- No modificar contratos ni rutas existentes en `/api/v1/...` salvo que la tarea lo solicite explícitamente y se documente el impacto.

## 2. Separación de Responsabilidades y Modularidad
- **Backend:** Mantener la separación por capas. Evitar lógica de negocio pesada en `controllers` o consultas directas a base de datos desde `routes`.
- **Frontend:**
  - Mantener los estilos en archivos CSS (`store-mx-frontend/css/`) y evitar estilos en línea o bloques `<style>` innecesarios cuando crezca el componente.
  - Mantener la lógica de consumo de API y DOM en módulos JS (`store-mx-frontend/js/`).
  - Reemplazar ventanas nativas del navegador (`alert`, `confirm`, `prompt`) por modales o banners visuales integrados en la interfaz.
- **Idioma:** Nombres de variables, funciones, rutas y mensajes de interfaz consistentes y en español (salvo términos técnicos o nombres de campos ya establecidos en la base de datos/API).

## 3. Estética e Identidad Visual (Store MX)
- Respetar la identidad deportiva/vintage de Store MX y usar las variables CSS definidas en `store-mx-frontend/css/theme.css` (paleta centrada en verde bosque, café cuero, negro carbón, blanco puro y rojo acento).
- Diseñar con enfoque responsivo para escritorio y móvil, cuidando contraste legible y jerarquía tipográfica.

## 4. Seguridad, Validación y Normativas Aplicables
- **Secretos y credenciales:** Nunca hardcodear claves, tokens ni cadenas de conexión; usar variables de entorno (`.env` en backend, ignorado por Git). No exponer `password_hash` ni datos sensibles en respuestas JSON.
- **Autenticación y roles (RBAC):** Respetar el middleware de autenticación JWT y las restricciones por rol en rutas protegidas.
- **Validación e integridad:** Validar entradas del usuario (campos obligatorios, tipos, estados válidos) y manejar errores de forma controlada sin filtrar trazas internas al cliente.
- **Buenas prácticas web / accesibilidad:** Usar etiquetas semánticas HTML5, `<label>` asociado a controles de formulario, estados de carga/error visibles y manejo seguro de respuestas HTTP (`fetch`).

## 5. Flujo de Trabajo por Bloque
1. Trabajar **un bloque o módulo a la vez**, tocando únicamente los archivos necesarios.
2. No borrar ni reescribir código funcional ajeno al bloque actual sin justificación clara.
3. Al finalizar una tarea, entregar:
   - Lista de archivos creados o modificados.
   - Resumen breve de los cambios realizados.
   - Pasos concretos para probar el bloque (en navegador y/o Thunder Client) y verificar que no haya errores en consola o servidor.