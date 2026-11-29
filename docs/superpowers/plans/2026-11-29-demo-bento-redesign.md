# Rediseño "Calm Fintech Bento" — plan de implementación

> **Para agentes:** usar superpowers:executing-plans. Los pasos usan casillas (`- [ ]`).

**Meta:** escenario bento con estilo Velto, grafo como red de reglas animada y panel de Jev que varía.

**Arquitectura:** la lógica de tiempos y estados de la red vive en `src/ui/graph-logic.ts` (pura y probada); `PaymentGraph.tsx` dibuja la red en SVG con un reloj `requestAnimationFrame` por fase; `WatchdogView.tsx` pasa a ser el anillo y el panel de Jev animados con CSS.

**Stack:** Next.js 16, React 19, TypeScript estricto, CSS propio, `node --test`.

**Diseño:** `docs/superpowers/specs/2026-11-29-demo-bento-redesign-design.md`

## Restricciones globales

- Sin dependencias nuevas; Manrope como archivo local con OFL.
- Textos visibles fijos; cifras y decisiones del dominio. `JEV_LABEL` exacto.
- Imports relativos con `.ts`/`.tsx`, `import type`, sin `any` ni `as` en fronteras de datos.
- No se modifican pruebas existentes.
- Verificación: `pnpm verify` y los recorridos locales `docs/progress/ui-e2e.mjs` y `docs/progress/graph-e2e.mjs`.

## Foco de revisión

1. Un sondeo cada 1,5 s no debe reiniciar la animación de la red.
2. Un pago que avanza después de confirmar continúa la red sin saltos raros.
3. Movimiento reducido: estado final inmediato, sin pulsos.
4. La pausa de Rosa debe caber a 1280×720 con el saldo en una línea.
5. Oscuro: contraste de textos sobre superficies.

---

### Tarea 1: lógica de la red y de Jev

**Archivos:** `src/ui/graph-logic.ts`, `src/ui/graph-logic.test.ts` (solo pruebas nuevas), `src/ui/chat-logic.ts`, `src/ui/chat-logic.test.ts` (solo pruebas nuevas).

**Produce:**
- `RULE_IDS: ReasonId[]` en el orden de `REASON_COPY`.
- `ruleTimeline(reasons: WatchdogReason[]): RuleTiming[]` con `{ id, weight: number | null, start, arrive, settle, end }` y `rulesPhaseMs(reasons): number` (máximo `end` + 80).
- `ruleStateAt(timing, t): 'idle' | 'checking' | 'charging' | 'on' | 'off'` y `scoreAt(timeline, t): number`.
- `stepPhaseMs(step: TraceStep, reasons): number` (vigilante: `rulesPhaseMs`; otros: `ms × 4`).
- `gateView(payment): { symbol, name, text, tone }` con los umbrales de `WATCHDOG_CONFIG`.
- `jevRows(pause: PauseRecord): JevRow[]` con `{ id, question, share: number | null, value, criteria, threshold, crosses }`.
- `hasOpenDecision(messages): boolean` en `chat-logic.ts`.

**Pruebas:** una regla que aplica retiene más que una que no; `scoreAt(∞)` = puntaje del pago; el umbral del momento 4 es "≥ 50 · pausa" y ‖; el del momento 1 "< 25 · permitir" y ✓; filas de Jev del momento 4 (94 %, 88 %, 2,6 de 3; cruzan las dos primeras); arriendo (3 %, sin estafa sin cruce); `hasOpenDecision` con botones, con texto y sin nada.

### Tarea 2: red en SVG

**Archivos:** `src/ui/network-layout.ts` (geometría horizontal y vertical), `src/ui/PaymentGraph.tsx`, `src/app/graph.css`.

- Fases por paso con reloj `requestAnimationFrame`; dependencias numéricas para que un sondeo no reinicie.
- Pulsos como trazos con `pathLength="100"` y `stroke-dashoffset` según el avance.
- Lista accesible oculta con reglas que aplican, puntaje y nivel.
- Compensación entre países se conserva debajo de la red.

### Tarea 3: anillo y panel de Jev

**Archivos:** `src/ui/WatchdogView.tsx`, `src/app/graph.css`.

- Anillo con el puntaje de la red y el nivel al cerrar la fase.
- Panel según el diseño; barras con `@keyframes` y retrasos por fila; decisión y `JEV_LABEL` al final.

### Tarea 4: escenario, estilo y teléfonos

**Archivos:** `src/app/globals.css`, `src/app/layout.tsx`, `src/app/fonts/`, `src/app/page.tsx`, `src/ui/PresenterControls.tsx`, `src/ui/Phone.tsx`, `src/ui/Chat.tsx`.

- Tokens Velto claro y oscuro, Manrope con `next/font/local`.
- Barra superior con marca, momentos (último resaltado), chip y reinicio.
- Saldo en tarjeta oscura; en una línea con decisión abierta.
- Entrada suave de mensajes.

### Tarea 5: verificación y cierre

- `pnpm verify`.
- Actualizar los recorridos locales a la nueva estructura (son scripts locales, no pruebas del repo) y correrlos a 1280×720 y 390×844; medir la pausa.
- Capturas claro y oscuro; `PROGRESS.md`; commit.
