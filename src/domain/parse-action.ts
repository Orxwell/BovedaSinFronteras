// Validates untrusted input before it reaches dispatch. It checks shape only:
// business rules (existing user, valid amount, enough balance) belong to the domain.
import type { Currency, Money } from './money.ts';
import type { Action, ActionBody, BeatId, ScamType, UiLevel } from './types.ts';

const MAX_ID_CHARS = 100;
const MAX_TEXT_CHARS = 2000;

type Raw = Record<string, unknown>;
type ActionType = ActionBody['type'];

// Written as records so the compiler fails if a union member is missing.
const CURRENCIES: Record<Currency, true> = { USDC: true, COP: true };
const LEVELS: Record<UiLevel, true> = { simple: true, compact: true };
const ANSWERS: Record<'yes' | 'no', true> = { yes: true, no: true };
const BEATS: Record<BeatId, true> = {
  'b1-first-send': true, 'b3-second-send': true, 'b4-scam-attempt': true, 'b5-fake-purchase': true,
};
const SCAM_TYPES: Record<ScamType, true> = {
  impersonation_official: true, family_emergency: true, investment_promise: true,
  fake_purchase: true, romance: true, none: true,
};

const isRecord = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);

function isMember<T extends string>(table: Record<T, true>, v: unknown): v is T {
  return typeof v === 'string' && Object.hasOwn(table, v);
}

const oneOf = <T extends string>(table: Record<T, true>, v: unknown): T | null =>
  isMember(table, v) ? v : null;

const bounded = (v: unknown, max: number): string | null =>
  typeof v === 'string' && v.trim() !== '' && v.length <= max ? v : null;
const id = (v: unknown) => bounded(v, MAX_ID_CHARS);
const text = (v: unknown) => bounded(v, MAX_TEXT_CHARS);
const number = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

function money(v: unknown): Money | null {
  if (!isRecord(v)) return null;
  const currency = oneOf(CURRENCIES, v.currency);
  const minor = number(v.minor);
  return currency !== null && minor !== null ? { currency, minor } : null;
}

type Complete<T> = { [K in keyof T]: T[K] | null };

/** Returns the object only when none of its fields failed validation. */
function all<T extends object>(fields: Complete<T>): T | null;
function all(fields: object): object | null {
  return Object.values(fields).includes(null) ? null : fields;
}

const parsers: { [T in ActionType]: (raw: Raw) => Extract<ActionBody, { type: T }> | null } = {
  reset: () => ({ type: 'reset' }),
  beat: (r) => all({ type: 'beat', beat: oneOf(BEATS, r.beat) }),
  'set-level': (r) => all({ type: 'set-level', userId: id(r.userId), level: oneOf(LEVELS, r.level) }),
  send: (r) => all({ type: 'send', fromUserId: id(r.fromUserId), toKey: id(r.toKey), amount: money(r.amount) }),
  'confirm-payment': (r) => all({ type: 'confirm-payment', paymentId: id(r.paymentId) }),
  'cancel-payment': (r) => all({ type: 'cancel-payment', paymentId: id(r.paymentId) }),
  'pause-answer': (r) => all({ type: 'pause-answer', paymentId: id(r.paymentId), answer: oneOf(ANSWERS, r.answer) }),
  'pause-text': (r) => all({ type: 'pause-text', paymentId: id(r.paymentId), text: text(r.text) }),
  'call-contact': (r) => all({ type: 'call-contact', userId: id(r.userId) }),
  'call-belo': (r) => all({ type: 'call-belo', userId: id(r.userId) }),
  'open-claim': (r) => all({ type: 'open-claim', claimId: id(r.claimId) }),
  'verify-claim': (r) => all({ type: 'verify-claim', claimId: id(r.claimId), otp: id(r.otp) }),
  'keep-in': (r) => all({ type: 'keep-in', userId: id(r.userId), currency: oneOf(CURRENCIES, r.currency) }),
  'show-jars': (r) => all({ type: 'show-jars', userId: id(r.userId) }),
  'report-start': (r) => all({ type: 'report-start', userId: id(r.userId) }),
  'report-text': (r) => all({ type: 'report-text', userId: id(r.userId), text: text(r.text) }),
  'report-set-type': (r) =>
    all({ type: 'report-set-type', caseId: id(r.caseId), scamType: oneOf(SCAM_TYPES, r.scamType) }),
  'report-submit': (r) => all({ type: 'report-submit', caseId: id(r.caseId) }),
  'advisor-start': (r) => all({ type: 'advisor-start', userId: id(r.userId) }),
  'advisor-goal': (r) =>
    all({ type: 'advisor-goal', userId: id(r.userId), goalCop: number(r.goalCop), months: number(r.months) }),
  'advisor-answer': (r) => all({ type: 'advisor-answer', userId: id(r.userId), text: text(r.text) }),
  'advisor-confirm': (r) => all({ type: 'advisor-confirm', userId: id(r.userId) }),
};

const isActionType = (v: unknown): v is ActionType => typeof v === 'string' && Object.hasOwn(parsers, v);

/** Returns a clean copy of the action, or null when the input is not a valid one. */
export function parseAction(input: unknown): Action | null {
  if (!isRecord(input) || !isActionType(input.type)) return null;
  const body = parsers[input.type](input);
  const actionId = id(input.id);
  if (body === null || actionId === null) return null;
  if (input.messageId === undefined) return { ...body, id: actionId };
  const messageId = id(input.messageId);
  return messageId === null ? null : { ...body, id: actionId, messageId };
}
