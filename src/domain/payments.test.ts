import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dispatch } from './actions.ts';
import {
  answerPause, answerPauseText, buildWatchdogContext, callContact, cancelPayment, confirmPayment,
  hourIn, PAYMENT_STEPS, sendPayment,
} from './payments.ts';
import { seedState } from './seed.ts';
import type { ChatMessage, DemoState, Payment, PaymentIntent, UserId } from './types.ts';

const MORNING = Date.parse('2026-11-28T15:00:00Z'); // 10:00 in Bogotá
const NIGHT = Date.parse('2026-11-29T03:40:00Z'); // 22:40 in Bogotá
const SCAM_PHRASE = 'me llamó uno de Belo diciendo que mi cuenta estaba en peligro';

/** The seed as it looks after beat 2: Rosa registered, with money, late at night. */
function registeredRosa(): DemoState {
  const state = seedState();
  state.now = NIGHT;
  state.users.rosa.registered = true;
  state.users.rosa.balances.COP = 880_000;
  Object.assign(state.keys['tel:rosa.demo'], { ownerId: 'rosa', registeredAt: NIGHT - 5 * 60_000 });
  state.payments.push({
    ...state.payments[0], id: 'pay-beat1', toKey: 'tel:rosa.demo',
    amount: { currency: 'USDC', minor: 20_000 }, createdAt: MORNING - 5 * 60_000,
  });
  return state;
}

const cop = (minor: number, toKey = '@seguridad.belo'): PaymentIntent =>
  ({ fromUserId: 'rosa', toKey, amount: { currency: 'COP', minor } });
const toMother: PaymentIntent =
  { fromUserId: 'andres', toKey: 'tel:rosa.demo', amount: { currency: 'USDC', minor: 2_000 } };
const notice = () => cop(150_000, '@ofertas.tienda');

function send(state: DemoState, intent: PaymentIntent): Payment {
  const payment = sendPayment(state, intent);
  assert.ok(payment);
  return payment;
}
const paused = () => {
  const state = registeredRosa();
  return { state, payment: send(state, cop(880_000)) };
};
const last = (state: DemoState, userId: UserId): ChatMessage => {
  const message = state.chats[userId].at(-1);
  assert.ok(message);
  return message;
};
const labels = (message: ChatMessage) => message.buttons.map((b) => b.label);
const money = (state: DemoState) => Object.values(state.users).map((u) => [u.id, u.balances]);
const steps = (payment: Payment) => payment.trace.map((t) => `${t.step} ${t.status}`);
const ALL_DONE = ['fx done', 'watchdog done', 'aml done', 'debit done', 'credit done'];
const STOPPED = ['fx done', 'watchdog stopped'];

test('the steps run in order and add up to 740 ms', () => {
  assert.deepEqual(PAYMENT_STEPS.map((s) => [s.id, s.ms]), [
    ['fx', 40], ['watchdog', 120], ['aml', 80], ['debit', 300], ['credit', 200],
  ]);
});

test('hourIn gives the local hour from 0 to 23', () => {
  assert.equal(hourIn('America/Bogota', NIGHT), 22);
  assert.equal(hourIn('America/Bogota', Date.parse('2026-11-29T05:00:00Z')), 0);
  assert.equal(hourIn('America/Santiago', MORNING), 12);
});

test('the watchdog context only counts completed payments of the sender in that currency', () => {
  const state = registeredRosa();
  const [seeded] = state.payments;
  state.payments.push(
    { ...seeded, id: 'other-currency', amount: { currency: 'COP', minor: 1 } },
    { ...seeded, id: 'cancelled', status: 'cancelled', toKey: '@seguridad.belo' },
    { ...seeded, id: 'other-sender', fromUserId: 'shop' },
  );
  assert.equal(buildWatchdogContext(state, { ...toMother, toKey: '@seguridad.belo' }).isFirstPaymentToKey, true);
  state.payments.push({ ...seeded, id: 'waiting', status: 'pending-claim', toKey: '@ofertas.tienda' });
  assert.equal(buildWatchdogContext(state, { ...toMother, toKey: '@ofertas.tienda' }).isFirstPaymentToKey, false);
  const context = buildWatchdogContext(state, toMother);
  assert.deepEqual(context.historyMinor, [15_000, 65_000, 32_000, 41_000, 20_000]);
  assert.equal(context.balanceMinor, 124_000);
  assert.equal(context.isFirstPaymentToKey, false);
  assert.equal(context.hourLocal, hourIn('America/Santiago', NIGHT));
  assert.equal(buildWatchdogContext(state, cop(1_000)).isFirstPaymentToKey, true);
});

test('an allowed payment completes and converts the credit', () => {
  const state = registeredRosa();
  state.now = MORNING;
  const payment = send(state, toMother);
  assert.deepEqual(payment.watchdog.reasons.map((r) => r.id), ['R7']);
  assert.equal(payment.status, 'completed');
  assert.deepEqual(steps(payment), ALL_DONE);
  assert.equal(payment.trace.reduce((sum, t) => sum + t.ms, 0), 740);
  assert.deepEqual(payment.credited, { currency: 'COP', minor: 69_813 });
  assert.equal(state.users.andres.balances.USDC, 122_000);
  assert.equal(state.users.rosa.balances.COP, 949_813);
  assert.match(last(state, 'andres').text, /20 USDC/);
  assert.match(last(state, 'rosa').text, /Andrés/);
});

test('a notice waits for confirmation, with one reason in one line', () => {
  const state = registeredRosa();
  const before = money(state);
  const payment = send(state, notice());
  assert.equal(payment.watchdog.score, 40);
  assert.equal(payment.status, 'awaiting-confirm');
  assert.deepEqual(steps(payment), ['fx done', 'watchdog waiting']);
  assert.deepEqual(money(state), before);
  const message = last(state, 'rosa');
  assert.deepEqual(labels(message), ['Continuar', 'Cancelar']);
  assert.equal(message.text, 'Es la primera vez que le mandas plata a esta persona. ¿Quieres continuar?');
});

test('confirming a notice moves the money once', () => {
  const state = registeredRosa();
  const payment = send(state, notice());
  confirmPayment(state, payment.id);
  confirmPayment(state, payment.id);
  assert.equal(payment.status, 'completed');
  assert.deepEqual(steps(payment), ALL_DONE);
  assert.equal(state.users.rosa.balances.COP, 730_000);
  assert.equal(state.users.shop.balances.COP, 150_000);
});

test('cancelling a notice moves nothing and is final', () => {
  const state = registeredRosa();
  const before = money(state);
  const payment = send(state, notice());
  cancelPayment(state, payment.id);
  assert.equal(payment.status, 'cancelled');
  const messages = state.chats.rosa.length;
  confirmPayment(state, payment.id);
  cancelPayment(state, payment.id);
  assert.equal(payment.status, 'cancelled');
  assert.deepEqual(money(state), before);
  assert.equal(state.chats.rosa.length, messages);
});

test('a confirmation with no money left cancels instead of going negative', () => {
  const state = registeredRosa();
  const first = send(state, notice());
  const second = send(state, cop(800_000, '@andres.demo'));
  state.users.rosa.balances.COP = 800_000;
  second.status = 'awaiting-confirm';
  confirmPayment(state, second.id);
  assert.equal(state.users.rosa.balances.COP, 0);
  confirmPayment(state, first.id);
  assert.equal(first.status, 'cancelled');
  assert.equal(state.users.rosa.balances.COP, 0);
  assert.equal(state.users.shop.balances.COP, 0);
  assert.match(last(state, 'rosa').text, /saldo/);
});

test('a pause moves no money and asks the question', () => {
  const state = registeredRosa();
  const before = money(state);
  const payment = send(state, cop(880_000));
  assert.equal(payment.status, 'paused');
  assert.equal(payment.watchdog.score, 70);
  assert.deepEqual(steps(payment), STOPPED);
  assert.deepEqual(money(state), before);
  const message = last(state, 'rosa');
  assert.equal(
    message.text,
    'Un momento, Rosa. Vas a mandar $880.000 a "J. P***". Es la primera vez que le mandas plata a esta persona. '
      + 'Es casi todo lo que tienes. ¿Alguien te está pidiendo este pago por teléfono ahora mismo?',
  );
  assert.deepEqual(labels(message), ['Sí', 'No', 'Llamar a Andrés']);
  assert.deepEqual(message.expectsText, { type: 'pause-text', paymentId: payment.id });
});

test('the pause uses the short reasons at the compact level', () => {
  const state = registeredRosa();
  state.users.rosa.level = 'compact';
  send(state, cop(880_000));
  assert.match(last(state, 'rosa').text, /Primer pago a esta llave · ≥80% del saldo\. ¿Alguien/);
});

test('a paused payment cannot be confirmed without an answer', () => {
  const { state, payment } = paused();
  const before = money(state);
  confirmPayment(state, payment.id);
  assert.equal(payment.status, 'paused');
  assert.deepEqual(money(state), before);
});

test('Yes holds the payment, moves nothing and tells the trusted contact', () => {
  const { state, payment } = paused();
  const before = money(state);
  answerPause(state, payment.id, 'yes');
  assert.equal(payment.status, 'held');
  assert.equal(payment.heldAt, NIGHT);
  assert.deepEqual(steps(payment), STOPPED);
  assert.deepEqual(money(state), before);
  assert.deepEqual(labels(last(state, 'rosa')), ['Llamar a Andrés', 'Cancelar pago']);
  assert.equal(
    last(state, 'andres').text,
    'Retuvimos un pago de Rosa de $880.000 que parece una estafa. Llama a Rosa.',
  );
});

test('No asks for a confirmation, which then completes the payment', () => {
  const { state, payment } = paused();
  answerPause(state, payment.id, 'no');
  assert.equal(payment.status, 'awaiting-confirm');
  assert.deepEqual(steps(payment), ['fx done', 'watchdog waiting']);
  assert.equal(last(state, 'rosa').text, '¿Seguro que quieres enviarlo?');
  assert.deepEqual(labels(last(state, 'rosa')), ['Confirmar', 'Cancelar']);
  assert.equal(state.users.rosa.balances.COP, 880_000);
  confirmPayment(state, payment.id);
  assert.deepEqual(steps(payment), ALL_DONE);
  assert.equal(payment.trace.reduce((sum, t) => sum + t.ms, 0), 740);
  assert.equal(state.users.rosa.balances.COP, 0);
  assert.equal(state.users.mule1.balances.COP, 880_000);
});

test('a text that describes impersonation holds the payment and keeps the judgment', () => {
  const { state, payment } = paused();
  answerPauseText(state, payment.id, SCAM_PHRASE);
  assert.equal(payment.status, 'held');
  assert.equal(payment.heldAt, NIGHT);
  assert.equal(payment.pause?.decision, 'hold');
  assert.equal(payment.pause?.text, SCAM_PHRASE);
  assert.equal(payment.pause?.judgments?.impersonation, 0.94);
  assert.equal(last(state, 'rosa').jevLabel, true);
  assert.deepEqual(
    state.chats.rosa.slice(-2).map((m) => [m.from, m.from === 'user' ? m.text : '']),
    [['user', SCAM_PHRASE], ['belo', '']],
  );
});

test('a harmless text hands the decision back, with the simulated label', () => {
  const { state, payment } = paused();
  answerPauseText(state, payment.id, 'Es un regalo de cumpleaños');
  assert.equal(payment.status, 'awaiting-confirm');
  assert.equal(payment.pause?.decision, 'confirm');
  assert.equal(last(state, 'rosa').jevLabel, true);
  assert.equal(state.users.rosa.balances.COP, 880_000);
});

test('an unmatched text keeps the pause and shows the buttons and the text box again', () => {
  const { state, payment } = paused();
  answerPauseText(state, payment.id, 'hola cómo estás');
  assert.equal(payment.status, 'paused');
  assert.equal(payment.pause?.decision, 'buttons');
  assert.equal(payment.pause?.judgments, null);
  const message = last(state, 'rosa');
  assert.deepEqual(labels(message), ['Sí', 'No', 'Llamar a Andrés']);
  assert.deepEqual(message.expectsText, { type: 'pause-text', paymentId: payment.id });
  assert.equal(message.jevLabel, false);
});

test('a held payment cannot be confirmed or reopened', () => {
  const { state, payment } = paused();
  answerPause(state, payment.id, 'yes');
  const before = money(state);
  const messages = state.chats.rosa.length;
  answerPauseText(state, payment.id, 'hola cómo estás');
  answerPauseText(state, payment.id, 'Es un regalo');
  answerPause(state, payment.id, 'no');
  confirmPayment(state, payment.id);
  assert.equal(payment.status, 'held');
  assert.deepEqual(money(state), before);
  assert.equal(state.chats.rosa.length, messages);
});

test('pause answers do nothing outside a pause', () => {
  const state = registeredRosa();
  const waiting = send(state, notice());
  const cancelled = send(state, notice());
  cancelPayment(state, cancelled.id);
  const completed = state.payments[0];
  const before = structuredClone(state);
  for (const { id } of [waiting, cancelled, completed]) {
    answerPause(state, id, 'yes');
    answerPauseText(state, id, SCAM_PHRASE);
  }
  assert.deepEqual(state, before);
});

test('a held payment can be cancelled', () => {
  const { state, payment } = paused();
  answerPause(state, payment.id, 'yes');
  cancelPayment(state, payment.id);
  assert.equal(payment.status, 'cancelled');
  assert.equal(payment.heldAt, NIGHT);
  assert.equal(state.users.rosa.balances.COP, 880_000);
});

test('completed and pending-claim payments cannot be cancelled', () => {
  const state = registeredRosa();
  const [completed, pending] = state.payments;
  pending.status = 'pending-claim';
  cancelPayment(state, completed.id);
  cancelPayment(state, pending.id);
  assert.equal(completed.status, 'completed');
  assert.equal(pending.status, 'pending-claim');
});

test('after a hold, the same sender and key start held, even after cancelling', () => {
  const { state, payment } = paused();
  answerPause(state, payment.id, 'yes');
  cancelPayment(state, payment.id);
  const messages = state.chats.andres.length;
  // A tiny amount that the rules alone would only notice.
  const again = send(state, cop(1_000));
  assert.notEqual(again.watchdog.level, 'hold');
  assert.equal(again.status, 'held');
  assert.equal(again.heldAt, NIGHT);
  assert.deepEqual(steps(again), STOPPED);
  assert.match(last(state, 'rosa').text, /ya retuvimos/i);
  assert.equal(state.chats.andres.length, messages + 1);
  // Another key and another sender are not affected.
  assert.notEqual(send(state, notice()).status, 'held');
  assert.notEqual(
    send(state, { fromUserId: 'andres', toKey: '@seguridad.belo', amount: { currency: 'USDC', minor: 1_000 } }).status,
    'held',
  );
});

test('confirming a waiting payment holds it when the same key was held meanwhile', () => {
  const state = registeredRosa();
  const waiting = send(state, cop(150_000, '@seguridad.belo'));
  waiting.status = 'awaiting-confirm'; // as left by a "No" to the pause question
  const other = send(state, cop(880_000));
  answerPause(state, other.id, 'yes');
  assert.equal(other.status, 'held');
  const before = money(state);
  const messages = state.chats.andres.length;
  confirmPayment(state, waiting.id);
  assert.equal(waiting.status, 'held');
  assert.equal(waiting.heldAt, NIGHT);
  assert.deepEqual(steps(waiting), STOPPED);
  assert.deepEqual(money(state), before);
  assert.match(last(state, 'rosa').text, /ya retuvimos/i);
  assert.equal(state.chats.andres.length, messages + 1);
});

test('a hold on another key or sender does not hold a waiting payment', () => {
  const state = registeredRosa();
  const waiting = send(state, notice());
  const elsewhere = send(state, cop(880_000));
  answerPause(state, elsewhere.id, 'yes');
  Object.assign(state.payments[0], { toKey: waiting.toKey, heldAt: NIGHT }); // Andrés, same key
  confirmPayment(state, waiting.id);
  assert.equal(waiting.status, 'completed');
});

test('a hold without a trusted contact offers a simulated call to Belo', () => {
  const state = registeredRosa();
  state.keys['@seguridad.belo'].reportStatus = 'confirmed';
  const payment = send(state, { fromUserId: 'andres', toKey: '@seguridad.belo', amount: { currency: 'USDC', minor: 1_000 } });
  assert.equal(payment.status, 'held');
  const message = last(state, 'andres');
  assert.deepEqual(labels(message), ['Llamar a Belo', 'Cancelar pago']);
  const [call] = message.buttons;
  const before = money(state);
  dispatch(state, { ...call.action, id: 'belo', messageId: message.id });
  assert.equal(last(state, 'andres').text, 'Llamando a Belo… (simulado)');
  assert.equal(message.answered, false);
  assert.equal(payment.status, 'held');
  assert.deepEqual(money(state), before);
  assert.throws(() => dispatch(state, { id: 'x', type: 'call-belo', userId: '__proto__' }), /unknown user/);
});

test('an open pause stops another send to the same key', () => {
  const { state, payment } = paused();
  const before = { money: money(state), payments: state.payments.length };
  assert.equal(sendPayment(state, cop(1_000)), null);
  assert.deepEqual({ money: money(state), payments: state.payments.length }, before);
  assert.match(last(state, 'rosa').text, /^No enviamos nada\. Primero responde/);
  // Another key and another sender are not affected.
  assert.ok(sendPayment(state, notice()));
  assert.ok(sendPayment(state, { fromUserId: 'andres', toKey: '@seguridad.belo', amount: { currency: 'USDC', minor: 1_000 } }));
  answerPause(state, payment.id, 'no');
  assert.ok(sendPayment(state, cop(1_000)));
});

test('a waiting payment cannot run while another to the same key is paused', () => {
  const state = registeredRosa();
  const waiting = send(state, cop(150_000));
  waiting.status = 'awaiting-confirm'; // as left by a "No" to the pause question
  const open = send(state, cop(880_000));
  assert.equal(open.status, 'paused');
  const before = money(state);
  confirmPayment(state, waiting.id);
  assert.equal(waiting.status, 'awaiting-confirm');
  assert.deepEqual(money(state), before);
  assert.match(last(state, 'rosa').text, /Primero responde/);
  assert.deepEqual(labels(last(state, 'rosa')), ['Confirmar', 'Cancelar']);
  answerPause(state, open.id, 'no');
  confirmPayment(state, waiting.id);
  assert.equal(waiting.status, 'completed');
});

test('cancelling an unanswered pause locks the key for that sender', () => {
  const { state, payment } = paused();
  answerPauseText(state, payment.id, 'hola cómo estás'); // not understood: still unanswered
  cancelPayment(state, payment.id);
  assert.equal(payment.status, 'cancelled');
  assert.equal(payment.abandonedPauseAt, NIGHT);
  assert.match(last(state, 'rosa').text, /No salió nada.*no enviaremos más a esta cuenta/);
  state.now = MORNING;
  const before = { money: money(state), payments: state.payments.length };
  assert.equal(sendPayment(state, cop(1_000)), null);
  assert.deepEqual({ money: money(state), payments: state.payments.length }, before);
  assert.match(last(state, 'rosa').text, /^No enviamos nada\..*bloqueada/);
  // Another key and another sender are not affected.
  assert.ok(sendPayment(state, notice()));
  assert.ok(sendPayment(state, { fromUserId: 'andres', toKey: '@seguridad.belo', amount: { currency: 'USDC', minor: 1_000 } }));
});

test('cancelling after answering the pause does not lock the key', () => {
  const { state, payment } = paused();
  answerPause(state, payment.id, 'no');
  cancelPayment(state, payment.id);
  assert.equal(payment.abandonedPauseAt, null);
  assert.equal(last(state, 'rosa').text, 'Cancelamos el pago. No salió nada de tu plata.');
  assert.ok(sendPayment(state, cop(1_000)));
});

test('a waiting payment to a locked key is cancelled instead of run', () => {
  const state = registeredRosa();
  const waiting = send(state, cop(150_000));
  waiting.status = 'awaiting-confirm'; // as left by a "No" to the pause question
  const dropped = send(state, cop(880_000));
  cancelPayment(state, dropped.id);
  const before = money(state);
  confirmPayment(state, waiting.id);
  assert.equal(waiting.status, 'cancelled');
  assert.deepEqual(money(state), before);
  assert.match(last(state, 'rosa').text, /^No enviamos nada\..*bloqueada/);
});

test('a key confirmed by compliance holds the first payment', () => {
  const state = registeredRosa();
  state.keys['@seguridad.belo'].reportStatus = 'confirmed';
  const payment = send(state, cop(1_000));
  assert.equal(payment.watchdog.level, 'hold');
  assert.equal(payment.status, 'held');
  assert.equal(payment.heldAt, NIGHT);
  assert.deepEqual(steps(payment), STOPPED);
});

test('invalid payments are explained and change nothing else', () => {
  const state = registeredRosa();
  Object.assign(state.users.mule1, { registered: false, balances: { USDC: 0, COP: 5_000 } });
  const before = { money: money(state), payments: state.payments.length };
  const intents: PaymentIntent[] = [
    ...[0, -1, 1.5, 880_001].map((minor) => cop(minor)),
    ...['@nadie.demo', '__proto__', 'constructor'].map((key) => cop(1_000, key)),
    { ...cop(1_000), fromUserId: 'mule1' },
  ];
  for (const intent of intents) {
    const messages = state.chats[intent.fromUserId].length;
    assert.equal(sendPayment(state, intent), null, JSON.stringify(intent));
    assert.equal(state.chats[intent.fromUserId].length, messages + 1);
  }
  assert.deepEqual({ money: money(state), payments: state.payments.length }, before);
});

test('unknown users and payments throw', () => {
  const state = registeredRosa();
  for (const fromUserId of ['nobody', '__proto__', 'constructor']) {
    assert.throws(() => sendPayment(state, { ...cop(1_000), fromUserId }), /unknown user/);
    assert.throws(() => callContact(state, fromUserId), /unknown user/);
  }
  for (const act of [confirmPayment, cancelPayment]) {
    assert.throws(() => act(state, 'pay-999'), /unknown payment/);
  }
  assert.throws(() => answerPause(state, 'pay-999', 'yes'), /unknown payment/);
  assert.throws(() => answerPauseText(state, 'pay-999', 'hola'), /unknown payment/);
});

test('calling the contact tells both sides', () => {
  const state = registeredRosa();
  callContact(state, 'rosa');
  assert.equal(last(state, 'rosa').text, 'Llamando a Andrés… (simulado)');
  assert.equal(last(state, 'andres').text, 'Rosa te está llamando.');
  const before = structuredClone(state);
  callContact(state, 'andres'); // Andrés has no trusted contact.
  assert.deepEqual(state, before);
});

test('calling from the pause message leaves the question open', () => {
  const { state, payment } = paused();
  const messageId = last(state, 'rosa').id;
  dispatch(state, { id: 'call', type: 'call-contact', userId: 'rosa', messageId });
  dispatch(state, { id: 'yes', type: 'pause-answer', paymentId: payment.id, answer: 'yes', messageId });
  assert.equal(payment.status, 'held');
});

test('a button left over from before a reset cannot confirm a newer payment', () => {
  const intent = (minor: number) => ({
    type: 'send', fromUserId: 'andres', toKey: '@seguridad.belo', amount: { currency: 'USDC', minor },
  }) as const;
  let state = dispatch(seedState(), { id: 'old-send', ...intent(1_000) });
  const stale = last(state, 'andres');
  const [confirm] = stale.buttons;
  assert.equal(confirm.action.type, 'confirm-payment');
  state = dispatch(state, { id: 'reset', type: 'reset' });
  state = dispatch(state, { id: 'new-send', ...intent(90_000) });
  const before = money(state);
  assert.equal(state.payments.at(-1)?.status, 'awaiting-confirm');
  assert.throws(
    () => dispatch(state, { ...confirm.action, id: 'stale-click', messageId: stale.id }),
    /unknown message/,
  );
  assert.deepEqual(money(state), before);
  assert.equal(state.payments.at(-1)?.status, 'awaiting-confirm');
});

test('a payment too small to be worth one cent is rejected and keeps the money', () => {
  const state = registeredRosa();
  const before = { money: money(state), payments: state.payments.length };
  assert.equal(sendPayment(state, cop(34, '@andres.demo')), null);
  assert.deepEqual({ money: money(state), payments: state.payments.length }, before);
  assert.match(last(state, 'rosa').text, /^No enviamos nada\./);
});

test('the notice to the trusted contact carries the label when a judgment caused the hold', () => {
  const judged = paused();
  answerPauseText(judged.state, judged.payment.id, SCAM_PHRASE);
  assert.equal(last(judged.state, 'andres').jevLabel, true);
  const clicked = paused();
  answerPause(clicked.state, clicked.payment.id, 'yes');
  assert.equal(last(clicked.state, 'andres').jevLabel, false);
});

test('the same send action twice creates one payment', () => {
  const state = registeredRosa();
  state.now = MORNING;
  const count = state.payments.length;
  const action = { id: 'once', type: 'send', ...toMother } as const;
  dispatch(state, action);
  dispatch(state, action);
  assert.equal(state.payments.length, count + 1);
  assert.equal(state.users.andres.balances.USDC, 122_000);
  assert.deepEqual(Object.keys(state.payments.at(-1) ?? {}).includes('type'), false);
});

test('every payment action reaches the domain through dispatch', () => {
  const state = registeredRosa();
  dispatch(state, { id: '1', type: 'send', ...cop(880_000) });
  const payment = state.payments.at(-1);
  assert.ok(payment);
  const paymentId = payment.id;
  dispatch(state, { id: '2', type: 'pause-text', paymentId, text: 'hola' });
  assert.equal(payment.pause?.decision, 'buttons');
  dispatch(state, { id: '3', type: 'pause-answer', paymentId, answer: 'no' });
  dispatch(state, { id: '4', type: 'confirm-payment', paymentId });
  assert.equal(payment.status, 'completed');
  dispatch(state, { id: '5', type: 'send', ...cop(0) });
  state.users.rosa.balances.COP = 200_000;
  dispatch(state, { id: '6', type: 'send', ...cop(150_000, '@ofertas.tienda') });
  const second = state.payments.at(-1);
  assert.ok(second);
  dispatch(state, { id: '7', type: 'cancel-payment', paymentId: second.id });
  assert.equal(second.status, 'cancelled');
});
