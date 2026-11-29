import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dispatch } from '../domain/actions.ts';
import { REASON_COPY } from '../domain/copy.ts';
import { seedState } from '../domain/seed.ts';
import type { ActionBody, DemoState, Payment } from '../domain/types.ts';
import { hasOpenDecision } from './chat-logic.ts';
import { graphPayment } from './graph-logic.ts';
import {
  RULE_IDS, gateView, jevRows, levelText, ruleStateAt, ruleTimeline, rulesPhaseMs, scoreAt,
  stepPhaseMs,
} from './network-logic.ts';

let sequence = 0;
const act = (state: DemoState, body: ActionBody, messageId?: string) =>
  dispatch(state, { ...body, id: `network-${++sequence}`, ...(messageId ? { messageId } : {}) });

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

const sent = () => act(seedState(), { type: 'beat', beat: 'b1-first-send' });
function claimed(): DemoState {
  let state = sent();
  for (const label of ['Abrir link', 'No', 'Usar el código 4821']) state = tap(state, 'rosa', label);
  return state;
}
const second = () => act(claimed(), { type: 'beat', beat: 'b3-second-send' });
const paused = () => act(second(), { type: 'beat', beat: 'b4-scam-attempt' });
const purchase = () => act(paused(), { type: 'beat', beat: 'b5-fake-purchase' });
/** Answers the open pause in writing, as the chat does: with the question's message id. */
function say(state: DemoState, text: string): DemoState {
  const prompt = state.chats.rosa.findLast((m) => !m.answered && m.expectsText?.type === 'pause-text');
  assert.ok(prompt);
  return act(state, { type: 'pause-text', paymentId: latest(state).id, text }, prompt.id);
}

test('the network draws every rule, in the order of the copy', () => {
  assert.deepEqual(RULE_IDS, Object.keys(REASON_COPY));
});

test('a rule that applies holds the signal longer than one that does not', () => {
  const timeline = ruleTimeline(latest(paused()).watchdog.reasons);
  const first = timeline.find((r) => r.id === 'R1');
  const several = timeline.find((r) => r.id === 'R5');
  assert.ok(first && several);
  assert.equal(first.weight, 20);
  assert.equal(several.weight, null);
  assert.ok(first.settle - first.arrive > several.settle - several.arrive);
  assert.deepEqual([0, first.arrive, first.settle].map((t) => ruleStateAt(first, t)), ['idle', 'charging', 'on']);
  assert.deepEqual([0, several.arrive, several.settle].map((t) => ruleStateAt(several, t)), ['idle', 'checking', 'off']);
});

test('the score grows to the payment score as the signals arrive', () => {
  for (const state of [sent(), second(), paused(), purchase()]) {
    const { watchdog } = latest(state);
    const timeline = ruleTimeline(watchdog.reasons);
    assert.equal(scoreAt(timeline, 0), 0);
    assert.equal(scoreAt(timeline, rulesPhaseMs(timeline)), watchdog.score);
  }
  assert.equal(latest(paused()).watchdog.score, 70);
});

test('the watchdog step lasts as long as its rules; the others go four times slower', () => {
  const { trace, watchdog } = latest(second());
  const [fx, rules, , debit] = trace;
  assert.equal(stepPhaseMs(rules, watchdog.reasons), rulesPhaseMs(ruleTimeline(watchdog.reasons)));
  assert.equal(stepPhaseMs(fx, watchdog.reasons), 160);
  assert.equal(stepPhaseMs(debit, watchdog.reasons), 1200);
});

test('the threshold reads the level with the configured numbers', () => {
  assert.equal(levelText('allow'), '< 25 · permitir');
  assert.equal(levelText('notice'), '≥ 25 · aviso');
  assert.equal(levelText('pause'), '≥ 50 · pausa');
  assert.equal(levelText('hold'), '≥ 80 · retención');
});

test('the threshold node follows the payment', () => {
  const symbol = (state: DemoState) => gateView(latest(state)).symbol;
  assert.equal(symbol(sent()), '✓');
  assert.equal(symbol(paused()), '‖');
  assert.equal(symbol(purchase()), '!');
  assert.equal(symbol(say(paused(), 'me llamó uno de Belo diciendo que mi cuenta estaba en peligro')), '■');
  assert.equal(symbol(tap(purchase(), 'rosa', 'Cancelar')), '✕');
});

test('Jev rows: the scam call crosses both thresholds', () => {
  const { pause } = latest(say(paused(), 'me llamó uno de Belo diciendo que mi cuenta estaba en peligro'));
  assert.ok(pause);
  const rows = jevRows(pause.request, pause.response);
  assert.deepEqual(rows.map((r) => r.value), ['94 % sí', '88 %', '2,6 de 3']);
  assert.deepEqual(rows.map((r) => r.threshold), [0.8, 0.7, null]);
  assert.deepEqual(rows.map((r) => r.crosses), [true, true, false]);
  assert.equal(rows[1].criteria, 'Alguien se hace pasar por un banco, por Belo, por el gobierno o por una autoridad');
  assert.ok(rows.every((r) => r.full !== null));
});

test('Jev rows: rent crosses nothing and "no scam" has no threshold', () => {
  const { pause } = latest(say(paused(), 'es para pagar el arriendo de este mes'));
  assert.ok(pause);
  const rows = jevRows(pause.request, pause.response);
  assert.deepEqual(rows.map((r) => r.value), ['3 % sí', '90 %', '0,2 de 3']);
  assert.deepEqual(rows.map((r) => r.threshold), [0.8, null, null]);
  assert.deepEqual(rows.map((r) => r.crosses), [false, false, false]);
  assert.equal(rows[1].criteria, 'No describe una estafa');
});

test('Jev rows without a match keep the questions and no answers', () => {
  const { pause } = latest(say(paused(), 'no sé qué decir'));
  assert.ok(pause);
  const rows = jevRows(pause.request, pause.response);
  assert.equal(rows.length, 3);
  assert.deepEqual(rows.map((r) => r.share), [null, null, null]);
  assert.ok(rows[0].question.startsWith('¿`text` indica'));
});

test('the balance steps aside while the current message waits for an answer', () => {
  assert.equal(hasOpenDecision(paused().chats.rosa), true);
  assert.equal(hasOpenDecision(purchase().chats.rosa), true);
  // Where to keep the money just received.
  assert.equal(hasOpenDecision(claimed().chats.rosa), true);
  // A call to the contact adds messages; the question is still the current one.
  assert.equal(hasOpenDecision(tap(paused(), 'rosa', 'Llamar a Andrés').chats.rosa), true);
  assert.equal(hasOpenDecision(sent().chats.andres), false);
  assert.equal(hasOpenDecision(second().chats.andres), false);
  assert.equal(hasOpenDecision(seedState().chats.rosa), false);
});
