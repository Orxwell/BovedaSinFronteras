import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dispatch } from '../domain/actions.ts';
import { seedState } from '../domain/seed.ts';
import type { ActionBody, DemoState } from '../domain/types.ts';
import { createSyncGate, hasUnseen, newActionId, openTextPrompt, textAction } from './chat-logic.ts';

const act = (state: DemoState, body: ActionBody, messageId?: string) =>
  dispatch(state, { ...body, id: newActionId(), messageId });

function tap(state: DemoState, label: string): DemoState {
  for (const message of state.chats.rosa.toReversed()) {
    const button = message.buttons.find((b) => b.label === label);
    if (button && !message.answered) return act(state, button.action, message.id);
  }
  return assert.fail(`no open button: ${label}`);
}

function paused(): DemoState {
  let state = act(seedState(), { type: 'beat', beat: 'b1-first-send' });
  for (const label of ['Abrir link', 'No', 'Usar el código 4821', 'En pesos']) state = tap(state, label);
  return act(state, { type: 'beat', beat: 'b4-scam-attempt' });
}

test('there is no text prompt in an empty or freshly seeded chat', () => {
  assert.equal(openTextPrompt([]), null);
  assert.equal(openTextPrompt(seedState().chats.andres), null);
});

test('the pause keeps taking text after calling the contact', () => {
  let state = paused();
  const question = openTextPrompt(state.chats.rosa);
  assert.equal(question?.expectsText?.type, 'pause-text');
  state = tap(state, 'Llamar a Andrés');
  assert.notEqual(state.chats.rosa.at(-1)?.id, question?.id);
  assert.equal(openTextPrompt(state.chats.rosa)?.id, question?.id);
});

test('an answered pause stops taking text', () => {
  const state = tap(paused(), 'Sí');
  assert.equal(openTextPrompt(state.chats.rosa), null);
});

test('typed text becomes the action the question expects', () => {
  assert.deepEqual(textAction({ type: 'pause-text', paymentId: 'p' }, '  hola  '),
    { type: 'pause-text', paymentId: 'p', text: 'hola' });
  assert.deepEqual(textAction({ type: 'verify-claim', claimId: 'c' }, ' 4821 '),
    { type: 'verify-claim', claimId: 'c', otp: '4821' });
});

test('blank text and questions without a screen yet build no action', () => {
  assert.equal(textAction({ type: 'pause-text', paymentId: 'p' }, '   '), null);
  assert.equal(textAction({ type: 'report-text' }, 'hola'), null);
  assert.equal(textAction({ type: 'advisor-answer' }, 'hola'), null);
});

test('a chat has unseen messages only when its last one was not seen', () => {
  const messages = seedState().chats.andres;
  assert.equal(hasUnseen([], undefined), false);
  assert.equal(hasUnseen(messages, undefined), true);
  assert.equal(hasUnseen(messages, messages.at(-1)?.id), false);
});

test('a poll is used when no action happened around it', () => {
  const isFresh = createSyncGate().startPoll();
  assert.equal(isFresh(), true);
});

test('a poll overtaken by an action is dropped', () => {
  const gate = createSyncGate();
  const before = gate.startPoll();
  const finish = gate.startAction();
  const during = gate.startPoll();
  assert.equal(before(), false);
  assert.equal(during(), false);
  finish?.();
  assert.equal(before(), false);
  assert.equal(during(), false);
  assert.equal(gate.startPoll()(), true);
});

test('only one action runs at a time', () => {
  const gate = createSyncGate();
  const finish = gate.startAction();
  assert.equal(gate.startAction(), null);
  assert.equal(gate.busy(), true);
  finish?.();
  assert.equal(gate.busy(), false);
  assert.notEqual(gate.startAction(), null);
});

test('action ids are unique, short and need no secure context', () => {
  const ids = new Set(Array.from({ length: 100 }, newActionId));
  assert.equal(ids.size, 100);
  assert.ok([...ids].every((id) => id.length > 0 && id.length <= 100));
  assert.doesNotMatch(newActionId.toString(), /randomUUID/);
});
