import type { Metadata } from 'next';
import { FX_TEXT } from '../domain/money.ts';
import './landing.css';

export const metadata: Metadata = {
  title: 'Bóveda Sin Fronteras',
  description: 'Enviar USDC a un celular de Latinoamérica, aunque no tenga cuenta, y frenar estafas preguntando antes de bloquear.',
};

// Every sentence on this page is fixed copy. Nothing here is measured: the demo says what is simulated.
const PROBLEMS = [
  { title: 'Quien recibe no tiene cuenta', text: 'Muchas familias no usan bancos. Hoy el pago se rechaza o hay que ir a buscar efectivo.' },
  { title: 'Mandar plata es lento y caro', text: 'Entre países, una remesa puede tardar días y perder parte en comisiones y en el cambio.' },
  { title: 'Las estafas buscan a los mayores', text: 'Un falso asesor llama, asusta y pide mover todo a una «cuenta segura». Bloquear a ciegas tampoco ayuda.' },
];

const STEPS = [
  { n: '01', title: 'Enviar a un celular', text: 'Andrés manda 200 USDC al número de su mamá. Como ella no tiene cuenta, la plata queda reservada y le llega un link para reclamarla.' },
  { n: '02', title: 'Primera vez, sin miedo', text: 'Una sola pregunta adapta la app: letra grande y frases completas para Rosa, vista compacta para quien ya sabe.' },
  { n: '03', title: 'Recibir en segundos', text: `El segundo envío llega en 740 ms (simulado), en pesos o en USDC. Tasa de la demo: ${FX_TEXT} pesos por USDC.` },
  { n: '04', title: 'Frenar la estafa', text: 'A las 22:40, Rosa intenta mandar todo su saldo a una llave nueva. El vigilante pausa, pregunta y retiene el pago.' },
];

const FLOW = [
  { title: 'Reglas fijas', text: '9 reglas con pesos claros: primer pago, casi todo el saldo, hora inusual, llave nueva…' },
  { title: 'Pausa y pregunta', text: '«¿Alguien te está pidiendo este pago por teléfono?» La persona responde con sus palabras o por voz.' },
  { title: 'Jev interpreta', text: 'Juicios tipados: suplantación, tipo de estafa y presión, cada uno con su probabilidad. Simulado en esta demo.' },
  { title: 'La política decide', text: 'Una regla escrita en código: sobre 0,8 de suplantación, se retiene. Si no, pide confirmar.' },
  { title: 'La persona confirma', text: 'Ninguna IA mueve ni libera plata. Una retención nunca mueve un peso.' },
];

const ADOPTION = [
  { value: '0', label: 'dependencias del framework en el vigilante: TypeScript puro, listo para llevarse' },
  { value: '1', label: 'función cambia para pasar de Jev simulado a Jev en vivo, en el servidor' },
  { value: '170+', label: 'pruebas automáticas sobre el dinero, las reglas, la política y la guía' },
  { value: 'USDC', label: 'y saldos locales en pesos: conceptos que Belo ya usa' },
];

const SIMULATED = [
  'Jev (System One de TypeSafe): sus juicios salen de respuestas escritas a mano y de un lector local de español.',
  'Los tiempos del recorrido (540 ms, 740 ms) son ilustrativos, no medidos.',
  'No hay rieles de pago, cambio ni KYC reales. El link, el SMS y las llamadas se muestran como simulados.',
  'Personas, números, montos y llaves son inventados.',
];

function Lock() {
  return (
    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2.2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="8" width="16" height="11" rx="2.5" />
      <path d="M8 8V6.5a4 4 0 0 1 8 0V8M12 12.5V15" />
    </svg>
  );
}

/** A still picture of the key moment, drawn with HTML: the pause, the answer and the hold. */
function HeroPhone() {
  return (
    <div className="hero-phone" aria-hidden="true">
      <div className="hp-head"><span className="avatar">RO</span><b>Rosa</b><span className="hp-time">22:40</span></div>
      <p className="hp-bubble">Un momento, Rosa. Es casi todo lo que tienes. ¿Alguien te está pidiendo este pago por teléfono ahora mismo?</p>
      <p className="hp-bubble hp-user">me llamó uno de Belo diciendo que mi cuenta estaba en peligro</p>
      <div className="hp-signals">
        <span>Dice ser de una entidad <b>+0,45</b></span>
        <span>Cuenta en peligro <b>+0,25</b></span>
      </div>
      <p className="hp-bubble hp-held">Retuvimos tu pago. No salió nada de tu plata.</p>
      <span className="hp-button">Llamar a Andrés</span>
      <span className="hp-tag">Simulado</span>
    </div>
  );
}

export default function Landing() {
  return (
    <div className="landing">
      <header className="l-nav">
        <a className="brand" href="/"><i><Lock /></i>Bóveda Sin Fronteras</a>
        <nav aria-label="Secciones">
          <a href="#como">Cómo funciona</a>
          <a href="#vigilante">El vigilante</a>
          <a href="#belo">Para Belo</a>
        </nav>
        <a className="l-cta small" href="/demo">Probar la demo</a>
      </header>

      <main>
        <section className="l-hero">
          <div className="hero-copy">
            <p className="l-eyebrow">Propuesta para el reto «Plata sin fronteras»</p>
            <h1>Mandar plata a tu familia, aunque no tenga banco, y sin caer en estafas.</h1>
            <p className="lead">
              Bóveda Sin Fronteras envía USDC a cualquier celular de Latinoamérica. Si quien recibe no tiene cuenta,
              la plata la espera. Y cuando un pago huele a estafa, el vigilante pregunta antes de bloquear.
            </p>
            <div className="hero-actions">
              <a className="l-cta" href="/demo">Probar la demo guiada</a>
              <a className="l-ghost" href="#como">Ver cómo funciona</a>
            </div>
            <p className="hero-note">11 pasos, unos 3 minutos. Datos ficticios. <b>Ninguna IA mueve tu plata.</b></p>
          </div>
          <HeroPhone />
        </section>

        <section className="band" aria-labelledby="problema">
          <h2 id="problema" className="section-title">El problema</h2>
          <div className="cards three">
            {PROBLEMS.map((p) => (
              <article key={p.title} className="l-card"><h3>{p.title}</h3><p>{p.text}</p></article>
            ))}
          </div>
        </section>

        <section className="people" aria-labelledby="para-quien">
          <h2 id="para-quien" className="section-title">Para quién</h2>
          <p className="section-lead">Una sola app para quien domina la tecnología y para quien la usa por primera vez.</p>
          <div className="cards two">
            <article className="l-card person">
              <span className="avatar big">AN</span>
              <div><h3>Andrés, 29 · Santiago, Chile</h3>
                <p>Freelancer, cobra en dólares digitales y le manda plata a su mamá todos los meses. Quiere que llegue rápido y completa.</p></div>
            </article>
            <article className="l-card person">
              <span className="avatar big">RO</span>
              <div><h3>Rosa, 68 · Bogotá, Colombia</h3>
                <p>Nunca tuvo cuenta bancaria y usa WhatsApp. Necesita entender cada paso y estar protegida cuando alguien la presiona.</p></div>
            </article>
          </div>
        </section>

        <section id="como" className="band" aria-labelledby="como-t">
          <h2 id="como-t" className="section-title">Una historia, de punta a punta</h2>
          <ol className="steps">
            {STEPS.map((s) => (
              <li key={s.n}><span className="step-n">{s.n}</span><h3>{s.title}</h3><p>{s.text}</p></li>
            ))}
          </ol>
        </section>

        <section id="vigilante" className="dark" aria-labelledby="vigilante-t">
          <p className="l-eyebrow">La pieza que construimos a fondo</p>
          <h2 id="vigilante-t">El vigilante pregunta en vez de bloquear</h2>
          <p className="section-lead">
            Las reglas detectan el riesgo; el lenguaje explica el contexto; una política escrita en código decide; la persona confirma.
            Cada paso queda a la vista en la demo.
          </p>
          <ol className="flow">
            {FLOW.map((f, i) => (
              <li key={f.title}><span className="flow-i">{i + 1}</span><h3>{f.title}</h3><p>{f.text}</p></li>
            ))}
          </ol>
        </section>

        <section id="belo" className="band" aria-labelledby="belo-t">
          <h2 id="belo-t" className="section-title">Listo para que Belo lo pruebe</h2>
          <div className="stats">
            {ADOPTION.map((a) => (
              <div key={a.label} className="stat"><b>{a.value}</b><span>{a.label}</span></div>
            ))}
          </div>
        </section>

        <section className="band" aria-labelledby="simulado">
          <h2 id="simulado" className="section-title">Qué es simulado</h2>
          <ul className="honest">
            {SIMULATED.map((line) => <li key={line}>{line}</li>)}
          </ul>
        </section>

        <section className="final">
          <h2>Pruébala tú.</h2>
          <p>La guía te lleva paso a paso: envía, recibe y trata de estafar a Rosa con tus propias palabras.</p>
          <a className="l-cta" href="/demo">Abrir la demo</a>
        </section>
      </main>

      <footer className="l-foot">
        <p>Demo con datos ficticios para un hackathon. No está afiliada a Belo ni a TypeSafe.</p>
      </footer>
    </div>
  );
}
