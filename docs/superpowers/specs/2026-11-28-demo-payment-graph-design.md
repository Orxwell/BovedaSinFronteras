# Grafo del pago y vista del vigilante (PR-09): diseño

Estado: aprobado por el usuario el 2026-11-28 sobre las maquetas (opción C).

## Intención

Quien mira la demo entiende por qué el pago es rápido y por qué el vigilante decidió así (F009).

## Enfoques considerados

| Opción | Qué cede |
|---|---|
| A · Grafo horizontal y todo seguido debajo | La decisión queda fuera de vista a 1280×720 |
| B · Grafo vertical que se despliega en el paso Vigilante | Empuja los demás pasos y obliga a desplazarse |
| **C · Grafo horizontal, pestañas "Reglas" y "Jev", decisión fija abajo** (elegida) | Reglas y Jev no se ven a la vez |

## Diseño

- La columna central muestra el último pago con recorrido. Sin pagos nuevos queda un texto fijo: los pagos de ejemplo no tienen recorrido.
- Contador de ms rotulado "(simulado)" y estado del pago. Cuenta los pasos que ya corrieron; no el crédito en espera.
- Cinco pasos en el orden del código: Tasa, Vigilante, Antilavado, Débito, Crédito. El relato del spec general empieza por el débito, pero nada se debita antes del vigilante.
- Estados con color y símbolo. Un punto avanza en cámara lenta (cada paso dura `ms × 4`); al cambiar el mismo pago solo se animan los pasos nuevos. Con movimiento reducido no hay animación.
- En un pago por reclamar, el último paso dice "Esperando a {nombre}".
- Carril punteado "Compensación entre países en dólares digitales (después, por lotes)", con un punto tras cada pago completado entre países.
- La vista del vigilante se abre cuando el nivel es `pause` o `hold`, hay respuesta escrita o el pago fue retenido:
  - **Reglas:** razones, pesos, puntaje y nivel.
  - **Jev (simulado):** la respuesta escrita, cada pregunta con su respuesta (si es de opción, el texto de la opción elegida). Se muestra sola al llegar la respuesta.
  - **Decisión:** la línea de `describeDecision`; mientras la pausa está abierta, "Esperando la respuesta de {nombre}". Una retención solo por reglas o por una retención anterior no muestra línea.
  - **Rótulo:** `JEV_LABEL` va bajo la decisión, visible en las dos pestañas, siempre que haya una respuesta de Jev.
- En teléfono, el mismo contenido en la pestaña "Pago".

## Restricciones

- Sin dependencias nuevas. Textos fijos en español. Sin colores de alarma.
- Estilos en `src/app/graph.css` para no chocar con #18.
- Único cambio de dominio: exportar `claimantOf` desde `claims.ts`.

## Libre para quien construye

Medidas, nombres internos y estructura de los componentes.
