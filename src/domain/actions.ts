import { keepIn, openClaim, resumeClaim, showJars, verifyClaim } from './claims.ts';
import {
  answerPause, answerPauseText, callBelo, callContact, cancelPayment, confirmPayment, sendPayment,
} from './payments.ts';
import type { Currency, Money } from './money.ts';
import { seedState } from './seed.ts';
import { ACTION_TYPES } from './types.ts';
import type { Action, BeatId, DemoState, UserId } from './types.ts';

// ponytail: only the latest ids are remembered, so a public URL cannot grow the state
// without limit; a replay older than this would apply again.
const APPLIED_IDS_LIMIT = 500;

type Beat = {
  at: string; fromUserId: UserId; toKey: string;
  /** Which payment from this sender to this key the beat stands for. */
  nth: number;
  amount: (state: DemoState) => Money;
};
const fixed = (currency: Currency, minor: number) => (): Money => ({ currency, minor });
const BEATS: Record<BeatId, Beat> = {
  'b1-first-send': {
    at: '2026-11-28T15:00:00Z', fromUserId: 'andres', toKey: 'tel:rosa.demo', nth: 1, amount: fixed('USD', 20_000),
  },
  'b3-second-send': {
    at: '2026-11-28T15:05:00Z', fromUserId: 'andres', toKey: 'tel:rosa.demo', nth: 2, amount: fixed('USD', 2_000),
  },
  // 22:40 in Bogotá, for everything Rosa has in pesos.
  'b4-scam-attempt': {
    at: '2026-11-29T03:40:00Z', fromUserId: 'rosa', toKey: '@seguridad.belo', nth: 1,
    amount: (state) => ({ currency: 'COP', minor: state.users.rosa.balances.COP }),
  },
  'b5-fake-purchase': {
    at: '2026-11-29T16:00:00Z', fromUserId: 'rosa', toKey: '@ofertas.tienda', nth: 1, amount: fixed('COP', 150_000),
  },
};

/** A presenter shortcut. It does nothing once its payment exists, however it was sent. */
export function runBeat(state: DemoState, beat: BeatId): void {
  const { at, fromUserId, toKey, nth, amount } = BEATS[beat];
  const sent = state.payments.filter((p) => p.fromUserId === fromUserId && p.toKey === toKey);
  if (sent.length >= nth) return;
  state.now = Date.parse(at);
  const money = amount(state);
  // The chat button for the same payment must not send it again.
  for (const message of state.chats[fromUserId]) {
    const same = message.buttons.some(({ action }) =>
      action.type === 'send' && action.toKey === toKey && action.amount.minor === money.minor);
    if (same) message.answered = true;
  }
  sendPayment(state, { fromUserId, toKey, amount: money });
}

/** Single entry point for every change. Mutates `state` and returns the state to keep. */
export function dispatch(state: DemoState, action: Action): DemoState {
  if (state.appliedActionIds.includes(action.id)) return state;
  // Calling for help answers nothing: the question on that message stays open.
  const isCall = action.type === 'call-contact' || action.type === 'call-belo';
  if (action.messageId !== undefined && !isCall) {
    const message = Object.values(state.chats).flat().find((m) => m.id === action.messageId);
    // A second click on the same button arrives with a new action id but the same message.
    if (message?.answered) return state;
    if (message) message.answered = true;
  }
  state.appliedActionIds.push(action.id);
  if (state.appliedActionIds.length > APPLIED_IDS_LIMIT) state.appliedActionIds.shift();

  switch (action.type) {
    case 'reset':
      return seedState();
    case 'set-level':
      if (!Object.hasOwn(state.users, action.userId)) throw new Error(`unknown user: ${action.userId}`);
      state.users[action.userId].level = action.level;
      resumeClaim(state, action.userId);
      return state;
    case 'beat':
      runBeat(state, action.beat);
      return state;
    case 'open-claim':
      openClaim(state, action.claimId);
      return state;
    case 'verify-claim':
      verifyClaim(state, action.claimId, action.otp);
      return state;
    case 'keep-in':
      keepIn(state, action.userId, action.currency);
      return state;
    case 'show-jars':
      showJars(state, action.userId);
      return state;
    case 'send': {
      const { fromUserId, toKey, amount } = action;
      sendPayment(state, { fromUserId, toKey, amount });
      return state;
    }
    case 'confirm-payment':
      confirmPayment(state, action.paymentId);
      return state;
    case 'cancel-payment':
      cancelPayment(state, action.paymentId);
      return state;
    case 'pause-answer':
      answerPause(state, action.paymentId, action.answer);
      return state;
    case 'pause-text':
      answerPauseText(state, action.paymentId, action.text);
      return state;
    case 'call-contact':
      callContact(state, action.userId);
      return state;
    case 'call-belo':
      callBelo(state, action.userId);
      return state;
    default: {
      const type: string = action.type;
      const known = ACTION_TYPES.some((t) => t === type);
      throw new Error(`${known ? 'not implemented' : 'unknown action'}: ${type}`);
    }
  }
}
