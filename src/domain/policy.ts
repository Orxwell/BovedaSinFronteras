// The policy in code that reads the judgments. It can only make a payment stricter or leave
// it to the person: it never moves or releases money (ADR-001).
import type { PauseDecision, PauseJudgments, ScamType } from './types.ts';

export const PAUSE_POLICY = { impersonation: 0.8, scamType: 0.7 } as const;

export type PauseInput =
  | { kind: 'button'; answer: 'yes' | 'no' }
  | { kind: 'text'; judgments: PauseJudgments | null };

export function decideAfterPause(input: PauseInput): PauseDecision {
  if (input.kind === 'button') return input.answer === 'yes' ? 'hold' : 'confirm';
  const { judgments } = input;
  if (judgments === null) return 'buttons';
  if (judgments.impersonation >= PAUSE_POLICY.impersonation) return 'hold';
  if (judgments.scamType !== 'none' && judgments.scamTypeP >= PAUSE_POLICY.scamType) return 'hold';
  return 'confirm';
}

const SCAM_NAMES: Record<Exclude<ScamType, 'none'>, string> = {
  impersonation_official: 'suplantación de una entidad',
  family_emergency: 'emergencia familiar',
  investment_promise: 'promesa de inversión',
  fake_purchase: 'compra falsa',
  romance: 'estafa romántica',
};

const decimal = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 });
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The fixed line the watchdog view shows for a decision. `judgments` is null for buttons. */
export function describeDecision(judgments: PauseJudgments | null, decision: PauseDecision): string {
  if (decision === 'buttons') return 'Sin coincidencia en el guion → solo reglas, botones';
  if (judgments === null) {
    return decision === 'hold' ? 'Respuesta "Sí" → retención' : 'Respuesta "No" → pide confirmación';
  }
  const { impersonation, scamType, scamTypeP } = judgments;
  const compare = (name: string, value: number, threshold: number) =>
    `${name} ${decimal.format(value)} ${value >= threshold ? '≥' : '<'} ${decimal.format(threshold)}`;
  const impersonationPart = compare('suplantación', impersonation, PAUSE_POLICY.impersonation);
  const scamPart = scamType === 'none'
    ? 'sin tipo de estafa'
    : compare(SCAM_NAMES[scamType], scamTypeP, PAUSE_POLICY.scamType);
  if (decision === 'confirm') return capitalize(`${impersonationPart}; ${scamPart} → pide confirmación`);
  // A hold is explained by the threshold that caused it.
  const cause = impersonation >= PAUSE_POLICY.impersonation ? impersonationPart : scamPart;
  return capitalize(`${cause} → retención`);
}
