# Bóveda Sin Fronteras

Demo para el reto de Belo **"Plata sin fronteras"**: una sola historia de punta a punta en la que Andrés, en Chile, le envía plata a su mamá Rosa, en Colombia, que nunca tuvo cuenta bancaria. En el camino, un vigilante antiestafa frena un pago que un falso asesor de Belo le pide a Rosa.

> [!IMPORTANT]
> Todo es ficticio y simulado: las personas, los datos, los tiempos, los rieles de pago, el registro y los juicios de IA. Ninguna IA mueve, congela ni libera plata.

## Para quién

Para personas que mueven plata entre países de Latinoamérica: migrantes, freelancers y sus familias, incluidas personas mayores que nunca usaron un banco ni una app financiera. La misma interfaz sirve a quien la usa por primera vez (nivel **Sencillo**: letra grande, frases completas) y a quien domina la tecnología (nivel **Compacto**).

## La historia

| # | Momento | Qué se ve |
|---|---|---|
| 1 | **Enviar a alguien sin cuenta** | Andrés envía 200 USDC al celular de Rosa. El pago no se rechaza: el grafo recorre débito, tasa fijada, vigilante y controles antilavado, y se detiene en "Esperando a Rosa". La plata queda reservada para ella. |
| 2 | **Primera vez** | Rosa recibe un link estilo WhatsApp (simulado). Una pregunta elige su nivel, confirma su celular con un código simulado, recibe COP 698.132 y elige guardarlos en pesos o en USDC. |
| 3 | **Velocidad** | Andrés envía 20 USDC más. Rosa ya tiene cuenta y recibe en 740 ms (simulado). |
| 4 | **Estafa frenada** | A las 22:40, Rosa intenta enviar todo su saldo a una llave nueva. El vigilante pausa y pregunta. Rosa responde con sus palabras, por voz o por escrito. Un lector local de español pondera lo que entiende (contacto, se presenta como Belo o un banco, cuenta en peligro, prisa, secreto, familiar en emergencia…) y los juicios simulados de Jev detectan la suplantación y el pago queda retenido. Rosa puede llamar a Andrés, y a él le llega un aviso. En pantalla, los paneles "Vigilante" y "Jev (simulado)" muestran las reglas que saltaron, el puntaje, los juicios y la línea que decidió. |
| 5 | **Compra falsa** | Rosa paga COP 150.000 a una tienda. El riesgo es bajo: el pago pasa con un aviso suave y ella decide si continúa. |

Aún no construidos: el reporte "Me estafaron" (segunda parte del momento 5) y el asesor de ahorro (momento 6).

La app abre en una **página de presentación** (`/`) y la demo vive en **`/demo`**, con una **guía paso a paso** que explica cada momento y resalta qué tocar. "Atajos" cambia a los controles del presentador. Al llegar a la estafa, los mensajes anteriores pasan a segundo plano.

## Demo en línea

https://boveda-sin-fronteras.onrender.com (plan gratuito de Render: si estuvo sin visitas, tarda cerca de un minuto en despertar y la demo vuelve al inicio).

## Cómo correrlo

Requisitos: Node 24 o superior y pnpm (la versión está en `packageManager` de `package.json`).

```bash
pnpm install --frozen-lockfile
pnpm dev        # desarrollo en http://127.0.0.1:3000 (demo en /demo)
pnpm verify     # typecheck + pruebas + build; es lo mismo que corre en CI
```

Para la demo en vivo, o para abrirla desde un teléfono o tablet en la misma red, usa el build de producción, que escucha en `0.0.0.0` y respeta `PORT`:

```bash
pnpm build && pnpm start    # http://localhost:3000 o http://<IP-del-computador>:3000
```

El estado vive en memoria: se pierde al reiniciar el servidor, y el botón "Reiniciar" lo devuelve al inicio. Todas las pestañas abiertas ven el mismo estado.

## Arquitectura

Una sola app Next.js (App Router) en TypeScript estricto, sin base de datos ni dependencias fuera de Next y React. La lógica vive en `src/domain/`, TypeScript puro sin imports del framework: el dinero en enteros, el libro de saldos, los pagos por reclamar, el vigilante (reglas deterministas R1–R7 y T1–T2 con un puntaje que decide entre pasar, avisar, pausar o retener), los juicios de Jev simulados y la política que los combina. La ruta `/api/demo` valida cada acción antes de despacharla y devuelve el estado; la interfaz (`src/ui/`) lo dibuja y lo consulta cada 1,5 s. Decisiones en [`docs/adr/`](docs/adr/).

## Qué es simulado

- **Jev** (System One de TypeSafe): sus juicios salen de respuestas escritas a mano para las frases del guion y, para cualquier otra frase, de un lector local de español con señales y pesos fijos (`src/domain/interpret.ts`), que reconoce negaciones simples como "nadie me llamó". No es un modelo de lenguaje ni hay llamada en vivo. Cada juicio lleva el rótulo "Respuesta simulada de Jev (ilustrativa)". Si no hay señales suficientes, la app vuelve a preguntar con botones Sí y No.
- **Los tiempos** del grafo (540 ms, 740 ms) son ilustrativos, no medidos.
- **Los rieles de pago, el cambio y el KYC**: no hay integración real. La tasa de la demo es la TRM de 3.490,66 COP por USDC, fijada a mano.
- **El link de WhatsApp, el SMS, el código de un solo uso y las llamadas** se muestran como tarjetas rotuladas "Simulado".
- **Los datos**: personas, números y llaves son inventados.
- **La voz** usa el reconocimiento del navegador (mejor en Chrome), que envía el audio al fabricante del navegador. Siempre se puede escribir.

## Lo que no hace

- **Ninguna IA ni agente mueve, congela ni libera plata.** Los juicios de IA solo pueden pausar un pago o retenerlo mediante una política escrita en código, y una retención nunca mueve plata. La persona confirma o cancela cada pago.
- **No notifica a autoridades ni a organismos de control.** Una retención preventiva tras un reporte solo se pone en cola para revisión humana.
- **No genera texto:** toda frase visible está escrita de antemano por una persona.
- **No hace llamadas de red** a proveedores de IA.

## Más

- [Planteamiento del reto](docs/reto-belo-plata-sin-fronteras.md)
- [Diseño de la demo](docs/superpowers/specs/2026-11-27-plata-sin-fronteras-demo-design.md)
- [Guion de la demo](docs/demo-guion.md)
- [Hoja de ruta](docs/hoja-de-ruta-prs.md)
