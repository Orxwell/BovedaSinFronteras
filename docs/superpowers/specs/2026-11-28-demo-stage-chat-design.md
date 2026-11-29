# PR-07: escenario, teléfonos y chat

Fecha: 2026-11-28 · Estado: aprobado por el usuario el 2026-11-28 · Complementa el [diseño de la demo](2026-11-27-plata-sin-fronteras-demo-design.md) y la [Tarea 7 del plan](../plans/2026-11-27-plata-sin-fronteras-demo.md#tarea-7-escenario-teléfonos-y-chat-i2-desde-que-esté-la-tarea-2). Si contradice la Tarea 7, manda este documento.

## Intención

Que la historia de la demo se pueda recorrer en la interfaz: una sola página, legible en proyector, que también abre y se usa en tablet y teléfono. Fecha de referencia: regla de corte 1 de la hoja de ruta (sábado 2026-11-28, 23:59).

## Metas

- Los dos teléfonos, el espacio del grafo y los controles del presentador en una página.
- Chat con mensajes, botones (desaparecen al usarse), entrada de texto y etiqueta de Jev.
- Los momentos 1 a 4 se recorren de punta a punta desde la página.

**No son metas:** tarjetas, cambio de nivel en vivo y voz (PR-08); grafo y vista del vigilante (PR-09); reporte (PR-10); asesor (PR-11).

**Haría fallar el PR:** una pantalla alarmista, que pierda la entrada de texto con una pregunta abierta, que muestre un estado viejo después de actuar, o que ofrezca botones que den error.

## Restricciones

- Solo `src/ui/`, `src/app/page.tsx`, `layout.tsx` y `globals.css`. No se toca `src/domain/` ni la API; si algo ahí bloquea, se detiene y se consulta.
- Sin dependencias nuevas. Texto visible fijo y en español. Solo datos ficticios.

## Enfoques considerados

| Tema | Opciones | Elegida y quién |
|---|---|---|
| Uso en vivo | Una sola pantalla · **sincronizada** · un teléfono real como Rosa | Sincronizada (usuario) |
| Pantallas angostas | **Pestañas** · todo apilado · mixta | Pestañas (usuario) |
| Cada teléfono | **Chat con saldo arriba** · inicio Bento con navegación (cambia el diseño aprobado y no cabe en el plazo) | Chat con saldo (usuario) |
| Sincronización | **Consultar `GET /api/demo` cada 1,5 s** · eventos del servidor (código nuevo en la API y conexiones largas en Render) · recarga manual | Consulta periódica (constructor) |
| Estilos | **CSS plano con variables en `globals.css`** · CSS Modules (más archivos) · Tailwind (dependencia no aprobada) | CSS plano (constructor) |

## Base visual (especificación del usuario)

Estilo sobrio, minimalista y claro, con referencias a Wise y Revolut.

- Superficies planas con separación por tono, sin sombras fuertes ni degradados. Claro: tarjetas `#FFFFFF` sobre `#F7F8FA`. Oscuro: fondo `#0D0E12`, tarjetas `#16181D`. Radio de 16 a 24 px y líneas de 1 px.
- 90 % neutros, 8 % acento (`#146c5a`, aclarado en modo oscuro si el contraste lo pide), 2 % color con significado.
- Cifras tabulares (`font-variant-numeric: tabular-nums`) en todo monto; saldo grande y código de moneda pequeño.
- Revelado progresivo, transiciones sutiles (respetando `prefers-reduced-motion`), accesible y adaptable.

Adaptaciones propuestas y no objetadas por el usuario:

| La especificación pide | Aquí | Motivo |
|---|---|---|
| Coral o rojo para alertas | Verde (completado) y ámbar (pendiente, pausa, retención) | El proyecto prohíbe colores de alarma |
| Inter o Geist | Fuente del sistema | Sin descargas ni dependencias |
| Librería de íconos | Pocos SVG propios, trazo de 1,5 a 2 px | Una librería necesita aprobación |
| Gráficas | Ninguna | No hay datos |
| Vibración y números animados | Solo transiciones | Plazo |
| Navegación inferior | Pestañas Andrés, Pago y Rosa abajo en pantallas angostas | Une la especificación con las pestañas |
| Modo claro y oscuro | Según el dispositivo | Para proyectar conviene el claro |

## Comportamiento

**Disposición** (el corte de 900 px es del constructor)
- Desde 900 px: Andrés a la izquierda, espacio del grafo al centro ("Aquí irá el grafo del pago"), Rosa a la derecha y controles abajo.
- Menos de 900 px: una vista a la vez; barra inferior Andrés, Pago, Rosa; empieza en Andrés. Un punto marca la pestaña con mensajes sin ver. Los controles quedan sobre la barra, con etiquetas cortas (1, 3, 4, 5, reiniciar) y nombre accesible completo.

**Teléfono**
- Encabezado con el nombre y el saldo en su moneda; la otra moneda en una línea pequeña si es mayor que cero. Sin cuenta registrada no hay saldo: "Aún sin cuenta".
- Chat: Belo a la izquierda, la persona a la derecha, `external` como notificación. Las tarjetas se ven solo como texto hasta PR-08.
- Botones solo si el mensaje no está respondido; envían el `messageId`.
- Donde la persona decide sobre un pago ("Sí"/"No" en la pausa y "Continuar" o "Confirmar" frente a "Cancelar"), las dos opciones tienen el mismo peso visual, para no empujar a pagar (decisión del usuario, 2026-11-28).
- Entrada de texto: la toma **el mensaje sin responder más reciente que tenga `expectsText`**, no el último mensaje, porque "Llamar a Andrés" agrega mensajes sin cerrar la pregunta. Solo existen `pause-text` y `verify-claim`.
- `JEV_LABEL` en letra pequeña bajo los mensajes que lo piden. Se desplaza al último mensaje.
- Nivel: `user.level`, o sencillo si es `null`. Sencillo usa letra de 20 px y botones a todo el ancho; el resto del nivel es de PR-08.
- Sin acciones rápidas en este PR: "Me estafaron" y "Quiero ahorrar" dan error, y "Mi plata" anunciaría unos frascos que aún no se dibujan.

**Controles del presentador:** momentos 1, 3, 4, 5 y Reiniciar. Reiniciar pide un segundo toque para confirmar, porque borra el estado que comparten todos.

**Sincronización y errores**
- Consulta cada 1,5 s; se detiene con la pestaña del navegador oculta.
- Una consulta que empezó antes de que terminara una acción se descarta, para no volver atrás. `seq` no sirve para ordenar porque reinicia.
- Mientras hay una acción en curso, los botones quedan deshabilitados.
- Un 400 (por ejemplo, un botón anterior a un reinicio) vuelve a pedir el estado sin mostrar error.
- Sin conexión u otro fallo: aviso fijo "Sin conexión. Reintentando…" mientras las consultas sigan fallando. Lo escrito no se borra si el envío falla.

## Verificación

- Pruebas de `node --test` para la lógica pura de la interfaz (qué mensaje toma el texto, qué acción arma y cuándo se descarta una consulta).
- `pnpm verify`.
- En un navegador, a ancho de computador y de teléfono: momentos 1 a 4 con los toques de Rosa ("Abrir link", "No", usar el código, "En pesos") y la frase escrita en la pausa; reiniciar; un botón usado desaparece; dos ventanas se sincronizan.
- Si no se puede probar en un navegador, F007 sigue en `failing`.

## Libre para quien construye

Estructura de componentes, textos menores de la interfaz y detalles de espaciado dentro de la base visual.
