import type { ChatMessage, DemoState, UserId } from './types.ts';

export function nextId(state: DemoState, prefix: string): string {
  return `${prefix}-${++state.seq}`;
}

export function pushMessage(
  state: DemoState,
  userId: UserId,
  message: Partial<ChatMessage> & { text: string },
): ChatMessage {
  const sequence = nextId(state, 'msg');
  const complete: ChatMessage = {
    from: 'belo',
    card: null,
    buttons: [],
    expectsText: null,
    answered: false,
    jevLabel: false,
    ...message,
    // A reset restarts the sequence: the random part keeps a stale screen off newer messages.
    id: message.id ?? `${sequence}-${crypto.randomUUID()}`,
  };
  (state.chats[userId] ??= []).push(complete);
  return complete;
}
