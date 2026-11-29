# ADR-002: Proveedor y SDK de IA, Jev simulado sin proveedor ni SDK de LLM

**Fecha:** 2026-11-28
**Estado:** aceptado (2026-11-28)

**Contexto:**
La demo usa IA solo para interpretar lenguaje: la respuesta a una pausa, el relato de una estafa y la tolerancia al riesgo. El diseño se basa en Jev, el modelo System One de TypeSafe, que devuelve juicios tipados con probabilidades. El equipo no tiene acceso a TypeSafe para este evento y nunca ha usado Jev. La demo no debe depender del Wi-Fi del lugar ni presentar respuestas simuladas como si fueran en vivo.

**Decisión:**
- La demo no usa ningún proveedor de LLM ni ningún SDK de IA, y no hace llamadas de red para obtener juicios.
- Jev se **simula** con fixtures escritas a mano, que siguen la forma pública de pedido y respuesta de System One (preguntas `noul`, `choice` y `score`).
- `getJudgments(kind, request)` es el único punto de cambio: es la única función que lee fixtures.
- Cada fixture se elige por coincidencia de palabras clave sobre el texto normalizado, no por frases exactas. Gana la primera que cumple todos sus grupos.
- Si ninguna coincide, `getJudgments()` devuelve `null` y se sigue solo con reglas:
  - en la pausa, el pago sigue pausado y vuelven los botones;
  - en el reporte, el tipo de estafa queda en `none`;
  - en el asesor, se ofrecen opciones fijas.
- Los juicios no ejecutan nada: una política en código los interpreta. En la pausa, suplantación ≥ 0,8, o un tipo de estafa distinto de `none` con probabilidad ≥ 0,7, retiene el pago. En los demás casos con coincidencia, la persona puede seguir, pero tiene que confirmar.
- En el reporte, el plan solo pide a Jev el tipo de estafa; el monto y la llave los resuelve el código a partir del relato y de los pagos registrados.
- Cada juicio mostrado lleva este rótulo exacto, obligatorio: *"Respuesta simulada de Jev (ilustrativa). En producción: una llamada a la API de System One."* Nunca dice "grabada" ni "en vivo".
- Fase posterior (fuera de este evento): el modo en vivo llama a System One desde el servidor, la clave de API se queda en el servidor, los rótulos pasan a indicar la fuente real y, ante un error o una demora, se decide solo con las reglas.

El reconocimiento de voz del navegador queda fuera de esta decisión: es opcional, envía el audio al fabricante del navegador y siempre se puede escribir (spec §6.10).

**Alternativas consideradas:**
- Solo reglas y botones, sin juicios (la opción más simple): no muestra cómo se interpretaría el lenguaje libre ni cómo se usaría Jev, que es el papel de la IA en la propuesta.
- Jev en vivo: no hay acceso a TypeSafe para este evento.
- SDK de TypeSafe sobre las fixtures: está excluido de las dependencias aprobadas y no hace falta para respuestas escritas a mano.

**Consecuencias:**
- Mejora: sin costo por llamada, sin claves, resultados repetibles y una demo que no depende de un servicio externo para los juicios.
- Se vuelve más difícil:
  - las palabras clave no entienden el lenguaje. Una negación como "nadie me llamó del banco" coincide con el escenario de suplantación, y otras formas de contar una estafa no coinciden con ninguno. **Se acepta (2026-11-28):** una coincidencia falsa retiene el pago y, por la regla de reenvío de ADR-001, la llave queda retenida para quien envía hasta reiniciar la demo;
  - las pruebas verifican las fixtures y la política, no la calidad de un modelo. Los umbrales no están calibrados con respuestas reales;
  - en el plan, `getJudgments()` es síncrona. Una llamada de red la vuelve asíncrona y obliga a adaptar a quienes la llaman, hasta el despacho de acciones. El punto de cambio es una sola función, pero el cambio no se limita a ella.
- Pendiente para el modo en vivo (requiere actualizar este ADR): definir el timeout y los reintentos, validar la respuesta antes de usarla, controlar el costo y revisar qué implica en habeas data enviar las palabras de la persona a un tercero (el spec §4 pide verificar la regulación).
- Riesgo aceptado: la IA de la demo es ilustrativa y así se debe presentar también en el pitch y el video.
- Contrastado el 2026-11-28 con la documentación pública (docs.typesafe.ai): la forma de pedidos y respuestas, el `score` desde cero y las fórmulas de `confidence`.
- **No verificado:** no se ha llamado a la API de TypeSafe. No se comprobaron la disponibilidad, las condiciones ni el comportamiento de un modelo real.

**Referencias:**
- [Spec de la demo](../superpowers/specs/2026-11-27-plata-sin-fronteras-demo-design.md), §3, §4, §5, §6.5, §6.6, §6.10 y §8
- [Plan de implementación](../superpowers/plans/2026-11-27-plata-sin-fronteras-demo.md): restricciones globales y tareas 4, 10 y 11
- [Hoja de ruta de PRs](../hoja-de-ruta-prs.md), PR-04
- [ADR-001: topología](ADR-001-topologia.md)
