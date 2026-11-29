# ADR-001: Topología de la demo, una sola app con workflow controlado por código

**Fecha:** 2026-11-28
**Estado:** aceptado (2026-11-28)
**Actualizado:** 2026-11-28 (hosting en Render; versión de Node, alcance de la IA y confirmación de pagos; redacción del alcance de la IA corregida)

**Contexto:**
La demo "Plata sin fronteras" corre en vivo, debe abrirse desde el navegador de un computador, una tablet o un teléfono, y tiene que funcionar de punta a punta. La construyen dos personas en pocos días. El reto excluye los agentes que operan solos con la plata de la persona. Sin una topología fija, dominio, API e interfaz no se pueden repartir en paralelo.

**Decisión:**
- Una sola app Next.js (App Router) en TypeScript, que corre como un proceso de larga duración en un servicio web gratuito de Render, en una sola instancia.
- `start` es `next start`: escucha en `0.0.0.0` y usa `PORT`.
- Render usa Node 26, la misma versión del CI, fijada en `.node-version`. Comandos previstos: build `npm install -g pnpm@11.29.0 && pnpm install --frozen-lockfile && pnpm build`; arranque `pnpm start`.
- Respaldo para la presentación: la misma app en el laptop (`pnpm build && pnpm start`) y el video.
- El estado ficticio vive en memoria, en `globalThis`, es uno solo para todos los visitantes y se puede reiniciar.
- Una sola ruta de API, `/api/demo`: `GET` devuelve el estado completo; `POST` recibe una acción y devuelve el estado.
- La lógica de dominio es TypeScript puro en `src/domain/`, sin imports de Next, React, `src/app` ni `src/ui`. La interfaz dibuja el estado y envía acciones.
- El vigilante es un motor de reglas determinista: `evaluate(payment, context) → { level, score, reasons[] }`.
- No hay loop de agente con LLM ni multi-agente. El flujo es un workflow: el código controla los pasos.
- La IA no mueve ni libera plata; sus juicios pueden retener un pago o devolver la decisión a la persona, que siempre confirma, mediante una política en código:
  - las reglas y una política en código deciden si un pago se pausa o se retiene (en la demo, la política también usa los juicios simulados de [ADR-002](ADR-002-proveedor-sdk-ia.md));
  - una pausa o una retención no mueve plata;
  - la persona confirma o cancela; liberar una retención queda fuera del alcance;
  - un pago en pausa no se puede confirmar sin responder la pregunta: si la respuesta lo permite, pasa a `awaiting-confirm`, y `confirm-payment` solo ejecuta pagos en ese estado;
  - las respuestas a la pausa (botones o texto) solo actúan sobre pagos en `paused`: un pago retenido nunca vuelve a pausa ni a confirmación;
  - después de una retención, un nuevo envío del mismo remitente a la misma llave nace retenido, aunque el anterior se haya cancelado (hasta que se reinicie la demo);
  - la retención preventiva tras un reporte solo se pone en cola para revisión humana.
- Orden de los pasos del pago: `fx → watchdog → aml → debit → credit`.
  - Se desvía del spec, que dibuja el débito primero. Con ese orden, una pausa o retención ocurriría con la plata ya debitada.
  - Los tiempos simulados no cambian: 740 ms en total y 540 ms para un pago por reclamar.
- Sin autenticación y sin base de datos. **Es un límite del alcance de la demo, no un diseño para producción.**

**Alternativas consideradas:**
- Sitio estático sin servidor (la opción más simple): no tiene estado en el servidor, así que no hay registro de pagos real, ni reclamo por link entre dos teléfonos, ni vigilante en el servidor. Además, el camino a Jev en vivo necesitaría un servidor.
- Frontend web y backend en Python (FastAPI): son dos proyectos y más código para conectarlos.
- Correr solo en el laptop de la demo (la decisión anterior): otras personas no pueden abrirla desde sus dispositivos.
- Un estado por navegador: aísla a cada visitante, pero agrega código y el spec lo deja fuera de alcance.
- Un agente LLM con tools (o varios agentes) que decida u opere sobre los pagos: lo excluyen las reglas del reto y el spec §3. Los pasos del pago ya se conocen de antemano.

**Consecuencias:**
- Mejora:
  - un lenguaje y un proceso;
  - las decisiones del vigilante son reproducibles, explicables y se prueban sin red;
  - el vigilante se puede llevar a otro sistema porque no depende del framework;
  - el dominio y la interfaz se pueden construir en paralelo contra los tipos de `src/domain/types.ts`.
- Se vuelve más difícil:
  - el estado se pierde al reiniciar el proceso y lo comparten todos los visitantes;
  - el plan gratuito suspende el servicio tras 15 minutos sin tráfico, tarda cerca de un minuto en volver y puede reiniciarlo en cualquier momento;
  - la demo en vivo depende de internet en el lugar;
  - no sirve para hosting serverless ni con varias instancias, porque cada una tendría su propio estado;
  - sin autenticación, quien alcance la ruta puede enviar acciones en nombre de cualquier usuario ficticio y ver todo el estado;
  - cada acción nueva necesita su validación en `src/domain/parse-action.ts` (desde PR-02 la ruta valida todos los campos);
  - pasar de la demo exige un ADR nuevo sobre persistencia, autenticación, aislamiento por usuario y validación de entradas.
- Riesgo aceptado: las reglas solo detectan las señales escritas en ellas, y sus pesos se ajustan a los escenarios del guion, no a datos de fraude.
- Riesgo aceptado (decisión del 2026-11-28): con una URL pública y un estado compartido, cualquiera que la tenga puede ver, cambiar o reiniciar la demo, incluso durante la presentación.
- Verificado el 2026-11-29: desplegado en Render con `render.yaml` (#26) en https://boveda-sin-fronteras.onrender.com. Los comandos de build y arranque funcionan, y detrás de su proxy la API acepta un POST del mismo origen (200) y rechaza otro origen (403). El recorrido guiado completo pasó en Chromium headless a 1280×720 y 390×844. Sin probar en tablet ni teléfono reales.
- Verificado el 2026-11-28 con Next.js 16.4.6: el estado en `globalThis` se conserva cuando `dev` recarga la ruta.

**Referencias:**
- [Spec de la demo](../superpowers/specs/2026-11-27-plata-sin-fronteras-demo-design.md), §3, §5, §6.3, §6.5 y §6.9
- [Plan de implementación](../superpowers/plans/2026-11-27-plata-sin-fronteras-demo.md): arquitectura, restricciones globales, desviación 1 y tareas 3 a 5
- [Hoja de ruta de PRs](../hoja-de-ruta-prs.md)
- [Planteamiento del reto](../reto-belo-plata-sin-fronteras.md), §04
- Render, consultado el 2026-11-28: [plan gratuito](https://render.com/docs/free), [servicios web](https://render.com/docs/web-services) y [versión de Node](https://render.com/docs/node-version)
