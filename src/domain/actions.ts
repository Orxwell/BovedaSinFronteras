import { keepIn, openClaim, resumeClaim, showJars, verifyClaim } from './claims.ts';
import {
  answerPause, answerPauseText, callBelo, callContact, cancelPayment, confirmPayment, sendPayment,
} from './payments.ts';
import { copToUsdc, usdcToCop } from './money.ts';
import type { Money } from './money.ts';
import { seedState } from './seed.ts';
import { ACTION_TYPES } from './types.ts';
import type { Action, BeatId, DemoState, User, UserId } from './types.ts';

// ponytail: only the latest ids are remembered, so a public URL cannot grow the state
// without limit; a replay older than this would apply again.
const APPLIED_IDS_LIMIT = 500;

type Beat = {
  at: string; fromUserId: UserId; toKey: string;
  /** Null stands for everything the sender has in pesos. */
  amount: Money | null;
};
const BEATS: Record<BeatId, Beat> = {
  'b1-first-send': {
    at: '2026-11-28T15:00:00Z', fromUserId: 'andres', toKey: 'tel:rosa.demo',
    amount: { currency: 'USDC', minor: 20_000 },
  },
  'b3-second-send': {
    at: '2026-11-28T15:05:00Z', fromUserId: 'andres', toKey: 'tel:rosa.demo',
    amount: { currency: 'USDC', minor: 2_000 },
  },
  // 22:40 in Bogotá.
  'b4-scam-attempt': { at: '2026-11-29T03:40:00Z', fromUserId: 'rosa', toKey: '@seguridad.belo', amount: null },
  'b5-fake-purchase': {
    at: '2026-11-29T16:00:00Z', fromUserId: 'rosa', toKey: '@ofertas.tienda',
    amount: { currency: 'COP', minor: 150_000 },
  },
};

/**
 * What a beat sends, from what the sender actually holds. The script speaks in pesos; when Rosa kept her
 * money in USDC, the same value goes in USDC, so the moment still happens.
 */
export function beatMoney({ balances }: User, amount: Money | null): Money {
  const usdc: Money = { currency: 'USDC', minor: balances.USDC };
  // Everything she has, in the currency that holds most of it.
  if (amount === null) return usdcToCop(usdc).minor > balances.COP ? usdc : { currency: 'COP', minor: balances.COP };
  if (amount.currency !== 'COP' || balances.COP >= amount.minor) return amount;
  const inUsdc = copToUsdc(amount);
  // Not enough in either: the payment goes as written and the chat says why it was not sent.
  return balances.USDC >= inUsdc.minor ? inUsdc : amount;
}

/** A presenter shortcut. It does nothing once its payment exists, however it was sent. */
export function runBeat(state: DemoState, beat: BeatId): void {
  const { at, fromUserId, toKey, amount } = BEATS[beat];
  // A key used by one beat only identifies its payment; the two sends to Rosa differ by amount.
  const sharedKey = Object.values(BEATS).filter((b) => b.toKey === toKey).length > 1;
  const alreadySent = state.payments.some((p) => p.fromUserId === fromUserId && p.toKey === toKey
    && (!sharedKey || amount === null || p.amount.minor === amount.minor));
  if (alreadySent) return;
  const money = beatMoney(state.users[fromUserId], amount);
  const clock = state.now;
  const lengths = Object.fromEntries(Object.entries(state.chats).map(([id, chat]) => [id, chat.length]));
  state.now = Date.parse(at); // Set first: the watchdog reads the hour.
  if (!sendPayment(state, { fromUserId, toKey, amount: money })) {
    state.now = clock;
    return;
  }
  if (beat === 'b4-scam-attempt') state.focusFrom = lengths;
  // The chat button for the same payment must not send it again.
  for (const message of state.chats[fromUserId]) {
    const same = message.buttons.some(({ action }) =>
      action.type === 'send' && action.toKey === toKey && action.amount.minor === money.minor);
    if (same) message.answered = true;
  }
}

/** Single entry point for every change. Mutates `state` and returns the state to keep. */
export function dispatch(state: DemoState, action: Action): DemoState {
  if (state.appliedActionIds.includes(action.id)) return state;
  if (action.messageId !== undefined) {
    const message = Object.values(state.chats).flat().find((m) => m.id === action.messageId);
    // A button from before a reset points at a message that is gone: it must not act.
    if (!message) throw new Error(`unknown message: ${action.messageId}`);
    // Calling for help answers nothing: the question on that message stays open.
    if (action.type !== 'call-contact' && action.type !== 'call-belo') {
      // A second click on the same button arrives with a new action id but the same message.
      if (message.answered) return state;
      message.answered = true;
    }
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
