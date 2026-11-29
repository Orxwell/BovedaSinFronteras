import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dispatch } from '../domain/actions.ts';
import { seedState } from '../domain/seed.ts';
import type { ActionBody, DemoState, UserId } from '../domain/types.ts';
import { currentStep, EXAMPLE_PHRASE, GUIDE_STEPS, highlightFor } from './guide-logic.ts';

let clicks = 0;
const act = (state: DemoState, body: ActionBody, messageId?: string) =>
  dispatch(state, { ...body, id: `guide-${++clicks}`, messageId });

function tap(state: DemoState, userId: UserId, label: string): DemoState {
  for (const message of state.chats[userId].toReversed()) {
    const button = message.buttons.find((b) => b.label === label);
    if (button && !message.answered) return act(state, button.action, message.id);
  }
  return assert.fail(`no open button: ${label}`);
}

/** Does what the step asks, the way a juror would. */
function follow(state: DemoState): DemoState {
  const { step } = currentStep(state);
  if (step.target?.kind === 'button') return tap(state, step.target.userId, step.target.label);
  if (step.target?.kind === 'input') {
    const prompt = state.chats.rosa.findLast((m) => m.expectsText?.type === 'pause-text' && !m.answered);
    assert.ok(prompt?.expectsText?.type === 'pause-text');
    return act(state, { type: 'pause-text', paymentId: prompt.expectsText.paymentId, text: EXAMPLE_PHRASE }, prompt.id);
  }
  assert.ok(step.action, step.id);
  return act(state, step.action.body);
}

test('following every step walks the whole story in order and ends where it started', () => {
  let state = seedState();
  const seen: string[] = [];
  for (let i = 0; i < GUIDE_STEPS.length; i++) {
    const { index, step } = currentStep(state);
    assert.equal(index, i, `expected step ${i}, got ${step.id}`);
    seen.push(step.id);
    state = follow(state);
  }
  assert.deepEqual(seen, GUIDE_STEPS.map((s) => s.id));
  // The last step resets, so the guide starts again.
  assert.equal(currentStep(state).index, 0);
});

test('the scam answer holds the payment and the guide moves to the explanation', () => {
  let state = seedState();
  while (currentStep(state).step.id !== 'answer') state = follow(state);
  state = follow(state);
  assert.equal(state.payments.find((p) => p.toKey === '@seguridad.belo')?.status, 'held');
  assert.equal(currentStep(state).step.id, 'why');
});

test('a step done from the presenter shortcuts is skipped', () => {
  let state = act(seedState(), { type: 'beat', beat: 'b1-first-send' });
  assert.equal(currentStep(state).step.id, 'open-link');
  state = tap(state, 'rosa', 'Abrir link');
  assert.equal(currentStep(state).step.id, 'level');
});

test('the highlight belongs to one phone only', () => {
  const target = GUIDE_STEPS[0].target;
  assert.deepEqual(highlightFor(target, 'andres'), { label: 'Enviar 200 USDC', input: false });
  assert.deepEqual(highlightFor(target, 'rosa'), { label: null, input: false });
  assert.deepEqual(highlightFor({ kind: 'input', userId: 'rosa' }, 'rosa'), { label: null, input: true });
});

test('when Rosa confirms the scam payment, the guide explains it and offers to start again', () => {
  let state = seedState();
  while (currentStep(state).step.id !== 'answer') state = follow(state);
  state = tap(state, 'rosa', 'No');
  state = tap(state, 'rosa', 'Confirmar');
  assert.equal(state.payments.find((p) => p.toKey === '@seguridad.belo')?.status, 'completed');
  const { step } = currentStep(state);
  assert.equal(step.id, 'confirmed-scam');
  assert.deepEqual(step.action?.body, { type: 'reset' });
});

test('choosing USDC still leads through the purchase', () => {
  let state = seedState();
  while (currentStep(state).step.id !== 'keep') state = follow(state);
  state = tap(state, 'rosa', 'En dólares (USDC)');
  while (currentStep(state).step.id !== 'end') state = follow(state);
  assert.equal(state.payments.find((p) => p.toKey === '@ofertas.tienda')?.amount.currency, 'USDC');
});
