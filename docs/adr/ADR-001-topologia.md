# ADR-001: Topología de la demo, una sola app con workflow controlado por código

**Fecha:** 2026-11-28
**Estado:** propuesto

**Contexto:**
La demo "Plata sin fronteras" corre en vivo, en un solo laptop, y tiene que funcionar de punta a punta. La construyen dos personas en pocos días. El reto excluye los agentes que operan solos con la plata de la persona. Sin una topología fija, dominio, API e interfaz no se pueden repartir en paralelo.

**Decisión:**
- Una sola app Next.js (App Router) en TypeScript, que corre como un proceso local de larga duración.
- El estado ficticio vive en memoria, en `globalThis`, y se puede reiniciar.
- Una sola ruta de API, `/api/demo`: `GET` devuelve el estado completo; `POST` recibe una acción y devuelve el estado.
- La lógica de dominio es TypeScript puro en `src/domain/`, sin imports de Next, React, `src/app` ni `src/ui`. La interfaz dibuja el estado y envía acciones.
- El vigilante es un motor de reglas determinista: `evaluate(payment, context) → { level, score, reasons[] }`.
- No hay loop de agente con LLM ni multi-agente. El flujo es un workflow: el código controla los pasos.
- La IA nunca mueve, congela ni libera plata:
  - las reglas y una política en código deciden si un pago se pausa o se retiene (en la demo, la política también usa los juicios simulados de [ADR-002](ADR-002-proveedor-sdk-ia.md));
  - una pausa o una retención no mueve plata;
  - la persona confirma o cancela; liberar una retención queda fuera del alcance;
  - la retención preventiva tras un reporte solo se pone en cola para revisión humana.
- Orden de los pasos del pago: `fx → watchdog → aml → debit → credit`.
  - Se desvía del spec, que dibuja el débito primero. Con ese orden, una pausa o retención ocurriría con la plata ya debitada.
  - Los tiempos simulados no cambian: 740 ms en total y 540 ms para un pago por reclamar.
- Sin autenticación y sin base de datos. **Es un límite del alcance de la demo, no un diseño para producción.**

**Alternativas consideradas:**
- Sitio estático sin servidor (la opción más simple): no tiene estado en el servidor, así que no hay registro de pagos real, ni reclamo por link entre dos teléfonos, ni vigilante en el servidor. Además, el camino a Jev en vivo necesitaría un servidor.
- Frontend web y backend en Python (FastAPI): son dos proyectos y más código para conectarlos.
- Un agente LLM con tools (o varios agentes) que decida u opere sobre los pagos: lo excluyen las reglas del reto y el spec §3. Los pasos del pago ya se conocen de antemano.

**Consecuencias:**
- Mejora:
  - un lenguaje y un proceso;
  - las decisiones del vigilante son reproducibles, explicables y se prueban sin red;
  - el vigilante se puede llevar a otro sistema porque no depende del framework;
  - el dominio y la interfaz se pueden construir en paralelo contra los tipos de `src/domain/types.ts`.
- Se vuelve más difícil:
  - el estado se pierde al reiniciar el proceso y lo comparten todos los visitantes;
  - no sirve para hosting serverless ni con varias instancias, porque cada una tendría su propio estado;
  - sin autenticación, quien alcance la ruta puede enviar acciones en nombre de cualquier usuario ficticio y ver todo el estado;
  - el plan solo valida `id` y `type` en la ruta, no el resto de cada acción;
  - pasar de la demo exige un ADR nuevo sobre persistencia, autenticación, aislamiento por usuario y validación de entradas.
- Riesgo aceptado: las reglas solo detectan las señales escritas en ellas, y sus pesos se ajustan a los escenarios del guion, no a datos de fraude.
- No verificado: este ADR no comprobó contra la versión instalada de Next.js cómo se conserva `globalThis` entre recargas en desarrollo. Hay que probarlo al construir la ruta.

**Referencias:**
- [Spec de la demo](../superpowers/specs/2026-11-27-plata-sin-fronteras-demo-design.md), §3, §5, §6.3, §6.5 y §6.9
- [Plan de implementación](../superpowers/plans/2026-11-27-plata-sin-fronteras-demo.md): arquitectura, restricciones globales, desviación 1 y tareas 3 a 5
- [Hoja de ruta de PRs](../hoja-de-ruta-prs.md)
- [Planteamiento del reto](../reto-belo-plata-sin-fronteras.md), §04
