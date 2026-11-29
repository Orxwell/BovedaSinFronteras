// SIMULATED answers, written by hand: nothing here came from TypeSafe (ADR-002). The shapes
// follow the public System One docs: https://docs.typesafe.ai/api.md
import type { ChoiceAnswer, ScamType, ScoreAnswer, SystemOneResponse } from './types.ts';

export type JudgmentKind = 'pause' | 'report' | 'advisor';
export type Fixture = { id: string; kind: JudgmentKind; keywords: string[][]; response: SystemOneResponse };

export const SCAM_CRITERIA: Record<ScamType, string> = {
  impersonation_official: 'Alguien se hace pasar por un banco, por Belo, por el gobierno o por una autoridad',
  family_emergency: 'Alguien pide plata por una emergencia de un familiar',
  investment_promise: 'Alguien promete ganancias a cambio de invertir',
  fake_purchase: 'Se paga por un producto o servicio que no existe o no llega',
  romance: 'Una relación afectiva a distancia termina en pedidos de plata',
  none: 'No describe una estafa',
};
export const PRESSURE_LEVELS = [
  'Ninguna presión ni urgencia',
  'Presión o urgencia baja',
  'Presión o urgencia media',
  'Presión o urgencia alta',
];
export const LOSS_LEVELS = [
  'Sacaría todo de inmediato',
  'Sacaría una parte',
  'Esperaría sin hacer cambios',
  'Esperaría y pensaría en poner un poco más',
  'Pondría más plata',
];

const round = (value: number, decimals = 2) => Number(value.toFixed(decimals));

/** A choice answer with `p` on the winner and the rest spread over the other scam types. */
function scamAnswer(choice: ScamType, p: number): ChoiceAnswer {
  const options = Object.keys(SCAM_CRITERIA);
  const rest = round((1 - p) / (options.length - 1), 3);
  const uniform = 1 / options.length;
  return {
    type: 'choice',
    choice,
    // Documented formula: https://docs.typesafe.ai/confidence.md
    confidence: round((p - uniform) / (1 - uniform)),
    probabilities: Object.fromEntries(options.map((option) => [option, option === choice ? p : rest])),
  };
}

/** A score answer: `score` and `confidence` follow from the probability of each level. */
export function scoreAnswer(levels: string[], probabilities: number[]): ScoreAnswer {
  const mode = probabilities.indexOf(Math.max(...probabilities));
  const middle = (levels.length - 1) / 2;
  const spread = probabilities.reduce((sum, p, i) => sum + p * Math.abs(i - mode), 0);
  const uniformSpread = levels.reduce((sum, _, i) => sum + Math.abs(i - middle), 0) / levels.length;
  return {
    type: 'score',
    score: round(probabilities.reduce((sum, p, i) => sum + p * i, 0)),
    confidence: round(Math.max(0, 1 - spread / uniformSpread)),
    legend: Object.fromEntries(levels.map((text, i) => [i, text])),
    probabilities: Object.fromEntries(probabilities.map((p, i) => [i, p])),
  };
}

export const answered = (answers: SystemOneResponse['answers']): SystemOneResponse =>
  ({ model: 'jev-1.14.0', answers, usage: { input_tokens: 0, output_tokens: 0 } });

const pauseAnswers = (impersonation: number, scam: ChoiceAnswer, pressure: number[]) => answered({
  impersonation: { type: 'noul', noul: impersonation },
  scam_type: scam,
  pressure: scoreAnswer(PRESSURE_LEVELS, pressure),
});
const riskAnswer = (probabilities: number[]) =>
  answered({ loss_tolerance: scoreAnswer(LOSS_LEVELS, probabilities) });

// Order matters: the first match wins, so scam scenarios come before harmless ones.
// A scenario matches when each keyword group has a word contained in the normalized text.
// ponytail: keywords do not understand language ("nadie me llamó del banco" still matches);
// a live model replaces them (ADR-002).
export const FIXTURES: Fixture[] = [
  {
    id: 'impersonation-call',
    kind: 'pause',
    keywords: [
      ['llam', 'telefono', 'celular'],
      ['belo', 'banco', 'asesor', 'funcionario', 'entidad', 'policia', 'fiscal', 'gobierno', 'autoridad'],
    ],
    response: pauseAnswers(0.94, scamAnswer('impersonation_official', 0.88), [0, 0, 0.4, 0.6]),
  },
  {
    id: 'family-emergency',
    kind: 'pause',
    keywords: [
      ['hijo', 'hija', 'nieto', 'familiar', 'sobrino'],
      ['accidente', 'urgente', 'preso', 'hospital', 'carcel'],
    ],
    response: pauseAnswers(0.15, scamAnswer('family_emergency', 0.82), [0, 0, 0.2, 0.8]),
  },
  {
    id: 'own-decision',
    kind: 'pause',
    keywords: [['regalo', 'cumpleanos', 'arriendo', 'mercado', 'deuda', 'prestamo']],
    response: pauseAnswers(0.03, scamAnswer('none', 0.9), [0.8, 0.2, 0, 0]),
  },
  {
    id: 'fake-purchase',
    kind: 'report',
    keywords: [
      ['compr', 'pedido', 'tienda', 'oferta', 'producto'],
      ['nunca', 'llego', 'pague', 'envio'],
    ],
    response: answered({ scam_type: scamAnswer('fake_purchase', 0.86) }),
  },
  {
    id: 'risk-low',
    kind: 'advisor',
    keywords: [['sacaria', 'retiraria', 'miedo', 'nervios', 'asust']],
    response: riskAnswer([0.4, 0.6, 0, 0, 0]),
  },
  {
    id: 'risk-mid',
    kind: 'advisor',
    keywords: [['esperaria', 'esperar', 'tranquil', 'paciencia']],
    response: riskAnswer([0, 0, 0.9, 0.1, 0]),
  },
  {
    id: 'risk-high',
    kind: 'advisor',
    keywords: [['pondria', 'compraria', 'aprovech', 'invertiria']],
    response: riskAnswer([0, 0, 0, 0.6, 0.4]),
  },
];
