# Grafo del pago y vista del vigilante (PR-09): plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** mostrar el recorrido de cada pago y cómo decidió el vigilante.

**Architecture:** lo que decide qué se muestra son funciones puras en `src/ui/graph-logic.ts`; `PaymentGraph.tsx` anima y `WatchdogView.tsx` dibuja las pestañas.

**Tech Stack:** el de PR-07. Sin dependencias nuevas.

**Spec:** [diseño aprobado](../specs/2026-11-28-demo-payment-graph-design.md).

**Ejecución:** en la sesión.

## Global Constraints

- `SLOW_MOTION = 4`. Tiempos de `PAYMENT_STEPS`, rotulados "(simulado)". `JEV_LABEL` importado, nunca reescrito.
- En `page.tsx` solo cambia la columna central.

## Review Focus

- Un sondeo con la misma traza no reinicia la animación (tarea 2, navegador).
- Tocar "Reglas" se mantiene tras un sondeo (tarea 2, navegador).
- "Cancelar pago" tras una retención conserva la decisión (tarea 1).
- Texto sin coincidencia y después "Sí": la línea sigue al botón (tarea 1).
- La decisión se ve sin desplazarse a 1280×720 y 390×844 (tarea 2, navegador).

### Task 1: Lógica pura y búsqueda de quien reclama

**Produces:** `claimantOf(state, paymentId): User | null` · `graphPayment(payments): Payment | null` · `ranSteps(trace): TraceStep[]` · `elapsedMs(steps): number` · `watchdogOpen(payment): boolean` · `decisionLine(state, payment): string | null` · `formatAnswer(question, answer): string`

- [x] Pruebas primero con `dispatch` real, verlas fallar, implementar y verlas pasar.

### Task 2: Componentes

**Files:** Create `src/ui/PaymentGraph.tsx`, `src/ui/WatchdogView.tsx`, `src/app/graph.css`. Modify `page.tsx`, `layout.tsx`, `globals.css`.

- [x] Implementar según el diseño.
- [x] `pnpm verify` y recorrido en navegador ampliado.

### Task 3: Cierre

- [x] `feature-list.json`, casilla de la hoja de ruta si F009 pasa, `PROGRESS.md`; commit.
