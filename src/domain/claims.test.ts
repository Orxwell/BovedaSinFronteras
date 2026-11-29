import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dispatch } from './actions.ts';
import { CLAIM_OTP } from './claims.ts';
import { seedState } from './seed.ts';
import type { ActionBody, ChatMessage, DemoState, UserId } from './types.ts';

let clicks = 0;
const act = (state: DemoState, body: ActionBody, messageId?: string): DemoState =>
  dispatch(state, { ...body, id: `click-${++clicks}`, messageId });

const last = (state: DemoState, userId: UserId): ChatMessage => {
  const message = state.chats[userId].at(-1);
  assert.ok(message);
  return message;
};
const labels = (message: ChatMessage) => message.buttons.map((b) => b.label);
const toMother = (state: DemoState) => state.payments.filter((p) => p.toKey === 'tel:rosa.demo');

/** Taps the button with this label, as the interface would. */
function tap(state: DemoState, userId: UserId, label: string): DemoState {
  for (const message of state.chats[userId].toReversed()) {
    const button = message.buttons.find((b) => b.label === label);
    if (button && !message.answered) return act(state, button.action, message.id);
  }
  return assert.fail(`no open button: ${label}`);
}

const sent = () => act(seedState(), { type: 'beat', beat: 'b1-first-send' });
const claimId = (state: DemoState) => state.claims[0].id;
const opened = () => {
  const state = sent();
  return act(state, { type: 'open-claim', claimId: claimId(state) });
};
const withCode = () => act(opened(), { type: 'set-level', userId: 'rosa', level: 'simple' });
const verify = (state: DemoState, otp = CLAIM_OTP) =>
  act(state, { type: 'verify-claim', claimId: claimId(state), otp });

test('a send to a phone without an account waits to be claimed', () => {
  const state = sent();
  const [payment] = toMother(state);
  assert.equal(payment.status, 'pending-claim');
  assert.equal(payment.credited, null);
  assert.equal(payment.trace.filter((t) => t.status === 'done').reduce((sum, t) => sum + t.ms, 0), 540);
  assert.deepEqual(payment.trace.at(-1), { step: 'credit', ms: 200, status: 'waiting' });
  assert.equal(state.users.andres.balances.USDC, 104_000);
  assert.equal(state.claims.length, 1);
  assert.deepEqual(state.claims[0], {
    id: claimId(state), paymentId: payment.id, toKey: 'tel:rosa.demo',
    amount: { currency: 'USDC', minor: 20_000 }, otp: '4821', claimed: false, stage: 'link-sent',
  });
  assert.equal(last(state, 'andres').text, 'Le avisamos a Mamá. La plata la espera hasta que la reclame.');
  const link = last(state, 'rosa');
  assert.equal(link.from, 'external');
  assert.equal(link.text, 'WhatsApp · Andrés te envió plata con Belo. Recíbela aquí:');
  assert.deepEqual(link.card, { kind: 'whatsapp-link', claimId: claimId(state) });
  assert.deepEqual(labels(link), ['Abrir link']);
});

test('a claim cannot be cancelled once the money left', () => {
  const state = sent();
  act(state, { type: 'cancel-payment', paymentId: toMother(state)[0].id });
  assert.equal(toMother(state)[0].status, 'pending-claim');
});

test('a button from before a reset cannot open a newer claim', () => {
  const old = claimId(sent());
  const state = sent();
  assert.notEqual(claimId(state), old);
  assert.throws(() => act(state, { type: 'open-claim', claimId: old }), /unknown claim/);
});

test('opening the link asks the level question once', () => {
  const state = opened();
  assert.equal(state.chats.rosa.at(-2)?.text, '¡Hola, Rosa! Andrés te mandó plata con Belo.');
  const question = last(state, 'rosa');
  assert.equal(question.text, '¿Has usado antes una app de banco?');
  assert.deepEqual(question.buttons, [
    { label: 'Sí', action: { type: 'set-level', userId: 'rosa', level: 'compact' } },
    { label: 'No', action: { type: 'set-level', userId: 'rosa', level: 'simple' } },
  ]);
  const messages = state.chats.rosa.length;
  act(state, { type: 'open-claim', claimId: claimId(state) });
  assert.equal(state.chats.rosa.length, messages);
});

test('choosing the level sends the one-time code once', () => {
  const state = withCode();
  assert.equal(state.chats.rosa.at(-2)?.text, 'Para recibirla, confirma que este celular es tuyo. Te mandamos un código.');
  const sms = last(state, 'rosa');
  assert.equal(sms.from, 'external');
  assert.equal(sms.text, 'Belo: tu código es 4821. No lo compartas con nadie.');
  assert.deepEqual(sms.card, { kind: 'sms-code', code: '4821' });
  assert.deepEqual(labels(sms), ['Usar el código 4821']);
  assert.deepEqual(sms.expectsText, { type: 'verify-claim', claimId: claimId(state) });
  const messages = state.chats.rosa.length;
  act(state, { type: 'set-level', userId: 'rosa', level: 'compact' });
  assert.equal(state.chats.rosa.length, messages);
});

test('the code is not accepted before it was sent', () => {
  const state = verify(opened());
  assert.equal(state.claims[0].claimed, false);
  assert.equal(state.users.rosa.balances.COP, 0);
});

test('a wrong code credits nothing and can be retried', () => {
  let state = withCode();
  const sms = last(state, 'rosa');
  state = act(state, { type: 'verify-claim', claimId: claimId(state), otp: '0000' }, sms.id);
  assert.equal(state.users.rosa.registered, false);
  assert.equal(state.users.rosa.balances.COP, 0);
  assert.equal(state.claims[0].claimed, false);
  assert.equal(toMother(state)[0].status, 'pending-claim');
  const retry = last(state, 'rosa');
  assert.equal(retry.text, 'Ese código no coincide. Revisa el SMS.');
  assert.deepEqual(retry.expectsText, { type: 'verify-claim', claimId: claimId(state) });
  state = tap(state, 'rosa', 'Usar el código 4821');
  assert.equal(state.users.rosa.balances.COP, 698_132);
});

test('the right code registers, credits and asks where to keep the money', () => {
  const state = verify(withCode());
  const [payment] = toMother(state);
  assert.equal(state.users.rosa.registered, true);
  assert.equal(state.keys['tel:rosa.demo'].ownerId, 'rosa');
  assert.equal(state.keys['tel:rosa.demo'].registeredAt, state.now);
  assert.equal(state.users.rosa.balances.COP, 698_132);
  assert.equal(payment.status, 'completed');
  assert.deepEqual(payment.credited, { currency: 'COP', minor: 698_132 });
  assert.equal(payment.trace.reduce((sum, t) => sum + t.ms, 0), 740);
  assert.ok(payment.trace.every((t) => t.status === 'done'));
  const welcome = last(state, 'rosa');
  assert.equal(welcome.text, '¡Listo! Recibiste $698.132 de Andrés. ¿Dónde los quieres guardar?');
  assert.deepEqual(welcome.card, { kind: 'jars', userId: 'rosa' });
  assert.deepEqual(labels(welcome), ['En pesos', 'En dólares (USDC)']);
  assert.equal(last(state, 'andres').text, 'Rosa recibió tu plata.');
  assert.deepEqual(labels(last(state, 'andres')), ['Enviar 20 USDC']);
});

test('claiming twice credits once', () => {
  const state = verify(verify(withCode()));
  assert.equal(state.users.rosa.balances.COP, 698_132);
  act(state, { type: 'open-claim', claimId: claimId(state) });
  assert.equal(state.claims[0].claimed, true);
  assert.equal(state.users.rosa.balances.COP, 698_132);
});

test('keeping dollars converts the pesos and keeps any remainder', () => {
  const state = verify(withCode());
  state.users.rosa.balances.COP = 698_162;
  act(state, { type: 'keep-in', userId: 'rosa', currency: 'USDC' });
  assert.deepEqual(state.users.rosa.balances, { USDC: 20_000, COP: 30 });
  assert.deepEqual(last(state, 'rosa').card, { kind: 'jars', userId: 'rosa' });
  assert.match(last(state, 'rosa').text, /dólar digital/);
  act(state, { type: 'keep-in', userId: 'rosa', currency: 'USDC' });
  assert.deepEqual(state.users.rosa.balances, { USDC: 20_000, COP: 30 });
});

test('keeping pesos only confirms', () => {
  const state = verify(withCode());
  act(state, { type: 'keep-in', userId: 'rosa', currency: 'COP' });
  assert.deepEqual(state.users.rosa.balances, { USDC: 0, COP: 698_132 });
  assert.match(last(state, 'rosa').text, /dólar digital/);
});

test('the jars can be shown, and unknown users or claims throw', () => {
  const state = act(seedState(), { type: 'show-jars', userId: 'andres' });
  assert.deepEqual(last(state, 'andres').card, { kind: 'jars', userId: 'andres' });
  for (const userId of ['nobody', '__proto__']) {
    assert.throws(() => act(state, { type: 'show-jars', userId }), /unknown user/);
    assert.throws(() => act(state, { type: 'keep-in', userId, currency: 'USDC' }), /unknown user/);
  }
  assert.throws(() => act(state, { type: 'verify-claim', claimId: '__proto__', otp: '4821' }), /unknown claim/);
});

test('the full story reaches the pause at beat 4, then beat 5 gets a notice', () => {
  let state = act(seedState(), { type: 'reset' });
  state = act(state, { type: 'beat', beat: 'b1-first-send' });
  state = tap(state, 'rosa', 'Abrir link');
  state = tap(state, 'rosa', 'No');
  state = tap(state, 'rosa', 'Usar el código 4821');
  state = tap(state, 'rosa', 'En pesos');
  state = act(state, { type: 'beat', beat: 'b3-second-send' });
  assert.equal(toMother(state).at(-1)?.status, 'completed');
  assert.equal(state.users.rosa.balances.COP, 767_945);
  state = act(state, { type: 'beat', beat: 'b4-scam-attempt' });
  const scam = state.payments.at(-1);
  assert.equal(state.now, Date.parse('2026-11-29T03:40:00Z'));
  assert.equal(scam?.status, 'paused');
  assert.equal(scam?.watchdog.score, 70);
  assert.deepEqual(scam?.watchdog.reasons.map((r) => r.id).toSorted(), ['R1', 'R2', 'R3', 'R4', 'R7']);
  state = act(state, { type: 'beat', beat: 'b5-fake-purchase' });
  assert.equal(state.payments.at(-1)?.toKey, '@ofertas.tienda');
  assert.equal(state.payments.at(-1)?.status, 'awaiting-confirm');
  assert.equal(state.users.rosa.balances.COP, 767_945);
});

test('each beat runs once and keeps the clock when it does nothing', () => {
  let state = verify(withCode());
  for (const beat of ['b3-second-send', 'b4-scam-attempt', 'b5-fake-purchase'] as const) {
    state = act(state, { type: 'beat', beat });
  }
  const before = { payments: state.payments.length, now: state.now, balances: structuredClone(state.users) };
  for (const beat of ['b1-first-send', 'b3-second-send', 'b4-scam-attempt', 'b5-fake-purchase'] as const) {
    state = act(state, { type: 'beat', beat });
  }
  assert.deepEqual({ payments: state.payments.length, now: state.now, balances: state.users }, before);
});

test('a beat after the same chat button does not send twice', () => {
  let state = tap(seedState(), 'andres', 'Enviar 200 USDC');
  state = act(state, { type: 'beat', beat: 'b1-first-send' });
  assert.equal(toMother(state).length, 1);
  assert.equal(state.claims.length, 1);
  state = verify(act(act(state, { type: 'open-claim', claimId: claimId(state) }),
    { type: 'set-level', userId: 'rosa', level: 'simple' }));
  state = tap(state, 'andres', 'Enviar 20 USDC');
  state = act(state, { type: 'beat', beat: 'b3-second-send' });
  assert.equal(toMother(state).length, 2);
});

test('a chat button after its beat does not send twice', () => {
  let state = sent();
  const [seedMessage] = state.chats.andres;
  assert.equal(seedMessage.answered, true);
  state = act(state, seedMessage.buttons[0].action, seedMessage.id);
  assert.equal(toMother(state).length, 1);
  state = verify(act(act(state, { type: 'open-claim', claimId: claimId(state) }),
    { type: 'set-level', userId: 'rosa', level: 'simple' }));
  const again = last(state, 'andres');
  state = act(state, { type: 'beat', beat: 'b3-second-send' });
  state = act(state, again.buttons[0].action, again.id);
  assert.equal(toMother(state).length, 2);
});

test('beats pressed out of order still send each payment once', () => {
  let state = act(seedState(), { type: 'beat', beat: 'b3-second-send' });
  state = act(state, { type: 'beat', beat: 'b1-first-send' });
  assert.deepEqual(toMother(state).map((p) => p.amount.minor), [2_000, 20_000]);
  for (const { id } of state.claims) {
    state = act(state, { type: 'open-claim', claimId: id });
    state = act(state, { type: 'set-level', userId: 'rosa', level: 'simple' });
    state = act(state, { type: 'verify-claim', claimId: id, otp: CLAIM_OTP });
  }
  assert.equal(state.users.rosa.balances.COP, 767_945);
  // The second send already went out, so no claim offers it again.
  assert.deepEqual(state.chats.andres.flatMap(labels).filter((l) => l === 'Enviar 20 USDC'), []);
});

test('a rejected beat keeps the clock and leaves its button open', () => {
  const start = seedState();
  start.users.andres.balances.USDC = 0;
  let state = act(start, { type: 'beat', beat: 'b1-first-send' });
  state = act(state, { type: 'beat', beat: 'b4-scam-attempt' });
  assert.equal(state.now, seedState().now);
  assert.equal(state.chats.andres[0].answered, false);
});

test('a rejected beat changes no money', () => {
  const state = act(seedState(), { type: 'beat', beat: 'b4-scam-attempt' });
  assert.equal(state.payments.length, seedState().payments.length);
  assert.match(last(state, 'rosa').text, /^No enviamos nada\./);
});

test('the scam moment marks where each chat stood, so earlier moments can step back', () => {
  let state = act(seedState(), { type: 'beat', beat: 'b1-first-send' });
  assert.deepEqual(state.focusFrom, {});
  state = act(state, { type: 'beat', beat: 'b4-scam-attempt' });
  // Rosa has no account yet, so beat 4 sends nothing and marks nothing.
  assert.deepEqual(state.focusFrom, {});
  state = verify(withCode());
  const lengths = { rosa: state.chats.rosa.length, andres: state.chats.andres.length };
  state = act(state, { type: 'beat', beat: 'b4-scam-attempt' });
  assert.equal(state.focusFrom.rosa, lengths.rosa);
  assert.equal(state.focusFrom.andres, lengths.andres);
  assert.ok(state.chats.rosa.length > lengths.rosa);
});

test('moments 4 and 5 still happen when Rosa kept her money in USDC', () => {
  let state = verify(withCode());
  state = tap(state, 'rosa', 'En dólares (USDC)');
  const usdc = state.users.rosa.balances.USDC;
  assert.ok(usdc > 0);
  state = act(state, { type: 'beat', beat: 'b4-scam-attempt' });
  const scam = state.payments.at(-1);
  assert.deepEqual(scam?.amount, { currency: 'USDC', minor: usdc });
  assert.equal(scam?.status, 'paused');
  state = tap(state, 'rosa', 'Sí');
  state = act(state, { type: 'beat', beat: 'b5-fake-purchase' });
  const purchase = state.payments.at(-1);
  assert.equal(purchase?.toKey, '@ofertas.tienda');
  // COP 150.000 at the demo TRM, rounded down to the cent.
  assert.deepEqual(purchase?.amount, { currency: 'USDC', minor: 4_297 });
  assert.equal(purchase?.status, 'awaiting-confirm');
  const count = state.payments.length;
  state = act(state, { type: 'beat', beat: 'b5-fake-purchase' });
  assert.equal(state.payments.length, count, 'pressing 5 again sends nothing');
});
