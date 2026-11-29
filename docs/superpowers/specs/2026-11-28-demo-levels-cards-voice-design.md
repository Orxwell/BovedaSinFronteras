# PR-08: niveles, tarjetas y voz

Fecha: 2026-11-28 · Estado: aprobado por el usuario el 2026-11-28 sobre la vista completa · Complementa el [diseño de PR-07](2026-11-28-demo-stage-chat-design.md) (base visual y restricciones), el [diseño de la demo](2026-11-27-plata-sin-fronteras-demo-design.md) §6.2 y §6.10 y la [Tarea 8 del plan](../plans/2026-11-27-plata-sin-fronteras-demo.md#tarea-8-niveles-tarjetas-y-voz-i2). Si contradice la Tarea 8, manda este documento.

## Intención

Que Rosa (68 años, primera vez) y Andrés (29) usen la misma conversación con comodidad, y que Rosa pueda contar en voz alta lo que pasa en la pausa.

## Metas

- Dos niveles que se distinguen y se cambian en vivo.
- Tarjetas de saldo, link y SMS.
- Voz `es-CO` en la pausa, con escritura siempre disponible.

**No son metas:** tarjetas de caso y denuncia (pasan a PR-10), plan de ahorro (PR-11), grafo (PR-09).

**Haría fallar el PR:** enviar lo dictado sin que la persona lo revise, que algo simulado parezca real, que no se pueda escribir, o que el selector de nivel responda una pregunta del registro.

## Restricciones

- Sin dependencias nuevas; texto visible fijo y en español; solo datos ficticios.
- Cambios en `src/ui/`, `page.tsx`, `globals.css` y **una sola frase** en `src/domain/claims.ts` ("Estos son tus frascos." pasa a "Esta es tu plata.").

## Decisiones y enfoques

| Tema | Opciones | Elegida y quién |
|---|---|---|
| Caso y denuncia | **Pasan a PR-10** · se construyen ya | PR-10 (usuario) |
| Un mensaje destacado | **Todo a la vista, lo actual resaltado** · solo lo actual | Todo a la vista (usuario) |
| Fin del dictado | **Revisar y enviar** · envío automático (una frase mal reconocida podría retener el pago) | Revisar y enviar (usuario) |
| Tarjeta de saldo | Frascos dibujados · barras · dos filas · porcentajes · **monedas con equivalencia y total** | Monedas con equivalencia y total, sin la palabra "frascos" (usuario) |
| "Mi plata" | Fijo bajo la conversación · **botón pequeño con ícono en la esquina del saldo** | Esquina (usuario) |
| Revisión de UX de la propuesta (controles arriba, saldo en una línea, resumen al confirmar) | Aplicarla · **descartarla** | Descartada (usuario) |
| Reconocimiento de voz | **API del navegador** · librería o servicio externo (dependencia y red no aprobadas) | Navegador (plan) |

La tarjeta se aparta del plan y del diseño de la demo, que hablan de frascos con altura proporcional. En el código el tipo sigue llamándose `jars`. El criterio de la hoja de ruta menciona "tarjetas de frascos": hay que avisarlo en el PR.

## Comportamiento

**Niveles**
- Sencillo: mensajes, botones, filas de las tarjetas, caja de texto y etiqueta de Jev en 20 px o más; botones a todo el ancho. Las notas secundarias de las tarjetas y de la voz van en 16 px.
- Compacto: 14 px y botones en línea.
- Resaltado en sencillo: es "actual" el último mensaje; si hay una pregunta de texto abierta, ella y todo lo posterior. Lo actual lleva borde de acento; lo anterior usa tono discreto, con contraste suficiente.
- Selector "Sencillo / Compacto" en el encabezado de cada teléfono, solo con cuenta registrada; envía `set-level`.

**Tarjetas**
- Saldo (`jars`), titulada "Tu plata": filas "Pesos" y "Dólares" con `formatMoney` (primero la moneda propia), "Ahorro" si `savingsCop > 0`, "Equivale a …" en pesos bajo los dólares si son mayores que cero, "En total, en pesos" y "Tasa ficticia: 4.000 pesos por dólar." Muestra el saldo actual. Sin dibujos.
- Link: marca "Simulado", "Link para recibir" y `belo.demo/recibir` como texto no clicable.
- SMS: marca "Simulado", "SMS · código" y el código.
- Caso, denuncia y plan: no dibujan nada todavía.
- "Mi plata": botón pequeño con un ícono de billetera propio, en la esquina inferior derecha del encabezado de saldo, para quien tiene cuenta; envía `show-jars`.

**Voz**
- `window.SpeechRecognition ?? window.webkitSpeechRecognition`, `lang = 'es-CO'`, `interimResults = false`.
- Solo en la pregunta de la pausa. Un botón alterna "Hablar" y "Detener", con un ícono propio.
- Lo reconocido reemplaza el contenido de la caja de texto; la persona lo revisa y toca "Enviar". Nunca se envía solo.
- Aviso fijo bajo el micrófono: "Tu navegador procesa el audio y puede enviarlo a su fabricante."
- Sin API, o con el permiso denegado (`not-allowed`, `service-not-allowed`): no hay micrófono. Otro error: "No te escuché. Puedes escribir." y el botón se mantiene.
- Al desaparecer la pregunta se detiene la grabación.

## Verificación

- Pruebas de `node --test` para qué mensajes son actuales y cómo se trata cada error de voz.
- `pnpm verify` y el recorrido en Chromium headless, con un reconocedor falso para comprobar la conexión del micrófono.
- **El reconocimiento real solo puede probarlo una persona en Chrome**, idealmente en el laptop de la demo: dictar "me llamó uno de Belo" en la pausa. En Firefox no debe aparecer el micrófono.
- F008 exige revisión de seguridad (la voz envía audio al fabricante del navegador).
- F008 sigue en `failing` y la casilla sin marcar mientras falten caso y denuncia, la prueba de voz y la revisión.

## Nombre de la app

La app se llama **Bóveda Sin Fronteras** (decisión del usuario, 2026-11-28). "Plata sin fronteras" queda como nombre del reto de Belo.

## Libre para quien construye

Estructura de componentes, espaciado y textos menores dentro de la base visual.
