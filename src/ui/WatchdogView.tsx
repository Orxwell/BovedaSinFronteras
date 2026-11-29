'use client';

import { useState } from 'react';
import { JEV_LABEL, REASON_COPY } from '../domain/copy.ts';
import type { DemoState, Payment, PauseRecord, WatchdogLevel } from '../domain/types.ts';
import { decisionLine, formatAnswer } from './graph-logic.ts';

const LEVEL_NAMES: Record<WatchdogLevel, string> = {
  allow: 'permitir', notice: 'aviso', pause: 'pausa', hold: 'retención',
};

function Rules({ watchdog }: { watchdog: Payment['watchdog'] }) {
  return (
    <ul className="reasons">
      {watchdog.reasons.map(({ id, weight }) => (
        <li key={id}><span>{REASON_COPY[id].compact}</span><b>+{weight}</b></li>
      ))}
      <li className="score"><span>Puntaje · nivel: {LEVEL_NAMES[watchdog.level]}</span><b>{watchdog.score}</b></li>
    </ul>
  );
}

function Jev({ pause }: { pause: PauseRecord | null }) {
  if (!pause) return <p className="jev-empty">Jev solo entra cuando la persona responde con sus palabras.</p>;
  const { text, request, response } = pause;
  return (
    <>
      <p className="quote">“{text}”</p>
      <dl>
        {Object.entries(request.questions).map(([id, question]) => {
          const answer = response?.answers[id];
          return (
            <div key={id}>
              <dt>{question.instructions}</dt>
              {answer && <dd>{formatAnswer(question, answer)}</dd>}
            </div>
          );
        })}
      </dl>
      {!response && <p className="jev-note">Sin coincidencia en el guion: no hay respuesta de Jev.</p>}
    </>
  );
}

/** How the watchdog decided. It opens on Jev only when there is a typed answer to show. */
export function WatchdogView({ state, payment }: { state: DemoState; payment: Payment }) {
  const [tab, setTab] = useState<'rules' | 'jev'>(payment.pause ? 'jev' : 'rules');
  const line = decisionLine(state, payment);
  const button = (id: 'rules' | 'jev', label: string) => (
    <button type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>
  );
  return (
    <>
      <section className="watchdog" aria-label="Vista del vigilante">
        <div className="watchdog-tabs" role="group" aria-label="Qué mostrar">
          {button('rules', `Reglas · ${payment.watchdog.score}`)}
          {button('jev', 'Jev (simulado)')}
        </div>
        <div className="watchdog-body" tabIndex={0}>
          {tab === 'rules' ? <Rules watchdog={payment.watchdog} /> : <Jev pause={payment.pause} />}
        </div>
      </section>
      {line && <p className="decision" role="status">{line}</p>}
      {/* Outside the tabs: the judgment in the line above stays labelled on both of them. */}
      {payment.pause?.response && <p className="jev-note">{JEV_LABEL}</p>}
    </>
  );
}
