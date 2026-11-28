import { seedState } from './seed.ts';
import { ACTION_TYPES } from './types.ts';
import type { Action, DemoState } from './types.ts';

// ponytail: only the latest ids are remembered, so a public URL cannot grow the state
// without limit; a replay older than this would apply again.
const APPLIED_IDS_LIMIT = 500;

/** Single entry point for every change. Mutates `state` and returns the state to keep. */
export function dispatch(state: DemoState, action: Action): DemoState {
  if (state.appliedActionIds.includes(action.id)) return state;
  if (action.messageId !== undefined) {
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
    default: {
      const type: string = action.type;
      const known = ACTION_TYPES.some((t) => t === type);
      throw new Error(`${known ? 'not implemented' : 'unknown action'}: ${type}`);
    }
  }
}
