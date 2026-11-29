# Niveles, tarjetas y voz (PR-08): plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** dos niveles cambiables, tarjetas de saldo, link y SMS, y voz en la pausa.

**Architecture:** la lógica que decide algo (saldo y total, qué es actual, qué hacer con un error de voz) son funciones puras en `src/ui/chat-logic.ts`; `Cards.tsx` y `VoiceInput.tsx` solo dibujan y conectan el navegador.

**Tech Stack:** el de PR-07. Sin dependencias nuevas.

**Spec:** [diseño aprobado](../specs/2026-11-28-demo-levels-cards-voice-design.md).

**Ejecución:** en la sesión.

## Global Constraints

- `src/ui/`, `page.tsx`, `globals.css` y una frase de `src/domain/claims.ts`.
- Sencillo >= 20 px (notas secundarias 16 px); compacto 14 px.
- Voz `es-CO`, `interimResults = false`; lo dictado nunca se envía solo.

## Review Focus

- Lo dictado llena la caja y no envía nada (tarea 2, navegador).
- Permiso de micrófono denegado: el botón desaparece y se puede escribir (tareas 1 y 2).
- Tras "Llamar a Andrés" la pregunta de la pausa sigue resaltada (tarea 1).
- Dólares con centavos: el total en pesos es exacto, sin decimales (tarea 1).
- El selector de nivel no aparece antes de tener cuenta (tarea 2, navegador).

### Task 1: Lógica pura

**Produces:** `balanceSummary(user): { rows: { label: string; amount: Money; equivalent: Money | null }[]; totalCop: Money }` · `currentFrom(messages): number` · `voiceErrorKind(error: string): 'blocked' | 'ignore' | 'retry'`

- [ ] Pruebas primero, verlas fallar, implementar y verlas pasar.

### Task 2: Componentes

**Files:** Create `src/ui/Cards.tsx`, `src/ui/VoiceInput.tsx`. Modify `Phone.tsx`, `Chat.tsx`, `page.tsx`, `globals.css`, `src/domain/claims.ts`.

- [ ] Implementar según el diseño.
- [ ] `pnpm verify` y recorrido en navegador ampliado; capturas reales a 1280x720.

### Task 3: Cierre

- [ ] Actualizar `feature-list.json` (F008 sigue `failing`) y `PROGRESS.md`; commit.
