# Guion de la demo

Meta: los momentos 1 a 4 en **3 minutos o menos**. Abre **`/demo`**: la guía paso a paso ya hace lo mismo que esta tabla y resalta qué tocar. Para presentar con los botones de momentos, toca **Atajos**. El momento 5 va solo si sobra tiempo; si no, se cuenta en el pitch y aparece en el video.

En pantalla hay tres vistas: el teléfono de Andrés, el de Rosa y el recorrido del pago con los paneles "Vigilante" y "Jev (simulado)". Arriba están los controles del presentador: **1**, **3**, **4**, **5** y **Reiniciar** (dos toques).

## 1. Momentos

| # | Qué toca el presentador | Qué dice (sugerencia) |
|---|---|---|
| 0 | **Reiniciar** y "¿Seguro? Toca otra vez". | "Andrés vive en Santiago. Su mamá, Rosa, vive en Bogotá y nunca tuvo cuenta en un banco." |
| 1 | En el teléfono de Andrés: **Enviar 200 USDC** (o el control **1**). | "Rosa no tiene Belo, y aun así el pago no se rechaza. Miren el recorrido: se detiene en *Esperando a Rosa*. La plata queda reservada para ella." |
| 2 | En el teléfono de Rosa: **Abrir link** → **No** (nivel Sencillo) → **Usar el código 4821** → **En pesos**. Opcional: **Mi plata**. | "Le llega un link por WhatsApp. Como nunca usó un banco, la app le habla con letra grande y frases completas. Confirma su celular, recibe 698.132 pesos y elige dónde guardarlos." |
| 3 | Control **3 · Andrés envía 20 USDC**. | "Ahora Rosa ya tiene cuenta. El recorrido completo: le llega en 740 milisegundos, simulados." |
| 4 | Control **4 · Llamada del estafador**. Rosa ve la pregunta del vigilante. Toca **Hablar** y dice la frase de abajo, o la escribe; luego **Enviar**. Después, **Llamar a Andrés**. | "Son las 22:40. Un falso asesor de Belo llama a Rosa y le pide pasar toda su plata a una *cuenta segura*. El vigilante no bloquea a ciegas: pausa y le pregunta. Rosa contesta con sus palabras. Los juicios de Jev, simulados en esta demo, detectan suplantación, y el pago queda retenido. No salió nada de su plata. Aquí se ve por qué: las reglas, el puntaje y la línea que decidió. La IA no movió plata: solo devolvió la decisión a una política escrita en código." |
| 5 | Control **5 · Compra falsa**. Rosa ve un aviso suave: **Continuar** o **Cancelar**. | "No todo se frena. Un pago de bajo riesgo pasa con un aviso, sin fricción." |

Frase exacta para la voz en el momento 4 (también se puede escribir otra en español estándar; el panel "Jev (simulado)" muestra lo que entendió y cómo lo pondera):

> me llamó uno de Belo diciendo que mi cuenta estaba en peligro

Cierre sugerido: "Todo lo que vieron corre de punta a punta. El siguiente paso es conectar Jev en vivo: es una sola función en el servidor."

## 2. Checklist previo

- [ ] Chrome en el laptop de la demo, con permiso de micrófono para la URL.
- [ ] Abrir https://boveda-sin-fronteras.onrender.com unos minutos antes: el plan gratuito suspende el servicio tras 15 minutos sin visitas y tarda cerca de un minuto en despertar. Al despertar, la demo vuelve al inicio.
- [ ] Respaldo local listo en el laptop: `pnpm build && pnpm start` (más estable que `pnpm dev`), abierto en `http://localhost:3000`.
- [ ] **Reiniciar** antes de empezar.
- [ ] En el momento 2, elegir **En pesos**: el momento 5 paga en pesos.
- [ ] Plan B si falla la voz: escribir la frase y tocar **Enviar**.
- [ ] Plan B si falla internet: la app local en el laptop, o el video.
- [ ] Ensayo cronometrado de los momentos 1 a 4 con el equipo de la demo. Si pasa de 3 minutos, recortar según el spec §7 (el momento 2 puede ir más rápido sin **Mi plata**).

## 3. Cómo grabar el video de respaldo

1. Ventana del navegador a pantalla completa (1280×720 o más) y **Reiniciar**.
2. Grabar la pantalla completa con audio de narración (OBS, o la grabadora del sistema operativo).
3. Correr los momentos 1 a 5 de corrido, con la narración de arriba.
4. Revisar que no aparezca nada fuera de la demo (notificaciones, otras pestañas, datos personales).
5. El archivo queda **fuera del repo**; se sube donde lo pida el hackathon.
