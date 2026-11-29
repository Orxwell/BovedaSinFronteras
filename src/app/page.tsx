import type { Metadata } from 'next';
import type { CSSProperties } from 'react';
import { FX_TEXT } from '../domain/money.ts';
import './landing.css';

export const metadata: Metadata = {
  title: 'Bóveda Sin Fronteras',
  description: 'Prototipo para el reto «Plata sin fronteras» de Belo: envíos entre países para quien no tiene banco, con un vigilante contra estafas.',
};

// Every sentence on this page is fixed copy, short enough to read in a minute or two.
// Nothing here is measured: the demo labels what is simulated.
const MOMENTS = [
  { title: 'Enviar a quien no tiene cuenta', text: 'El pago no se rechaza: queda reservado y a Rosa le llega un link para reclamarlo.' },
  { title: 'Recibir en segundos', text: 'Con cuenta, el envío llega en 740 ms (simulado), en pesos o en USDC.' },
  { title: 'Frenar la estafa', text: 'Ante un pago raro, el vigilante pausa y pregunta. Si la respuesta suena a estafa, lo retiene.' },
];
const CHAIN = ['Reglas fijas', 'Una pregunta', 'Jev interpreta', 'Política en código', 'La persona decide'];

/** When each line of the moment arrives, in milliseconds after load. */
const at = (ms: number): CSSProperties & Record<'--at', string> => ({ '--at': `${ms}ms` });

function Lock() {
  return (
    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2.2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="8" width="16" height="11" rx="2.5" />
      <path d="M8 8V6.5a4 4 0 0 1 8 0V8M12 12.5V15" />
    </svg>
  );
}

/** The demo's key moment, played once: the pause, Rosa's answer, what was understood, the hold. */
function ScamMoment() {
  return (
    <figure className="moment" aria-label="Ejemplo simulado: el vigilante pausa un pago y lo retiene">
      <div className="moment-head">
        <span className="avatar" aria-hidden="true">RO</span>
        <b>Rosa</b>
        <span className="moment-time">22:40 · simulado</span>
      </div>
      <p className="m-bubble" style={at(300)}>¿Alguien te está pidiendo este pago por teléfono ahora mismo?</p>
      <p className="m-bubble m-user" style={at(1100)}>me llamó uno de Belo diciendo que mi cuenta estaba en peligro</p>
      <p className="m-read" style={at(1900)}>
        Entendió: contacto <b>+0,35</b> · entidad <b>+0,45</b> · peligro <b>+0,25</b>
      </p>
      <p className="m-bubble m-held" style={at(2600)}>Retuvimos tu pago. No salió nada de tu plata.</p>
    </figure>
  );
}

export default function Landing() {
  return (
    <div className="landing">
      <header className="l-nav">
        <a className="brand" href="/"><i><Lock /></i>Bóveda Sin Fronteras</a>
        <a className="l-cta small" href="/demo">Probar la demo</a>
      </header>

      <main>
        <section className="l-hero">
          <div className="l-hero-copy">
            <h1>Envíos entre países para quien no tiene banco, con un vigilante contra estafas.</h1>
            <p className="lead">
              Prototipo para el reto «Plata sin fronteras» de Belo. La demo recorre una historia de punta a punta: Andrés, en
              Chile, le envía USDC a su mamá Rosa, en Colombia, que nunca tuvo cuenta. Después, un falso asesor intenta
              quitarle la plata y la app lo frena.
            </p>
            <a className="l-cta" href="/demo">Probar la demo</a>
            <p className="hero-note">La demo es guiada y dura unos 3 minutos. Todos los datos son ficticios.</p>
          </div>
          <ScamMoment />
        </section>

        <section className="l-moments" aria-labelledby="como">
          <h2 id="como">Así funciona</h2>
          <ol>
            {MOMENTS.map((m) => <li key={m.title}><h3>{m.title}</h3><p>{m.text}</p></li>)}
          </ol>
        </section>

        <section className="l-principle" aria-labelledby="principio">
          <h2 id="principio">Ninguna IA mueve tu plata.</h2>
          <p>
            Reglas fijas detectan el riesgo, Jev interpreta lo que la persona responde (simulado en esta demo) y una política
            escrita en código decide si retener o pedir confirmación. La última palabra siempre es de la persona.
          </p>
          <ol className="chain" aria-label="Cómo decide">
            {CHAIN.map((step) => <li key={step}>{step}</li>)}
          </ol>
        </section>

        <section className="l-end">
          <p>Para Belo: el vigilante es TypeScript sin dependencias del framework, y pasar a Jev en vivo cambia una sola función.</p>
          <a className="l-cta" href="/demo">Probar la demo</a>
        </section>
      </main>

      <footer className="l-foot">
        <p>
          Datos ficticios. Jev, los tiempos, el link, el SMS y las llamadas son simulados. Tasa de la demo: TRM {FX_TEXT} pesos
          por USDC. No está afiliada a Belo ni a TypeSafe.
        </p>
      </footer>
    </div>
  );
}
