// What the payment column shows, kept free of React so it can be tested.
import { describeDecision } from '../domain/policy.ts';
import type {
  ChoiceAnswer, DemoState, NoulAnswer, Payment, ScoreAnswer, SystemOneRequest, TraceStep,
} from '../domain/types.ts';

/** The newest payment with a route to draw: the seeded history has none. */
export function graphPayment(payments: Payment[]): Payment | null {
  return payments.findLast((p) => p.trace.length > 0) ?? null;
}

/** The steps that have run. A credit waiting to be claimed has not. */
export function ranSteps(trace: TraceStep[]): TraceStep[] {
  return trace.filter(({ step, status }) => !(step === 'credit' && status === 'waiting'));
}

export const elapsedMs = (steps: TraceStep[]): number => steps.reduce((sum, { ms }) => sum + ms, 0);

export function watchdogOpen({ watchdog, pause, heldAt }: Payment): boolean {
  return watchdog.level === 'pause' || watchdog.level === 'hold' || pause !== null || heldAt !== null;
}

// A hold by rules, or after an earlier hold, has no fixed line: nothing is shown for it.
export function decisionLine(state: DemoState, payment: Payment): string | null {
  const { pause, watchdog, heldAt, status } = payment;
  if (pause && pause.decision !== 'buttons') return describeDecision(pause.judgments, pause.decision);
  if (watchdog.level !== 'pause') return null;
  const earlier = state.payments.slice(0, state.payments.findIndex((p) => p.id === payment.id));
  const bornHeld = heldAt !== null && earlier.some(
    (p) => p.heldAt !== null && p.fromUserId === payment.fromUserId && p.toKey === payment.toKey,
  );
  if (bornHeld || payment.abandonedPauseAt !== null) return null;
  if (heldAt !== null) return describeDecision(null, 'hold');
  if (status !== 'paused') return describeDecision(null, 'confirm');
  if (pause) return describeDecision(null, 'buttons');
  return `Esperando la respuesta de ${state.users[payment.fromUserId].name}`;
}

export const percent = (share: number) => `${Math.round(share * 100)} %`;
export const decimal = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 });

export function formatAnswer(
  question: SystemOneRequest['questions'][string], answer: NoulAnswer | ChoiceAnswer | ScoreAnswer,
): string {
  if (answer.type === 'noul') return `${percent(answer.noul)} sí`;
  if (answer.type === 'score') return `${decimal.format(answer.score)} de ${Object.keys(answer.legend).length - 1}`;
  const described = question.type === 'choice' ? question.criteria[answer.choice] : null;
  return `${described ?? answer.choice} · ${percent(answer.probabilities[answer.choice] ?? answer.confidence)}`;
}
