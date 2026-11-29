# Rediseño "Calm Fintech Bento": escenario, red de reglas y Jev

Fecha: 2026-11-29. Aprobado con las maquetas del compañero visual (escenario bento, red de reglas y panel de Jev).

## Intención

La demo compite en un hackathon. La interfaz ya funciona, pero se ve como una herramienta interna. Se rediseña con la referencia Velto de New Minds (verde bosque, lima eléctrica, neutros cálidos, números primero) y se hace visible **cómo decide el vigilante**: el grafo pasa a ser una red donde cada regla fija se evalúa a la vista, y el panel de Jev cambia con cada momento y con lo que responde Rosa.

## Metas

- Escenario bento a 1280×720: barra superior con los momentos del guion, teléfonos a los lados y, al centro, el grafo como protagonista con los bloques del vigilante y de Jev debajo.
- Grafo como red de reglas: el pulso sale de "Tasa" hacia las 9 reglas; las que aplican retienen el pulso, se llenan y suman su peso; las que no aplican lo dejan pasar y se apagan. El puntaje llega al umbral, que deja pasar el pago o lo detiene.
- Panel de Jev que varía: apagado cuando Jev no entra, en espera durante la pausa y, con la respuesta, barras que se llenan contra su umbral y la decisión de la política.
- Animaciones llamativas y sobrias; con movimiento reducido todo aparece en su estado final.
- Claro y oscuro según el dispositivo.

## No metas

- three.js o cualquier dependencia nueva (enfoque B, descartado por ahora).
- Cambiar el dominio: reglas, pesos, umbrales, Jev simulado y política quedan iguales.
- Rediseñar las tarjetas de caso y denuncia (PR-10).

## Anti-metas

- Que la red parezca una IA que decide. El rótulo dice "Vigilante · reglas fijas"; nunca "red neuronal".
- Presentar como medido lo que es cámara lenta: las esperas en cada regla son ilustrativas y el contador sigue mostrando solo los milisegundos simulados.
- Texto generado o inventado: todo texto visible es fijo; las cifras y decisiones salen del dominio.

## Enfoques

- **A. SVG y CSS, sin librería (elegido).** Texto nítido, accesible y comprobable con los recorridos actuales. Sin profundidad 3D real.
- **B. A más una escena three.js detrás.** Más profundidad y cámara, a cambio de dos paquetes nuevos (`three`, `@types/three`), más peso y más riesgo antes del congelamiento. Puede volver después como capa decorativa aparte.

## Decisiones tomadas (maquetas aprobadas)

### Escenario
- Barra superior: marca "Bóveda Sin Fronteras" con candado, píldora con los momentos (mismos textos y `aria-label`), chip "Demo con datos ficticios" y botón redondo de reinicio con su doble toque. El momento tocado por última vez queda resaltado.
- Columnas: teléfono · centro · teléfono. El centro: grafo arriba y, debajo, el bloque "Vigilante" (anillo con puntaje y nivel) y el panel de Jev, más ancho.
- Se quitan las pestañas "Reglas / Jev" y la lista de reglas de abajo: la red ya las muestra.

### Estilo
- Paleta Velto: bosque `#122d28`, lima `#d5fc65`, neutro `#f4f6f1`, salvia `#c7d3ba`, ámbar `#f6c453` para pausa y espera. Sin rojos. Variante oscura con el mismo contraste.
- Tipografía Manrope, guardada en el repo con su licencia OFL; números tabulares.
- Superficies planas con radios grandes; el saldo de Andrés en tarjeta oscura con botón lima "Mi plata".
- Mientras el teléfono tiene una decisión abierta (botones o respuesta escrita), su saldo se reduce a una línea y "Mi plata" se oculta, para dar espacio a la pregunta.

### Red de reglas
- Nodos: Tasa → 9 reglas (textos `compact` de `REASON_COPY`) → Puntaje → Umbral → Antilavado → Débito → Crédito. Un recuadro "Vigilante · reglas fijas · 120 ms" agrupa reglas, puntaje y umbral.
- Tiempos ilustrativos de la fase de reglas: cada regla arranca 70 ms después de la anterior, el pulso tarda 380 ms en llegar, una regla que no aplica destella 160 ms, una que aplica se carga durante `450 + 28 × peso` ms y su pulso tarda 320 ms en llegar al puntaje. Los demás pasos duran `ms × 4`, como hoy.
- Umbral: muestra el nivel con los umbrales de `WATCHDOG_CONFIG`: "< 25 · permitir", "≥ 25 · aviso", "≥ 50 · pausa", "≥ 80 · retención". Símbolo según el estado del pago: ✓ pasó, ! por confirmar, ‖ en pausa, ■ retenido, ✕ cancelado.
- Contador grande "N ms (simulado)" que sube durante cada paso; estado arriba a la derecha con los textos actuales ("En camino", "Completado", "Retenido"…).
- Un sondeo no reinicia la animación; si el pago avanza después (confirmación), la red continúa desde donde quedó.
- En pantallas angostas la red va de arriba abajo.

### Vigilante y Jev
- Anillo con el puntaje que crece al ritmo de la red y "Nivel: …" al cerrar la fase.
- Panel de Jev:
  - Sin respuesta escrita: "Jev solo entra cuando la persona responde con sus palabras." y las tres preguntas atenuadas.
  - Pausa sin responder: la línea de decisión "Esperando la respuesta de Rosa" con borde punteado que respira.
  - Respuesta escrita con coincidencia: la cita, las tres preguntas tal como van en el pedido, una barra por respuesta con su umbral de la política (0,8 suplantación; 0,7 tipo de estafa; la presión no tiene umbral). La barra se vuelve ámbar al cruzarlo. Luego la decisión (`decisionLine`) y `JEV_LABEL`.
  - Sin coincidencia: las preguntas sin respuesta y "Sin coincidencia en el guion: no hay respuesta de Jev.".

### Textos nuevos (aprobados)
"Vigilante · reglas fijas", "Puntaje", "Umbral", "< 25 · permitir", "≥ 25 · aviso", "≥ 50 · pausa", "≥ 80 · retención", "Nivel: …".

## Restricciones

- Reglas no negociables de `AGENTS.md`: `JEV_LABEL` exacto en cada juicio, nada simulado como real, sin texto generado.
- Sin dependencias nuevas. La fuente es un archivo con licencia OFL, no un paquete.
- PR-10 toca el chat: se conservan `Cards.tsx`, las clases del chat y los `aria-label` de los controles.
- Nivel sencillo: conversación en 20 px o más.
- Sin desplazamiento de página a 1280×720 ni a 390×844; dentro de una vista angosta puede haber desplazamiento.

## Lo que queda a quien construye

Geometría exacta de las capas (horizontal y vertical), detalles de animación de entrada de mensajes, y qué clases conservar para los recorridos locales.
