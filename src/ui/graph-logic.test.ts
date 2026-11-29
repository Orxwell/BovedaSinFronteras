import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dispatch } from '../domain/actions.ts';
import { claimantOf } from '../domain/claims.ts';
import { seedState } from '../domain/seed.ts';
import type { ActionBody, DemoState, Payment } from '../domain/types.ts';
import {
  decisionLine, elapsedMs, formatAnswer, graphPayment, ranSteps, watchdogOpen,
} from './graph-logic.ts';

let sequence = 0;
const act = (state: DemoState, body: ActionBody, messageId?: string) =>
  dispatch(state, { ...body, id: `graph-${++sequence}`, ...(messageId ? { messageId } : {}) });

/** Taps the newest open button with that label, as the chat would. */
function tap(state: DemoState, userId: string, label: string): DemoState {
  const message = state.chats[userId].findLast((m) => !m.answered && m.buttons.some((b) => b.label === label));
  const button = message?.buttons.find((b) => b.label === label);
  assert.ok(message && button, `no open button "${label}"`);
  return act(state, button.action, message.id);
}

function latest(state: DemoState): Payment {
  const payment = graphPayment(state.payments);
  assert.ok(payment);
  return payment;
}
const elapsed = (state: DemoState) => elapsedMs(ranSteps(latest(state).trace));

const sent = () => act(seedState(), { type: 'beat', beat: 'b1-first-send' });
function claimed(): DemoState {
  let state = sent();
  for (const label of ['Abrir link', 'No', 'Usar el código 4821']) state = tap(state, 'rosa', label);
  return state;
}
const paused = () => act(act(claimed(), { type: 'beat', beat: 'b3-second-send' }),
  { type: 'beat', beat: 'b4-scam-attempt' });
const say = (state: DemoState, text: string) =>
  act(state, { type: 'pause-text', paymentId: latest(state).id, text });
const SCAM = 'me llamó uno de Belo diciendo que mi cuenta estaba en peligro';

test('seeded history has no route to draw', () => {
  assert.equal(graphPayment(seedState().payments), null);
});

test('a payment to claim stops after the debit at 540 ms and names who it waits for', () => {
  const state = sent();
  assert.equal(elapsed(state), 540);
  assert.equal(ranSteps(latest(state).trace).length, 4);
  assert.equal(claimantOf(state, latest(state).id)?.name, 'Rosa');
});

test('moments reach their simulated times', () => {
  assert.equal(elapsed(claimed()), 740);
  assert.equal(elapsed(act(claimed(), { type: 'beat', beat: 'b3-second-send' })), 740);
  assert.equal(elapsed(paused()), 160);
});

test('the watchdog view opens for the pause, not for an ordinary payment', () => {
  assert.equal(watchdogOpen(latest(claimed())), false);
  assert.equal(watchdogOpen(latest(paused())), true);
});

test('an open pause says who it waits for', () => {
  const state = paused();
  assert.equal(decisionLine(state, latest(state)), 'Esperando la respuesta de Rosa');
});

test('a judged answer shows the threshold, also after cancelling the held payment', () => {
  let state = say(paused(), SCAM);
  assert.equal(decisionLine(state, latest(state)), 'Suplantación 0,94 ≥ 0,8 → retención');
  state = tap(state, 'rosa', 'Cancelar pago');
  assert.equal(decisionLine(state, latest(state)), 'Suplantación 0,94 ≥ 0,8 → retención');
  assert.equal(watchdogOpen(latest(state)), true);
});

test('buttons are described as buttons', () => {
  const yes = tap(paused(), 'rosa', 'Sí');
  assert.equal(decisionLine(yes, latest(yes)), 'Respuesta "Sí" → retención');
  let no = tap(paused(), 'rosa', 'No');
  assert.equal(decisionLine(no, latest(no)), 'Respuesta "No" → pide confirmación');
  no = tap(no, 'rosa', 'Confirmar');
  assert.equal(decisionLine(no, latest(no)), 'Respuesta "No" → pide confirmación');
});

test('an unmatched text falls back to buttons, and then the button decides the line', () => {
  let state = say(paused(), 'zzz');
  assert.equal(decisionLine(state, latest(state)), 'Sin coincidencia en el guion → solo reglas, botones');
  state = tap(state, 'rosa', 'Sí');
  assert.equal(decisionLine(state, latest(state)), 'Respuesta "Sí" → retención');
});

test('a payment born held after an earlier hold has no line of its own', () => {
  // The story beat sends only once, so the second attempt is a direct send to the same key.
  const state = act(tap(paused(), 'rosa', 'Sí'), {
    type: 'send', fromUserId: 'rosa', toKey: '@seguridad.belo', amount: { currency: 'COP', minor: 1_000 },
  });
  assert.equal(state.payments.filter((p) => p.toKey === '@seguridad.belo').length, 2);
  const payment = latest(state);
  assert.equal(payment.heldAt !== null, true);
  assert.equal(watchdogOpen(payment), true);
  assert.equal(decisionLine(state, payment), null);
});

test('cancelling without answering shows no decision', () => {
  const before = paused();
  const state = act(before, { type: 'cancel-payment', paymentId: latest(before).id });
  assert.equal(latest(state).status, 'cancelled');
  assert.equal(decisionLine(state, latest(state)), null);
});

test('typed answers are written the way the view shows them', () => {
  const state = say(paused(), SCAM);
  const { request, response } = latest(state).pause ?? {};
  assert.ok(request && response);
  assert.deepEqual(Object.keys(request.questions).map((id) => formatAnswer(request.questions[id], response.answers[id])), [
    '94 % sí',
    'Alguien se hace pasar por un banco, por Belo, por el gobierno o por una autoridad · 88 %',
    '2,6 de 3',
  ]);
});
