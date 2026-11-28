# Notas de seguridad de la demo

## 2026-11-28 · Clave de sesión en el historial

- El archivo `.superpowers/brainstorm/.last-token` se subió en el commit `0785460` y se quitó en `18f9d29`. Sigue en el historial público (rama `docs/demo-design` y PR #1).
- Era la clave de sesión del servidor local de brainstorming que se usó al diseñar la demo.
- Según su autor, no es funcional ni se usa en otra máquina.
- **Decisión:** se deja publicada; no se reescribe el historial.
- Pendiente: no se ha hecho una búsqueda de secretos por patrón en todo el historial.
