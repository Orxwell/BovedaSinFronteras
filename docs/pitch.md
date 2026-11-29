# Pitch de 3 minutos

Unas 430 palabras: a ritmo de presentación (unas 145 por minuto) dan cerca de 3 minutos. Las marcas de tiempo son la referencia para el ensayo. Si la demo se muestra dentro de los 3 minutos, el bloque de 1:20 a 2:20 se narra sobre los momentos 3 y 4 del [guion](demo-guion.md).

## [0:00 – 0:25] El problema

Rosa tiene 68 años, vive en Bogotá y nunca tuvo cuenta en un banco. Su hijo Andrés es freelancer en Chile y le manda plata todos los meses. Hoy eso choca con tres problemas. Si Rosa no tiene cuenta, el pago se rechaza. Mandar plata entre países es lento y caro. Y Rosa es justo el blanco de las estafas por teléfono: un falso asesor la llama, la asusta y le pide pasar todo a una "cuenta segura".

## [0:25 – 0:55] La solución

Bóveda Sin Fronteras es nuestra propuesta para el reto "Plata sin fronteras" de Belo. Es una sola historia, de punta a punta. Andrés envía 200 USDC al celular de Rosa. Como ella no tiene cuenta, el pago no se rechaza: queda reservado y a Rosa le llega un link para reclamarlo. Si nadie lo reclama en un plazo fijo, la plata vuelve a Andrés por una regla del producto, no por una IA.

## [0:55 – 1:20] Primera vez y velocidad

Rosa abre el link. Una sola pregunta, "¿has usado una app de banco?", adapta la app: letra grande y frases completas para ella, vista compacta para Andrés. Confirma su celular, recibe sus pesos y elige guardarlos en pesos o en USDC. El segundo envío le llega en menos de un segundo, simulado en la demo.

## [1:20 – 2:20] La estafa frenada: el corazón

Son las 22:40 y un falso asesor de Belo llama a Rosa. Ella intenta mandar todo su saldo a una llave nueva. Nueve reglas fijas suman el riesgo: es la primera vez que le paga a esa llave, es casi todo su saldo, es tarde y la llave es nueva. Pero no bloqueamos a ciegas. La app pausa y pregunta: "¿Alguien te está pidiendo este pago por teléfono?". Rosa responde con sus palabras, escribiendo o por voz.

Jev, de TypeSafe, convierte esa respuesta en juicios: si hay suplantación, qué tipo de estafa parece y cuánta presión hay. En esta demo los juicios son simulados, y la pantalla lo dice. Después, una regla escrita en código decide: si la suplantación supera 0,8, el pago se retiene. No sale ni un peso, Rosa puede llamar a Andrés y a él le llega un aviso. Todo queda a la vista: qué reglas saltaron, qué entendió Jev y qué línea decidió.

## [2:20 – 2:45] Principio y riesgo

Hay una regla que no negociamos: ninguna IA mueve, congela ni libera plata. La IA solo puede pausar o retener un pago siguiendo reglas escritas en código, y la última palabra es de la persona. También reconocemos un riesgo: alguien puede imitar los links de reclamo para hacer phishing. Por eso la app enseña que Belo nunca pide por teléfono mover la plata ni compartir códigos.

## [2:45 – 3:00] Por qué es viable y cierre

Belo podría probarlo pronto. El vigilante es TypeScript puro, sin dependencias del framework y con más de 180 pruebas automáticas. Pasar de Jev simulado a Jev en vivo cambia una sola función en el servidor, y ese es nuestro siguiente paso. Pruébenla: la demo es guiada y dura tres minutos.

## Notas para el equipo

- Cubre lo que pide la hoja de ruta: problema, solución, para quién, plazo del reclamo, riesgo de phishing y Jev en vivo como siguiente paso.
- El plazo del reclamo y la educación contra el phishing no aparecen en la demo; el pitch los menciona, como indica el spec (§6.4).
- No se cita la regulación colombiana: el spec (§4) pide verificarla antes de nombrarla.
