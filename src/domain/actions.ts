import {
  answerPause, answerPauseText, callBelo, callContact, cancelPayment, confirmPayment, sendPayment,
} from './payments.ts';
import { seedState } from './seed.ts';
import { ACTION_TYPES } from './types.ts';
import type { Action, DemoState } from './types.ts';

// ponytail: only the latest ids are remembered, so a public URL cannot grow the state
// without limit; a replay older than this would apply again.
const APPLIED_IDS_LIMIT = 500;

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
