'use client';

import { useEffect, useState } from 'react';
import { claimantOf } from '../domain/claims.ts';
import { PAYMENT_STEPS } from '../domain/payments.ts';
import type { DemoState, Payment, PaymentStepId, TraceStep } from '../domain/types.ts';
import { elapsedMs, graphPayment, ranSteps, watchdogOpen } from './graph-logic.ts';
import { WatchdogView } from './WatchdogView.tsx';

/** Each step takes this many times its simulated duration on screen. */
const SLOW_MOTION = 4;

const STEP_NAMES: Record<PaymentStepId, string> = {
  fx: 'Tasa', watchdog: 'Vigilante', aml: 'Antilavado', debit: 'Débito', credit: 'Crédito',
};
const STATUS_TAGS: Record<Payment['status'], string> = {
  completed: 'Completado', 'pending-claim': 'Por reclamar', 'awaiting-confirm': 'Por confirmar',
  paused: 'En pausa', held: 'Retenido', cancelled: 'Cancelado',
};
// A symbol and a spoken name for each state, so colour is never the only cue.
const MARKS: Record<TraceStep['status'] | 'idle', { symbol: string; name: string }> = {
  done: { symbol: '✓', name: 'listo' }, stopped: { symbol: '‖', name: 'detenido' },
  waiting: { symbol: '…', name: 'en espera' }, idle: { symbol: '', name: 'sin recorrer' },
};

function Route({ state, payment }: { state: DemoState; payment: Payment }) {
  const ran = ranSteps(payment.trace);
  const [shown, setShown] = useState(0);
  const nextMs = ran[shown]?.ms;
  // Only numbers as dependencies: a poll that brings the same route must not restart the step.
  useEffect(() => {
    if (nextMs === undefined) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = setTimeout(() => setShown(still ? ran.length : shown + 1), still ? 0 : nextMs * SLOW_MOTION);
    return () => clearTimeout(timer);
  }, [shown, nextMs, ran.length]);

  const revealed = Math.min(shown, ran.length);
  const settled = revealed === ran.length;
  const toClaim = payment.status === 'pending-claim';
  const waitingFor = toClaim ? claimantOf(state, payment.id)?.name : undefined;
  const last = toClaim ? PAYMENT_STEPS.length - 1 : ran.length - 1;
  const position = settled ? last : revealed;
  const ownerId = state.keys[payment.toKey]?.ownerId;
  const crossBorder = ownerId != null && state.users[ownerId].country !== state.users[payment.fromUserId].country;

  return (
    <>
      <div className="route-head">
        <p><b>{elapsedMs(ran.slice(0, revealed))} ms</b> (simulado)</p>
        <p className="route-tag" data-status={settled ? payment.status : undefined} role="status">
          {settled ? STATUS_TAGS[payment.status] : 'En camino'}
        </p>
      </div>
      <div className="route">
        <span className="packet" aria-hidden="true" style={{
          left: `${(position + 0.5) * (100 / PAYMENT_STEPS.length)}%`,
          transitionDuration: `${(nextMs ?? PAYMENT_STEPS[PAYMENT_STEPS.length - 1].ms) * SLOW_MOTION}ms`,
        }} />
        <ol>
          {PAYMENT_STEPS.map(({ id }, index) => {
            const step = index < revealed ? ran[index] : undefined;
            const waiting = settled && toClaim && id === 'credit';
            const status = step?.status ?? (waiting ? 'waiting' : 'idle');
            const name = id === 'credit' && toClaim ? `Esperando a ${waitingFor}` : STEP_NAMES[id];
            return (
              <li key={id} data-status={status}>
                <i aria-hidden="true">{MARKS[status].symbol}</i>
                <span>{name}</span>
                <small>{step ? `${step.ms} ms` : '—'}</small>
                <em className="sr-only">{MARKS[status].name}</em>
              </li>
            );
          })}
        </ol>
      </div>
      <div className="settlement">
        <p>Compensación entre países en dólares digitales (después, por lotes)</p>
        <div className="settlement-lane">
          {settled && crossBorder && payment.status === 'completed' && <span aria-hidden="true" />}
        </div>
      </div>
      {watchdogOpen(payment) && revealed >= Math.min(2, ran.length) && (
        // A new key when the typed answer arrives: only then does the view switch tabs by itself.
        <WatchdogView key={payment.pause ? 'judged' : 'open'} state={state} payment={payment} />
      )}
    </>
  );
}

/** The middle column: the route of the newest payment. */
export function PaymentGraph({ state }: { state: DemoState }) {
  const payment = graphPayment(state.payments);
  return (
    <section className={payment ? 'payment' : 'graph-space'} aria-label="Recorrido del pago">
      {payment ? <Route key={payment.id} state={state} payment={payment} />
        : <p>Cuando se envíe un pago, aquí se ve su recorrido.</p>}
    </section>
  );
}
