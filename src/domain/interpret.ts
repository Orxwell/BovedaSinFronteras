// SIMULATED Jev, part two: when no hand-written fixture matches a pause answer, this reads plain
// Spanish with a fixed lexicon and weights, and answers the same System One questions. It is not a
// language model: no network, no generated text (ADR-002). Every label below is fixed copy.
// ponytail: word stems and a four-word negation window inside a clause; idioms and sarcasm need a live model.
import { answered, PRESSURE_LEVELS, SCAM_CRITERIA, scoreAnswer } from './jev-fixtures.ts';
import type { ChoiceAnswer, DetectedSignal, ScamType, SystemOneResponse } from './types.ts';

type Dimension = 'impersonation' | 'family' | 'investment' | 'purchase' | 'romance' | 'own' | 'pressure';
type Signal = {
  id: string;
  /** One or two words for the panel; `label` is the full phrase for screen readers. */
  short: string;
  label: string;
  /** Exact words, or prefixes ending in `*`. Several words are matched as a phrase. */
  words: string[];
  weights: Partial<Record<Dimension, number>>;
  /** False when the words already carry a negation ("no le diga a nadie"). */
  negatable?: boolean;
};

export const SIGNALS: Signal[] = [
  { id: 'contact', short: 'contacto', label: 'Contacto por llamada o mensaje',
    words: ['llam*', 'telefon*', 'celular', 'whatsapp', 'mensaje*', 'escribi*', 'contact*', 'videollamada'],
    weights: { impersonation: 0.35 } },
  { id: 'entity', short: 'entidad', label: 'Dice ser de una entidad',
    words: ['belo', 'banco*', 'asesor*', 'funcionari*', 'entidad*', 'policia*', 'fiscal*', 'gobierno', 'autoridad*',
      'soporte', 'gerente', 'superintendencia', 'dian', 'ejecutiv*'],
    weights: { impersonation: 0.45 } },
  { id: 'danger', short: 'peligro', label: 'Cuenta en peligro',
    words: ['peligro', 'riesgo', 'bloque*', 'hacke*', 'jaque*', 'rob*', 'fraude', 'vulnera*', 'suspend*',
      'comprometid*'],
    weights: { impersonation: 0.25, pressure: 1 } },
  { id: 'safe-account', short: 'mover la plata', label: 'Mover la plata a otra cuenta',
    words: ['cuenta segura', 'proteger*', 'resguard*', 'mover*', 'pasar toda', 'pasar todo', 'transferir todo',
      'toda mi plata', 'todo mi dinero', 'todos mis ahorros', 'muev*', 'transfier*'],
    // "si no muevo la plata" is a threat, not a denial.
    weights: { impersonation: 0.2, pressure: 0.5 }, negatable: false },
  { id: 'code', short: 'código', label: 'Piden un código o clave',
    words: ['codigo*', 'clave*', 'contrasena*', 'pin'],
    weights: { impersonation: 0.3 } },
  { id: 'urgency', short: 'prisa', label: 'Prisa o presión',
    words: ['urgente*', 'urgencia', 'rapido', 'ya', 'ahora', 'inmediat*', 'apur*', 'presion*', 'insisti*', 'amenaz*'],
    weights: { pressure: 1, family: 0.15, investment: 0.1, romance: 0.2 } },
  { id: 'secrecy', short: 'secreto', label: 'Piden guardar secreto',
    words: ['secreto', 'a nadie', 'no le cuente*', 'no le dig*', 'no contar', 'no decir'],
    weights: { pressure: 1, impersonation: 0.15 }, negatable: false },
  { id: 'family', short: 'familiar', label: 'Un familiar',
    words: ['hijo*', 'hija*', 'niet*', 'sobrin*', 'familiar*', 'herman*', 'primo*', 'prima*'],
    weights: { family: 0.4 } },
  { id: 'emergency', short: 'emergencia', label: 'Una emergencia',
    words: ['accidente*', 'hospital*', 'clinica*', 'preso', 'presa', 'detenid*', 'carcel', 'secuestr*', 'enferm*',
      'operacion'],
    weights: { family: 0.45 } },
  { id: 'investment', short: 'ganancias', label: 'Promesa de ganancias',
    words: ['invert*', 'inversion*', 'ganancia*', 'rendimiento*', 'duplic*', 'multiplic*', 'cripto*', 'negocio*'],
    weights: { investment: 0.75 } },
  { id: 'purchase', short: 'compra', label: 'Compra por internet',
    words: ['compr*', 'tienda*', 'pedido*', 'producto*', 'oferta*', 'envio*', 'vendedor*'],
    // Buying something is not a scam by itself; a fake shop is found out later, with a report.
    weights: { purchase: 0.4, own: 0.3 } },
  { id: 'romance', short: 'pareja', label: 'Pareja a distancia',
    words: ['novio*', 'novia*', 'amor', 'pareja', 'enamor*'],
    weights: { romance: 0.45, own: 0.2 } },
  { id: 'own', short: 'pago propio', label: 'Pago propio y conocido',
    words: ['regalo*', 'cumpleanos', 'arriendo', 'mercado', 'deuda*', 'prestamo*', 'factura*', 'cuota*', 'ahorr*',
      'mi decision', 'yo quiero', 'quiero pagar', 'quiero mand*', 'quiero envi*', 'quiero ayudar*', 'para ayudar*'],
    weights: { own: 0.6 } },
];

const NEGATORS = new Set(['no', 'nadie', 'nunca', 'ningun', 'ninguna', 'ninguno', 'tampoco', 'sin', 'jamas']);
const NEGATION_WINDOW = 4;
const CLAUSE_BREAK = '|';
/** Below this, no single reading is strong enough: the person answers with buttons instead. */
const MIN_EVIDENCE = 0.5;
const SOFTMAX = 6;
const CAP = 0.97;

const EFFECT_NAMES: Record<Dimension, string> = {
  impersonation: 'suplantación', family: 'familia', investment: 'inversión', purchase: 'compra',
  romance: 'pareja', own: 'propio', pressure: 'presión',
};
const decimal = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 });
const round = (value: number, decimals = 2) => Number(value.toFixed(decimals));

// Punctuation and "pero" end a clause: a negation never reaches past them.
const tokenize = (normalized: string) => normalized.replace(/[.,;:!?¿¡]|\bpero\b/g, ` ${CLAUSE_BREAK} `)
  .split(/[^a-zñ0-9|]+/).filter(Boolean);
const wordMatches = (token: string, word: string) =>
  word.endsWith('*') ? token.startsWith(word.slice(0, -1)) : token === word;

/** Where the entry starts in the tokens, or -1. */
function findEntry(tokens: string[], entry: string): number {
  const parts = entry.split(' ');
  for (let i = 0; i + parts.length <= tokens.length; i++) {
    if (parts.every((part, j) => wordMatches(tokens[i + j], part))) return i;
  }
  return -1;
}

function negatedAt(tokens: string[], at: number): boolean {
  for (let i = at - 1; i >= Math.max(0, at - NEGATION_WINDOW); i--) {
    if (tokens[i] === CLAUSE_BREAK) return false;
    if (NEGATORS.has(tokens[i])) return true;
  }
  return false;
}

/** Which signals the text carries, and whether a nearby "no" or "nadie" cancels them. */
export function detectSignals(normalized: string): DetectedSignal[] {
  const tokens = tokenize(normalized);
  const found: DetectedSignal[] = [];
  for (const signal of SIGNALS) {
    const positions = signal.words.map((word) => findEntry(tokens, word)).filter((at) => at >= 0);
    if (positions.length === 0) continue;
    // One affirmative mention is enough to count it.
    const negated = signal.negatable !== false && positions.every((at) => negatedAt(tokens, at));
    const [dimension, weight] = Object.entries(signal.weights)[0] as [Dimension, number];
    const effect = `+${decimal.format(weight)} ${EFFECT_NAMES[dimension]}`;
    found.push({ id: signal.id, short: signal.short, label: signal.label, effect, negated });
  }
  return found;
}

function choiceAnswer(raw: Record<ScamType, number>): ChoiceAnswer {
  const options = Object.keys(SCAM_CRITERIA) as ScamType[];
  const exp = options.map((option) => Math.exp(SOFTMAX * raw[option]));
  const total = exp.reduce((sum, value) => sum + value, 0);
  const softmax = exp.map((value) => value / total);
  const winner = softmax.indexOf(Math.max(...softmax));
  // The winner is capped; the others share what is left, and the winner absorbs the rounding.
  const scale = (1 - Math.min(CAP, softmax[winner])) / (1 - softmax[winner]);
  const probabilities = softmax.map((p, i) => (i === winner ? 0 : round(p * scale, 3)));
  probabilities[winner] = round(1 - probabilities.reduce((sum, p) => sum + p, 0), 3);
  const uniform = 1 / options.length;
  return {
    type: 'choice',
    choice: options[winner],
    confidence: round((probabilities[winner] - uniform) / (1 - uniform)),
    probabilities: Object.fromEntries(options.map((option, i) => [option, probabilities[i]])),
  };
}

function pressureProbabilities(points: number): number[] {
  const level = Math.min(PRESSURE_LEVELS.length - 1, Math.round(points));
  return PRESSURE_LEVELS.map((_, i): number => (i === level ? 0.7 : Math.abs(i - level) === 1 ? 0.15 : 0))
    .map((p, _, all) => round(p / all.reduce((sum, value) => sum + value, 0)));
}

/** Reads a pause answer. `response` is null when nothing in it is strong enough to judge. */
export function interpretPause(normalized: string): { signals: DetectedSignal[]; response: SystemOneResponse | null } {
  const signals = detectSignals(normalized);
  const totals: Record<Dimension, number> = {
    impersonation: 0, family: 0, investment: 0, purchase: 0, romance: 0, own: 0, pressure: 0,
  };
  for (const { id, negated } of signals) {
    if (negated) continue;
    const signal = SIGNALS.find((s) => s.id === id);
    for (const [dimension, weight] of Object.entries(signal?.weights ?? {}) as [Dimension, number][]) {
      totals[dimension] += weight;
    }
  }
  const capped = (value: number) => Math.min(1, value);
  const raw: Record<ScamType, number> = {
    impersonation_official: capped(totals.impersonation),
    family_emergency: capped(totals.family),
    investment_promise: capped(totals.investment),
    fake_purchase: capped(totals.purchase),
    romance: capped(totals.romance),
    none: 0.3 + capped(totals.own),
  };
  const { none: _baseline, ...scams } = raw;
  const evidence = Math.max(...Object.values(scams), capped(totals.own));
  if (evidence < MIN_EVIDENCE) return { signals, response: null };
  return {
    signals,
    response: answered({
      impersonation: { type: 'noul', noul: round(Math.min(CAP, Math.max(0.02, totals.impersonation))) },
      scam_type: choiceAnswer(raw),
      pressure: scoreAnswer(PRESSURE_LEVELS, pressureProbabilities(totals.pressure)),
    }),
  };
}
