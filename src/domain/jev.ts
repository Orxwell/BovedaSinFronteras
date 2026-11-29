// Jev is SIMULATED: no SDK and no network (ADR-002). Every judgment shown to the user must
// carry the simulated label.
import { FIXTURES, LOSS_LEVELS, PRESSURE_LEVELS, SCAM_CRITERIA } from './jev-fixtures.ts';
import { interpretPause } from './interpret.ts';
import type { JudgmentKind } from './jev-fixtures.ts';
import type { Money } from './money.ts';
import type {
  ChoiceQuestion, DetectedSignal, PauseJudgments, ScamType, SystemOneRequest, SystemOneResponse,
} from './types.ts';

export type { JudgmentKind };
type PauseContext = { amount: Money; toKeyMasked: string };

const MODEL = 'jev-latest';
const SCAM_QUESTION: ChoiceQuestion = {
  type: 'choice',
  instructions: '¿Qué tipo de estafa describe `text`?',
  criteria: SCAM_CRITERIA,
};

/** Lowercase, without accents, with single spaces. */
export function normalize(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/** The only function that obtains judgments, and so the only one that reads the fixtures. */
export function getJudgments(kind: JudgmentKind, request: SystemOneRequest): SystemOneResponse | null {
  // live mode: replace this body with a server-side POST to https://api.typesafe.ai/v1/systemone
  const { state } = request;
  if (typeof state !== 'object' || state === null || !('text' in state) || typeof state.text !== 'string') {
    return null;
  }
  const text = normalize(state.text);
  const match = FIXTURES.find(
    (f) => f.kind === kind && f.keywords.every((group) => group.some((word) => text.includes(word))),
  );
  if (match) return structuredClone(match.response);
  // Pause answers outside the script are read word by word (still simulated).
  return kind === 'pause' ? interpretPause(text).response : null;
}

export function buildPauseRequest(text: string, ctx: PauseContext): SystemOneRequest {
  return {
    model: MODEL,
    state: { text, ...ctx },
    questions: {
      impersonation: {
        type: 'noul',
        instructions:
          '¿`text` indica que alguien se hace pasar por un banco, por Belo, por una entidad del gobierno o por una autoridad?',
      },
      scam_type: SCAM_QUESTION,
      pressure: {
        type: 'score',
        instructions: '¿Cuánta presión o urgencia describe `text`?',
        criteria: PRESSURE_LEVELS,
      },
    },
  };
}

export function buildReportRequest(transcript: string): SystemOneRequest {
  return { model: MODEL, state: { text: transcript }, questions: { scam_type: SCAM_QUESTION } };
}

export function buildAdvisorRequest(text: string): SystemOneRequest {
  return {
    model: MODEL,
    state: { text },
    questions: {
      loss_tolerance: {
        type: 'score',
        instructions: 'Si sus ahorros bajan de valor, ¿qué haría la persona según `text`?',
        criteria: LOSS_LEVELS,
      },
    },
  };
}

const isScamType = (value: string): value is ScamType => Object.hasOwn(SCAM_CRITERIA, value);

export function toPauseJudgments(response: SystemOneResponse): PauseJudgments {
  const { impersonation, scam_type: scam, pressure } = response.answers;
  if (
    impersonation?.type !== 'noul' || scam?.type !== 'choice' || pressure?.type !== 'score'
    || !isScamType(scam.choice)
  ) {
    throw new Error('unexpected answers to the pause questions');
  }
  return {
    impersonation: impersonation.noul,
    scamType: scam.choice,
    scamTypeP: scam.probabilities[scam.choice],
    pressure: pressure.score,
  };
}

/** Interprets what the person answered during a pause. It never acts on the payment. */
export function judgePauseAnswer(text: string, ctx: PauseContext): {
  request: SystemOneRequest; response: SystemOneResponse | null; judgments: PauseJudgments | null;
  signals: DetectedSignal[];
} {
  const request = buildPauseRequest(text, ctx);
  const response = getJudgments('pause', request);
  // What was understood is shown even when a fixture supplied the numbers.
  const { signals } = interpretPause(normalize(text));
  return { request, response, judgments: response && toPauseJudgments(response), signals };
}
