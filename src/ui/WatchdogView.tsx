'use client';

import type { CSSProperties } from 'react';
import { JEV_LABEL } from '../domain/copy.ts';
import { buildPauseRequest } from '../domain/jev.ts';
import type { DemoState, Payment, WatchdogLevel } from '../domain/types.ts';
import { decimal, decisionLine } from './graph-logic.ts';
import { LEVEL_NAMES, jevRows } from './network-logic.ts';

// Jev's bars fill one after another; the decision comes after the last one (milliseconds).
const FIRST_BAR = 350;
const BAR_GAP = 900;
const BAR_FILL = 750;

type Vars = CSSProperties & Record<`--${string}`, string>;
const ms = (value: number) => `${Math.round(value)}ms`;

/** The score ring: it grows with the network and names the level once the rules are done. */
export function ScoreTile({ score, level }: { score: number; level: WatchdogLevel | null }) {
  const style: Vars = { '--score': `${Math.min(score, 100)}%` };
  return (
    <section className="tile score-tile" aria-label="Puntaje del vigilante">
      <h3 className="eyebrow">Vigilante</h3>
      <div className="ring" data-tone={score >= 50 ? 'high' : score >= 25 ? 'mid' : undefined} style={style}>
        <b>{score}</b>
      </div>
      <p className="level">{level ? `Nivel: ${LEVEL_NAMES[level]}` : ' '}</p>
    </section>
  );
}

/** What Jev was asked and answered, and the decision the policy took. */
export function JevPanel({ state, payment, ready }: { state: DemoState; payment: Payment; ready: boolean }) {
  const { pause } = payment;
  // Without a typed answer the questions are shown dimmed: they are the ones Jev would get.
  const request = pause?.request ?? buildPauseRequest('', { amount: payment.amount, toKeyMasked: '' });
  const judged = Boolean(pause?.response);
  const rows = jevRows(request, pause?.response ?? null);
  // With Jev's answer the line waits for the bars, not for the network: both start when this mounts.
  const line = ready || judged ? decisionLine(state, payment) : null;
  const tone = payment.status === 'paused' && !pause ? 'wait' : pause?.decision === 'buttons' ? 'neutral' : undefined;
  const after: Vars | undefined = judged ? { '--start': ms(FIRST_BAR + rows.length * BAR_GAP) } : undefined;
  return (
    <section className="tile jev-panel" aria-label="Jev (simulado)">
      <h3 className="eyebrow">Jev (simulado)</h3>
      {pause ? <p className="quote" data-clamp={pause.signals.length > 0 || undefined}>“{pause.text}”</p>
        : <p className="jev-empty">Jev solo entra cuando la persona responde con sus palabras.</p>}
      {pause && pause.signals.length > 0 && (
        <p className="jev-signals">
          <span className="jev-signals-lead">Entendió:</span>
          {pause.signals.map((signal) => (
            <span key={signal.id} aria-hidden="true" data-negated={signal.negated || undefined}
              title={signal.negated ? `${signal.label}: descartado por una negación` : `${signal.label}: ${signal.effect}`}>
              {signal.short} <b>{signal.negated ? 'no' : signal.effect.split(' ')[0]}</b>
            </span>
          ))}
          <span className="sr-only">
            {pause.signals.map((s) => `${s.label}: ${s.negated ? 'descartado por una negación' : s.effect}.`).join(' ')}
          </span>
        </p>
      )}
      <div className="jev-rows" data-dim={!judged || undefined}>
        {rows.map((row, i) => {
          const start = FIRST_BAR + i * BAR_GAP;
          const turn = row.crosses && row.share && row.threshold !== null
            ? start + BAR_FILL * (row.threshold / row.share) : start;
          const style: Vars = { '--start': ms(start), '--turn': ms(turn), '--end': ms(start + BAR_FILL) };
          return (
            <div key={row.id} className="jev-row" data-crosses={row.crosses || undefined} style={style}>
              <span className="jev-q">{row.question}</span>
              <div className="jev-track">
                {row.share !== null && <i style={{ width: `${row.share * 100}%` }} />}
                {row.threshold !== null && (
                  <span className="jev-tick" style={{ left: `${row.threshold * 100}%` }}>
                    <b>{decimal.format(row.threshold)}</b>
                  </span>
                )}
              </div>
              <span className="jev-value" aria-hidden="true">{row.value}</span>
              {row.criteria && <span className="jev-criteria" aria-hidden="true">{row.criteria}</span>}
              {row.full && <span className="sr-only">{row.full}</span>}
            </div>
          );
        })}
      </div>
      {pause && !pause.response && <p className="jev-note">No hay señales suficientes para juzgar: la persona responde con los botones.</p>}
      {line && <p className="decision" role="status" data-tone={tone} data-late={judged || undefined} style={after}>{line}</p>}
      {/* With the answers from the first moment: every judgment on screen carries the label. */}
      {judged && <p className="jev-note jev-legend">{JEV_LABEL}</p>}
    </section>
  );
}
