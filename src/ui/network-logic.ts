// The rule network and the Jev panel: timings and states, kept free of React so they can be tested.
import { PAUSE_POLICY } from '../domain/policy.ts';
import type {
  ChatMessage, Payment, ReasonId, SystemOneRequest, SystemOneResponse, TraceStep, WatchdogLevel, WatchdogReason,
} from '../domain/types.ts';
import { WATCHDOG_CONFIG } from '../domain/watchdog.ts';
import { decimal, formatAnswer, percent } from './graph-logic.ts';

/** Every rule the watchdog evaluates, in the order of REASON_COPY. */
export const RULE_IDS: ReasonId[] = ['R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'T1', 'T2'];

/** Each step but the watchdog takes this many times its simulated duration on screen. */
export const SLOW_MOTION = 4;

/**
 * Illustrative slow motion for the rules, in milliseconds. Nothing here is measured: the counter
 * keeps showing only the simulated time of the step.
 */
export const RULE_TIMING = {
  stagger: 70, travel: 380, flash: 160, chargeBase: 450, chargePerPoint: 28, out: 320, tail: 80,
} as const;

export type RuleTiming = {
  id: ReasonId; weight: number | null; start: number; arrive: number; settle: number; end: number;
};

/** When each rule gets the signal, holds it and passes it on. A rule that applies holds it longer. */
export function ruleTimeline(reasons: WatchdogReason[]): RuleTiming[] {
  const { stagger, travel, flash, chargeBase, chargePerPoint, out } = RULE_TIMING;
  return RULE_IDS.map((id, index) => {
    const weight = reasons.find((reason) => reason.id === id)?.weight ?? null;
    const start = stagger * index;
    const arrive = start + travel;
    const settle = arrive + (weight === null ? flash : chargeBase + chargePerPoint * weight);
    return { id, weight, start, arrive, settle, end: settle + out };
  });
}

export const rulesPhaseMs = (timeline: RuleTiming[]): number =>
  Math.max(...timeline.map(({ end }) => end)) + RULE_TIMING.tail;

export type RuleState = 'idle' | 'checking' | 'charging' | 'on' | 'off';

export function ruleStateAt({ weight, arrive, settle }: RuleTiming, t: number): RuleState {
  if (t < arrive) return 'idle';
  if (t < settle) return weight === null ? 'checking' : 'charging';
  return weight === null ? 'off' : 'on';
}

/** The score as the network shows it: a weight counts once its signal reaches the score. */
export const scoreAt = (timeline: RuleTiming[], t: number): number =>
  timeline.reduce((sum, { weight, end }) => sum + (weight !== null && t >= end ? weight : 0), 0);

/** How far `t` is between `from` and `to`, from 0 to 1. */
export const progress = (t: number, from: number, to: number): number =>
  Math.min(1, Math.max(0, (t - from) / (to - from)));

export function stepPhaseMs(step: TraceStep, reasons: WatchdogReason[]): number {
  return step.step === 'watchdog' ? rulesPhaseMs(ruleTimeline(reasons)) : step.ms * SLOW_MOTION;
}

export const LEVEL_NAMES: Record<WatchdogLevel, string> = {
  allow: 'permitir', notice: 'aviso', pause: 'pausa', hold: 'retención',
};

/** The threshold the score reached, with the numbers of WATCHDOG_CONFIG. */
export function levelText(level: WatchdogLevel): string {
  const { notice, pause, hold } = WATCHDOG_CONFIG.thresholds;
  if (level === 'allow') return `< ${notice} · ${LEVEL_NAMES.allow}`;
  return `≥ ${{ notice, pause, hold }[level]} · ${LEVEL_NAMES[level]}`;
}

export type GateView = { symbol: string; name: string; tone: 'pass' | 'wait' | 'stop' };

/** What the threshold node shows for the payment as it stands now. */
export function gateView({ status, trace }: Payment): GateView {
  const step = trace.find((s) => s.step === 'watchdog');
  if (status === 'cancelled') return { symbol: '✕', name: 'cancelado', tone: 'stop' };
  if (status === 'held') return { symbol: '■', name: 'retenido', tone: 'stop' };
  if (step?.status === 'done') return { symbol: '✓', name: 'pasó', tone: 'pass' };
  if (step?.status === 'waiting') return { symbol: '!', name: 'por confirmar', tone: 'wait' };
  return { symbol: '‖', name: 'detenido', tone: 'stop' };
}

export type JevRow = {
  id: string; question: string;
  /** How full the bar is, from 0 to 1; null without an answer. */
  share: number | null;
  value: string; criteria: string | null; threshold: number | null; crosses: boolean;
  /** The whole answer in one line, for screen readers. */
  full: string | null;
};

// Only these answers decide (policy.ts); pressure is shown but decides nothing.
const THRESHOLDS: Record<string, number> = {
  impersonation: PAUSE_POLICY.impersonation, scam_type: PAUSE_POLICY.scamType,
};

export function jevRows(request: SystemOneRequest, response: SystemOneResponse | null): JevRow[] {
  return Object.entries(request.questions).map(([id, question]) => {
    const answer = response?.answers[id];
    const row = { id, question: question.instructions, threshold: THRESHOLDS[id] ?? null };
    if (!answer) return { ...row, share: null, value: '', criteria: null, crosses: false, full: null };
    const full = formatAnswer(question, answer);
    if (answer.type === 'noul') {
      return { ...row, share: answer.noul, value: `${percent(answer.noul)} sí`, criteria: null,
        crosses: row.threshold !== null && answer.noul >= row.threshold, full };
    }
    if (answer.type === 'score') {
      const top = Object.keys(answer.legend).length - 1;
      return { ...row, threshold: null, share: answer.score / top, value: `${decimal.format(answer.score)} de ${top}`,
        criteria: null, crosses: false, full };
    }
    const share = answer.probabilities[answer.choice] ?? answer.confidence;
    // "No scam" has no threshold to cross.
    const threshold = answer.choice === 'none' ? null : row.threshold;
    const criteria = question.type === 'choice' ? question.criteria[answer.choice] ?? answer.choice : answer.choice;
    return { ...row, threshold, share, value: percent(share), criteria,
      crosses: threshold !== null && share >= threshold, full };
  });
}

/** A payment decision waits in this chat: a pause to answer or a payment to confirm. */
export function hasOpenDecision(messages: ChatMessage[]): boolean {
  return messages.some(({ answered, buttons, expectsText }) => !answered && (
    expectsText?.type === 'pause-text'
    || buttons.some(({ action }) => action.type === 'pause-answer' || action.type === 'confirm-payment')));
}
