# Escenario, teléfonos y chat (PR-07): plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** que los momentos 1 a 4 de la demo se recorran de punta a punta en la interfaz.

**Architecture:** una página cliente consulta `GET /api/demo` cada 1,5 s y envía acciones con `POST`. La lógica que puede fallar (qué pregunta toma el texto, qué consulta se descarta) son funciones puras probadas con `node --test`; los componentes solo dibujan.

**Tech Stack:** Next.js (App Router), React, TypeScript `strict`, CSS plano. Sin dependencias nuevas.

**Spec:** [diseño aprobado](../specs/2026-11-28-demo-stage-chat-design.md).

**Ejecución:** en la sesión, sin subagentes (el usuario aprobó el diseño y pidió implementar).

## Global Constraints

- Solo `src/ui/`, `src/app/page.tsx`, `layout.tsx` y `globals.css`; nada en `src/domain/` ni en la API.
- Código en inglés; texto visible fijo y en español. Imports relativos con extensión; `import type`.
- Corte de disposición: 900 px. Consulta: 1500 ms. Acento `#146c5a`. Sin rojo ni coral.
- No commitear `next-env.d.ts`.

## Review Focus

- Tras "Llamar a Andrés" la pregunta de la pausa sigue aceptando texto (tarea 1).
- Una consulta vieja no pisa el estado que dejó una acción (tarea 1).
- Un doble toque envía una sola acción (tarea 2, navegador).
- Abrir por `http://<IP>`, sin contexto seguro, sigue permitiendo actuar (tarea 1).
- Un botón anterior a un reinicio no muestra error: se refresca (tarea 2, navegador).

---

### Task 1: Lógica pura de la interfaz

**Files:** Create `src/ui/chat-logic.ts`, `src/ui/chat-logic.test.ts`.

**Produces:**
- `openTextPrompt(messages: ChatMessage[]): ChatMessage | null`
- `textAction(target: TextTarget, text: string): ActionBody | null`
- `hasUnseen(messages: ChatMessage[], seenId: string | undefined): boolean`
- `createSyncGate(): { startPoll(): () => boolean; startAction(): (() => void) | null; busy(): boolean }`
- `newActionId(): string` (usa `crypto.getRandomValues`, que existe sin HTTPS)

- [x] Escribir las pruebas, correr `pnpm test` y verlas fallar.
- [x] Implementar y verlas pasar.
- [x] Commit `feat(ui): add chat and sync logic for the demo stage`.

### Task 2: Escenario y componentes

**Files:** Create `src/ui/useDemoState.ts`, `Phone.tsx`, `Chat.tsx`, `PresenterControls.tsx`, `src/app/globals.css`. Modify `src/app/page.tsx`, `layout.tsx`.

**Interfaces:**
- `useDemoState(): { state: DemoState | null; send(body: ActionBody, messageId?: string): Promise<boolean>; busy: boolean; offline: boolean }`
- `<Phone user: User; children />` · `<Chat user: User; messages: ChatMessage[]; busy: boolean; onAction />` · `<PresenterControls busy: boolean; onAction />`

- [x] Implementar los componentes según el diseño. Las dos respuestas de la pausa tienen el mismo peso visual.
- [x] `pnpm verify` en verde.
- [x] Revisión en navegador según la sección Verificación del diseño, a 1280 px y 390 px.
- [x] Commit `feat(ui): add demo stage with phones and chat`.

### Task 3: Cierre

- [x] Marcar la casilla de PR-07 solo si se verificaron sus criterios; actualizar `feature-list.json` (F007) y `PROGRESS.md`.
- [ ] Commit y pedir aprobación para el push.
