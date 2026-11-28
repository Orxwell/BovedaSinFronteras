import type { ChatMessage, DemoState, UserId } from './types.ts';

export function nextId(state: DemoState, prefix: string): string {
  return `${prefix}-${++state.seq}`;
}

export function pushMessage(
  state: DemoState,
  userId: UserId,
  message: Partial<ChatMessage> & { text: string },
): ChatMessage {
  const complete: ChatMessage = {
    from: 'belo',
    card: null,
    buttons: [],
    expectsText: null,
    answered: false,
    jevLabel: false,
    ...message,
    id: nextId(state, 'msg'),
  };
  (state.chats[userId] ??= []).push(complete);
  return complete;
}
