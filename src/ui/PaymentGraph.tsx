'use client';

import { useEffect, useState } from 'react';
import { claimantOf } from '../domain/claims.ts';
import { REASON_COPY } from '../domain/copy.ts';
import { PAYMENT_STEPS } from '../domain/payments.ts';
import type { DemoState, Payment, PaymentStepId } from '../domain/types.ts';
import { elapsedMs, graphPayment, ranSteps } from './graph-logic.ts';
import { NETWORK_LAYOUTS } from './network-layout.ts';
import type { NodeSpot } from './network-layout.ts';
import {
  LEVEL_NAMES, gateView, lastSignal, levelText, progress, ruleStateAt, ruleTimeline, rulesPhaseMs, scoreAt,
  stepPhaseMs,
} from './network-logic.ts';
import { JevPanel, ScoreTile } from './WatchdogView.tsx';

const STEP_NAMES: Record<PaymentStepId, string> = {
  fx: 'Tasa', watchdog: 'Vigilante', aml: 'Antilavado', debit: 'Débito', credit: 'Crédito',
};
const STATUS_TAGS: Record<Payment['status'], string> = {
  completed: 'Completado', 'pending-claim': 'Por reclamar', 'awaiting-confirm': 'Por confirmar',
  paused: 'En pausa', held: 'Retenido', cancelled: 'Cancelado',
};
const WATCHDOG = PAYMENT_STEPS.findIndex(({ id }) => id === 'watchdog');
const ARC = 2 * Math.PI * 20;

function useNarrow(): boolean {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const query = window.matchMedia('(max-width: 899px)');
    const update = () => setNarrow(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return narrow;
}

/** A glowing dash that runs along an edge while `k` goes from 0 to 1. */
function Spark({ d, k, tone }: { d: string; k: number; tone?: 'hot' | 'faint' }) {
  if (k <= 0 || k >= 1) return null;
  return <path className="spark" data-tone={tone} d={d} pathLength={100} strokeDasharray="8 100"
    strokeDashoffset={8 - 108 * k} />;
}

function Label({ spot, lines }: { spot: NodeSpot; lines: string[] }) {
  return (
    <text className="net-label" x={spot.lx} y={spot.ly} textAnchor={spot.anchor}>
      {lines.map((line, i) => <tspan key={i} x={spot.lx} dy={i === 0 ? 0 : 13} className={i ? 'sub' : undefined}>{line}</tspan>)}
    </text>
  );
}

function Route({ state, payment }: { state: DemoState; payment: Payment }) {
  const narrow = useNarrow();
  const layout = NETWORK_LAYOUTS[narrow ? 'narrow' : 'wide'];
  const ran = ranSteps(payment.trace);
  const { reasons, score: finalScore, level } = payment.watchdog;
  const [shown, setShown] = useState(0);
  const [t, setT] = useState(0);
  const running = shown < ran.length;
  const phase = running ? stepPhaseMs(ran[shown], reasons) : 0;
  // A clock per step. Only numbers as dependencies: a poll that brings the same route must not restart it.
  useEffect(() => {
    if (!running) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(ran.length);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const elapsed = now - start;
      if (elapsed >= phase) {
        setT(0);
        setShown((current) => current + 1);
        return;
      }
      setT(elapsed);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [running, shown, phase, ran.length]);

  /** Milliseconds into step `index`: Infinity once it ran, below zero before it starts. */
  const at = (index: number) => (index < shown ? Infinity : index === shown && running ? t : -1);
  const settled = !running;
  const ruleT = at(WATCHDOG);
  const timeline = ruleTimeline(reasons);
  const score = Number.isFinite(ruleT) ? scoreAt(timeline, ruleT) : finalScore;
  const judged = shown > WATCHDOG;
  const gate = judged ? gateView(payment) : null;
  const toClaim = payment.status === 'pending-claim';
  const ms = elapsedMs(ran.slice(0, shown)) + (running ? ran[shown].ms * (t / phase) : 0);
  const ownerId = state.keys[payment.toKey]?.ownerId;
  const crossBorder = ownerId != null && state.users[ownerId].country !== state.users[payment.fromUserId].country;
  const { box, tasa, score: scoreSpot, gate: gateSpot, down, chips } = layout;

  return (
    <>
      <div className="hero">
        <div className="route-head">
          <p className="ms"><b>{Math.round(ms)} ms</b> <span>(simulado)</span></p>
          <p className="route-tag" data-status={settled ? payment.status : undefined} role="status">
            {settled ? STATUS_TAGS[payment.status] : 'En camino'}
          </p>
        </div>
        <svg className="net" viewBox={`0 0 ${layout.width} ${layout.height}`} aria-hidden="true"
          data-layout={narrow ? 'narrow' : 'wide'}>
          <rect className="net-box" x={box.x} y={box.y} width={box.w} height={box.h} rx={16} />
          <text className="net-box-label" x={box.labelX} y={box.labelY}>VIGILANTE · REGLAS FIJAS</text>
          <text className="net-box-label" x={box.msX} y={box.labelY} textAnchor="end">
            {PAYMENT_STEPS[WATCHDOG].ms} ms
          </text>

          <path className="edge" data-state={shown > 0 ? 'pass' : undefined} d={layout.lead} />
          <Spark d={layout.lead} k={progress(at(0), 0, phase)} />
          <g className="node" data-state={shown > 0 ? 'done' : undefined}>
            <circle cx={tasa.x} cy={tasa.y} r={12} />
            <text className="sym" x={tasa.x} y={tasa.y + 4}>{shown > 0 ? '✓' : ''}</text>
          </g>
          <Label spot={tasa} lines={[STEP_NAMES.fx, `${PAYMENT_STEPS[0].ms} ms`]} />

          {timeline.map((rule, i) => {
            const chip = chips[i];
            const ruleState = ruleStateAt(rule, ruleT);
            const applies = rule.weight !== null;
            const lit = applies && ruleT >= rule.settle;
            return (
              <g key={rule.id}>
                <path className="edge" data-state={ruleT >= rule.arrive ? 'pass' : undefined} d={layout.fanIn[i]} />
                <path className="edge" data-state={lit ? 'hot' : ruleState === 'off' ? 'off' : undefined} d={layout.fanOut[i]} />
                <Spark d={layout.fanIn[i]} k={progress(ruleT, rule.start, rule.arrive)} />
                <Spark d={layout.fanOut[i]} k={progress(ruleT, rule.settle, rule.end)} tone={applies ? 'hot' : 'faint'} />
                <g className="chip" data-state={ruleState}>
                  <rect className="chip-bg" x={chip.x} y={chip.y - chip.h / 2} width={chip.w} height={chip.h} rx={chip.h / 2} />
                  <rect className="chip-fill" x={chip.x} y={chip.y - chip.h / 2} rx={chip.h / 2} height={chip.h}
                    width={chip.w * (applies ? progress(ruleT, rule.arrive, rule.settle) : 0)} />
                  <circle cx={chip.x + 9} cy={chip.y} r={4} />
                  <text x={chip.x + 18} y={chip.y + 3.5}>{REASON_COPY[rule.id].compact}</text>
                  <text className="weight" x={chip.x + chip.w - 7} y={chip.y + 3.5} textAnchor="end">
                    {lit ? `+${rule.weight}` : ''}
                  </text>
                </g>
              </g>
            );
          })}

          <g className="node score" data-level={score >= 50 ? 'high' : score >= 25 ? 'mid' : undefined}>
            <circle className="track" cx={scoreSpot.x} cy={scoreSpot.y} r={20} />
            <circle className="arc" cx={scoreSpot.x} cy={scoreSpot.y} r={20} transform={`rotate(-90 ${scoreSpot.x} ${scoreSpot.y})`}
              strokeDasharray={`${(ARC * Math.min(score, 100)) / 100} ${ARC}`} opacity={score ? 1 : 0} />
            <text className="num" x={scoreSpot.x} y={scoreSpot.y + 5}>{score}</text>
          </g>
          <Label spot={scoreSpot} lines={['Puntaje']} />

          <path className="edge" data-state={gate ? (gate.tone === 'pass' ? 'pass' : 'hot') : undefined} d={layout.toGate} />
          <Spark d={layout.toGate} k={progress(ruleT, lastSignal(timeline), rulesPhaseMs(timeline))}
            tone={level === 'allow' ? undefined : 'hot'} />
          <g className="node gate" data-tone={gate?.tone}>
            <path d={`M${gateSpot.x} ${gateSpot.y - 17}L${gateSpot.x + 17} ${gateSpot.y}L${gateSpot.x} ${gateSpot.y + 17}L${gateSpot.x - 17} ${gateSpot.y}Z`} />
            <text className="sym" x={gateSpot.x} y={gateSpot.y + 4}>{gate?.symbol}</text>
          </g>
          <Label spot={gateSpot} lines={gate ? ['Umbral', levelText(level)] : ['Umbral']} />

          {down.map((spot, j) => {
            const index = WATCHDOG + 1 + j;
            const { id, ms: stepMs } = PAYMENT_STEPS[index];
            const waiting = settled && toClaim && id === 'credit';
            const blocked = gate !== null && gate.tone !== 'pass';
            const nodeState = shown > index ? 'done' : waiting ? 'wait' : blocked ? 'off' : undefined;
            const edgeState = shown > index || waiting ? 'pass' : blocked ? 'off' : undefined;
            const name = waiting ? `Esperando a ${claimantOf(state, payment.id)?.name}` : `${stepMs} ms`;
            const corner = layout.width - spot.x < 50;
            return (
              <g key={id}>
                <path className="edge" data-state={edgeState} d={layout.downEdges[j]} />
                <Spark d={layout.downEdges[j]} k={progress(at(index), 0, phase)} />
                <g className="node" data-state={nodeState}>
                  <circle cx={spot.x} cy={spot.y} r={10} />
                  <text className="sym" x={spot.x} y={spot.y + 4}>{shown > index ? '✓' : waiting ? '…' : ''}</text>
                </g>
                <text className="net-label" x={spot.lx} y={spot.ly} textAnchor={spot.anchor}>{STEP_NAMES[id]}</text>
                <text className="net-label sub" x={waiting && corner ? layout.width - 4 : spot.lx}
                  y={spot.ly + (waiting && corner ? 26 : 13)}
                  textAnchor={waiting && corner ? 'end' : spot.anchor}>{name}</text>
              </g>
            );
          })}
        </svg>
        <div className="sr-only">
          <ol>
            {PAYMENT_STEPS.map(({ id }, index) => (
              <li key={id}>
                {STEP_NAMES[id]}: {index < shown ? 'listo' : index === WATCHDOG && gate ? gate.name : 'sin recorrer'}
              </li>
            ))}
          </ol>
          {judged && (
            <ul>
              {reasons.map(({ id, weight }) => <li key={id}>{REASON_COPY[id].compact}: +{weight}</li>)}
              <li>Puntaje {finalScore} · nivel: {LEVEL_NAMES[level]}</li>
            </ul>
          )}
        </div>
        <div className="settlement">
          <p>Compensación entre países en dólares digitales (después, por lotes)</p>
          <div className="settlement-lane">
            {settled && crossBorder && payment.status === 'completed' && <span aria-hidden="true" />}
          </div>
        </div>
      </div>
      <div className="bento">
        <ScoreTile score={score} level={judged ? level : null} />
        {/* A new key when the typed answer arrives: only then do Jev's bars fill. */}
        <JevPanel key={payment.pause?.response ? 'judged' : 'open'} state={state} payment={payment} ready={judged} />
      </div>
    </>
  );
}

/** The middle column: the route of the newest payment, its rules and Jev. */
export function PaymentGraph({ state }: { state: DemoState }) {
  const payment = graphPayment(state.payments);
  return (
    <section className={payment ? 'payment' : 'graph-space'} aria-label="Recorrido del pago">
      {payment ? <Route key={payment.id} state={state} payment={payment} />
        : <p>Cuando se envíe un pago, aquí se ve su recorrido.</p>}
    </section>
  );
}
