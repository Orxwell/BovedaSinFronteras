// Moves fictitious money. Rules and the pause policy decide when to stop a payment; only
// `execute` changes balances, and only for an allowed or a confirmed payment (ADR-001).
import { nextId, pushMessage } from './chat.ts';
import { createClaim } from './claims.ts';
import { REASON_COPY } from './copy.ts';
import { judgePauseAnswer } from './jev.ts';
import { copToUsdc, formatMoney, isValidMinor, usdcToCop } from './money.ts';
import type { Currency, Money } from './money.ts';
import { decideAfterPause } from './policy.ts';
import type {
  ChatButton, DemoState, Key, Payment, PaymentIntent, PaymentStepId, PauseDecision, TraceStep,
  User, UserId,
} from './types.ts';
import { evaluate } from './watchdog.ts';
import type { WatchdogContext } from './watchdog.ts';

/** Run order and simulated duration of each step: 740 ms in total (ADR-001). */
export const PAYMENT_STEPS: readonly { id: PaymentStepId; ms: number }[] = [
  { id: 'fx', ms: 40 },
  { id: 'watchdog', ms: 120 },
  { id: 'aml', ms: 80 },
  { id: 'debit', ms: 300 },
  { id: 'credit', ms: 200 },
];

/** Every step before `last` is done; `last` has the given status. */
export function traceUpTo(last: PaymentStepId, status: TraceStep['status']): TraceStep[] {
  const end = PAYMENT_STEPS.findIndex((s) => s.id === last);
  return PAYMENT_STEPS.slice(0, end + 1)
    .map(({ id, ms }) => ({ step: id, ms, status: id === last ? status : 'done' }));
}

export function getUser(state: DemoState, userId: UserId): User {
  if (!Object.hasOwn(state.users, userId)) throw new Error(`unknown user: ${userId}`);
  return state.users[userId];
}

const findKey = (state: DemoState, key: string): Key | undefined =>
  Object.hasOwn(state.keys, key) ? state.keys[key] : undefined;

export function getKey(state: DemoState, name: string): Key {
  const key = findKey(state, name);
  if (!key) throw new Error(`unknown key: ${name}`);
  return key;
}

export function getPayment(state: DemoState, paymentId: string): Payment {
  const payment = state.payments.find((p) => p.id === paymentId);
  if (!payment) throw new Error(`unknown payment: ${paymentId}`);
  return payment;
}

// After a hold, the same sender and key stay held until the demo is reset (ADR-001).
const heldBefore = (state: DemoState, fromUserId: UserId, toKey: string): boolean =>
  state.payments.some((p) => p.fromUserId === fromUserId && p.toKey === toKey && p.heldAt !== null);
const HELD_AGAIN = 'Ya retuvimos un pago a esta cuenta, así que este también queda retenido.';

// An unanswered pause stops anything else from this sender to the same key.
const hasOpenPause = (state: DemoState, fromUserId: UserId, toKey: string): boolean =>
  state.payments.some((p) => p.fromUserId === fromUserId && p.toKey === toKey && p.status === 'paused');
const ANSWER_FIRST = 'Primero responde la pregunta sobre tu pago anterior a esta cuenta.';

// A pause cancelled without an answer locks the key until the demo is reset.
const isLocked = (state: DemoState, fromUserId: UserId, toKey: string): boolean => state.payments.some(
  (p) => p.fromUserId === fromUserId && p.toKey === toKey && p.abandonedPauseAt !== null,
);
const LOCKED = 'Cancelaste un pago a esta cuenta sin responder la pregunta, así que quedó bloqueada.';

const trustedContact = (state: DemoState, user: User): User | null =>
  user.trustedContactId === null ? null : getUser(state, user.trustedContactId);

function callButtons(state: DemoState, user: User): ChatButton[] {
  const contact = trustedContact(state, user);
  return contact
    ? [{ label: `Llamar a ${contact.name}`, action: { type: 'call-contact', userId: user.id } }]
    : [];
}

/** The heaviest reasons of a payment, worded for the person's level. */
function reasonText(user: User, payment: Payment, count: number): string {
  const level = user.level ?? 'simple';
  const lines = payment.watchdog.reasons
    .toSorted((a, b) => b.weight - a.weight)
    .slice(0, count)
    .map(({ id }) => REASON_COPY[id][level]);
  return level === 'simple' ? lines.join(' ') : `${lines.join(' · ')}.`;
}

export function hourIn(timeZone: string, at: number): number {
  return Number(new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', hourCycle: 'h23' }).format(at));
}

export function buildWatchdogContext(state: DemoState, intent: PaymentIntent): WatchdogContext {
  const user = getUser(state, intent.fromUserId);
  const key = getKey(state, intent.toKey);
  const sent = state.payments.filter((p) => p.fromUserId === user.id);
  const completed = sent.filter(
    (p) => p.status === 'completed' && p.amount.currency === intent.amount.currency,
  );
  return {
    now: state.now,
    hourLocal: hourIn(user.timeZone, state.now),
    balanceMinor: user.balances[intent.amount.currency],
    isFirstPaymentToKey: !sent.some(
      (p) => p.toKey === key.key && (p.status === 'completed' || p.status === 'pending-claim'),
    ),
    historyMinor: completed.map((p) => p.amount.minor),
    recentOutgoingAt: completed.map((p) => p.createdAt),
    keyRegisteredAt: key.registeredAt,
    keyReportStatus: key.reportStatus,
    device: user.device,
    credentialResetAt: user.credentialResetAt,
  };
}

export function convert(amount: Money, to: Currency): Money {
  if (amount.currency === to) return { ...amount };
  return to === 'COP' ? usdcToCop(amount) : copToUsdc(amount);
}

function execute(state: DemoState, payment: Payment): void {
  const sender = getUser(state, payment.fromUserId);
  const key = getKey(state, payment.toKey);
  const { currency, minor } = payment.amount;
  // Checked again here: the balance can change while a payment waits.
  if (minor > sender.balances[currency]) {
    payment.status = 'cancelled';
    pushMessage(state, sender.id, { text: 'Ya no tienes saldo suficiente. Cancelamos el pago.' });
    return;
  }
  // A phone without an account: the money leaves the sender and waits to be claimed.
  if (key.ownerId === null) {
    sender.balances[currency] -= minor;
    payment.status = 'pending-claim';
    payment.trace = traceUpTo('credit', 'waiting');
    createClaim(state, payment);
    return;
  }
  const recipient = getUser(state, key.ownerId);
  const credited = convert(payment.amount, recipient.homeCurrency);
  sender.balances[currency] -= minor;
  recipient.balances[credited.currency] += credited.minor;
  payment.credited = credited;
  payment.status = 'completed';
  payment.trace = traceUpTo('credit', 'done');
  pushMessage(state, sender.id, {
    text: `Enviaste ${formatMoney(payment.amount)} a "${key.holderMasked}".`,
  });
  pushMessage(state, recipient.id, { text: `Recibiste ${formatMoney(credited)} de ${sender.name}.` });
}

function awaitConfirmation(
  state: DemoState, payment: Payment, text: string, confirmLabel: string, jevLabel = false,
): void {
  payment.status = 'awaiting-confirm';
  payment.trace = traceUpTo('watchdog', 'waiting');
  pushMessage(state, payment.fromUserId, {
    text,
    jevLabel,
    buttons: [
      { label: confirmLabel, action: { type: 'confirm-payment', paymentId: payment.id } },
      { label: 'Cancelar', action: { type: 'cancel-payment', paymentId: payment.id } },
    ],
  });
}

function pause(state: DemoState, payment: Payment, text: string): void {
  const sender = getUser(state, payment.fromUserId);
  const paymentId = payment.id;
  payment.status = 'paused';
  payment.trace = traceUpTo('watchdog', 'stopped');
  pushMessage(state, sender.id, {
    text,
    buttons: [
      { label: 'Sí', action: { type: 'pause-answer', paymentId, answer: 'yes' } },
      { label: 'No', action: { type: 'pause-answer', paymentId, answer: 'no' } },
      ...callButtons(state, sender),
    ],
    expectsText: { type: 'pause-text', paymentId },
  });
}

/** A hold moves no money and cannot be undone; the person can only cancel or ask for help. */
function hold(state: DemoState, payment: Payment, { lead, jevLabel = false }: {
  lead?: string; jevLabel?: boolean;
} = {}): void {
  const sender = getUser(state, payment.fromUserId);
  const amount = formatMoney(payment.amount);
  const intro = lead ?? `Retuvimos tu pago de ${amount} a "${getKey(state, payment.toKey).holderMasked}".`;
  payment.status = 'held';
  payment.heldAt = state.now;
  payment.trace = traceUpTo('watchdog', 'stopped');
  const contact = trustedContact(state, sender);
  // Without a trusted contact the person can still ask Belo for help (spec §6.5).
  const help: ChatButton[] = contact
    ? callButtons(state, sender)
    : [{ label: 'Llamar a Belo', action: { type: 'call-belo', userId: sender.id } }];
  pushMessage(state, sender.id, {
    text: `${intro} No salió nada de tu plata.`,
    jevLabel,
    buttons: [
      ...help,
      { label: 'Cancelar pago', action: { type: 'cancel-payment', paymentId: payment.id } },
    ],
  });
  if (contact) {
    pushMessage(state, contact.id, {
      text: `Retuvimos un pago de ${sender.name} de ${amount} que parece una estafa. Llama a ${sender.name}.`,
      jevLabel,
    });
  }
}

/** Returns null when the payment is rejected: the person is told why and nothing else changes. */
export function sendPayment(state: DemoState, intent: PaymentIntent): Payment | null {
  const { fromUserId, toKey, amount } = intent;
  const sender = getUser(state, fromUserId);
  const key = findKey(state, toKey);
  const rejected = (reason: string): null => {
    pushMessage(state, fromUserId, { text: `No enviamos nada. ${reason}` });
    return null;
  };
  if (!sender.registered) return rejected('Primero tienes que registrarte.');
  if (!isValidMinor(amount.currency, amount.minor)) return rejected('El monto no es válido.');
  if (!key) return rejected('No encontramos esa llave.');
  if (amount.minor > sender.balances[amount.currency]) return rejected('No tienes saldo suficiente.');
  const owner = key.ownerId === null ? null : getUser(state, key.ownerId);
  // After a hold the new payment is born held instead, which also moves nothing.
  if (!heldBefore(state, fromUserId, toKey)) {
    if (isLocked(state, fromUserId, toKey)) return rejected(LOCKED);
    if (hasOpenPause(state, fromUserId, toKey)) return rejected(ANSWER_FIRST);
  }
  // Rounding down must never take money that arrives as nothing.
  if (owner && convert(amount, owner.homeCurrency).minor === 0) return rejected('El monto es demasiado pequeño.');

  const watchdog = evaluate(intent, buildWatchdogContext(state, intent));
  const payment: Payment = {
    // A reset restarts the sequence: the random part stops an old button from acting on a new payment.
    id: `${nextId(state, 'pay')}-${crypto.randomUUID()}`, fromUserId, toKey, amount: { ...amount }, credited: null,
    status: 'awaiting-confirm', watchdog, trace: [], createdAt: state.now, pause: null, heldAt: null,
    abandonedPauseAt: null,
  };
  state.payments.push(payment);

  if (heldBefore(state, fromUserId, toKey)) {
    hold(state, payment, { lead: HELD_AGAIN });
  } else if (watchdog.level === 'hold') {
    hold(state, payment);
  } else if (watchdog.level === 'pause') {
    pause(state, payment, `Un momento, ${sender.name}. Vas a mandar ${formatMoney(amount)} a "${key.holderMasked}". `
      + `${reasonText(sender, payment, 2)} ¿Alguien te está pidiendo este pago por teléfono ahora mismo?`);
  } else if (watchdog.level === 'notice') {
    awaitConfirmation(state, payment, `${reasonText(sender, payment, 1)} ¿Quieres continuar?`, 'Continuar');
  } else {
    execute(state, payment);
  }
  return payment;
}

/** Only a payment waiting for confirmation can run: a pause must be answered first. */
export function confirmPayment(state: DemoState, paymentId: string): void {
  const payment = getPayment(state, paymentId);
  if (payment.status !== 'awaiting-confirm') return;
  // Another payment to this key may have been held while this one waited.
  const { fromUserId, toKey } = payment;
  if (heldBefore(state, fromUserId, toKey)) hold(state, payment, { lead: HELD_AGAIN });
  else if (isLocked(state, fromUserId, toKey)) {
    payment.status = 'cancelled';
    pushMessage(state, fromUserId, { text: `No enviamos nada. ${LOCKED}` });
  } else if (hasOpenPause(state, fromUserId, toKey)) {
    awaitConfirmation(state, payment, `No enviamos todavía. ${ANSWER_FIRST}`, 'Confirmar');
  } else execute(state, payment);
}

export function cancelPayment(state: DemoState, paymentId: string): void {
  const payment = getPayment(state, paymentId);
  const { status } = payment;
  if (status !== 'awaiting-confirm' && status !== 'paused' && status !== 'held') return;
  payment.status = 'cancelled';
  let text = 'Cancelamos el pago. No salió nada de tu plata.';
  if (status === 'paused') {
    payment.abandonedPauseAt = state.now;
    text += ' Por tu seguridad, no enviaremos más a esta cuenta.';
  }
  pushMessage(state, payment.fromUserId, { text });
}

function applyDecision(state: DemoState, payment: Payment, decision: PauseDecision, jevLabel = false): void {
  if (decision === 'hold') hold(state, payment, { jevLabel });
  else if (decision === 'confirm') {
    awaitConfirmation(state, payment, '¿Seguro que quieres enviarlo?', 'Confirmar', jevLabel);
  } else {
    pause(state, payment, 'No te entendí bien. ¿Alguien te está pidiendo este pago por teléfono?');
  }
}

export function answerPause(state: DemoState, paymentId: string, answer: 'yes' | 'no'): void {
  const payment = getPayment(state, paymentId);
  if (payment.status !== 'paused') return;
  applyDecision(state, payment, decideAfterPause({ kind: 'button', answer }));
}

export function answerPauseText(state: DemoState, paymentId: string, text: string): void {
  const payment = getPayment(state, paymentId);
  if (payment.status !== 'paused') return;
  pushMessage(state, payment.fromUserId, { from: 'user', text });
  const judged = judgePauseAnswer(text, {
    amount: payment.amount,
    toKeyMasked: getKey(state, payment.toKey).holderMasked,
  });
  const decision = decideAfterPause({ kind: 'text', judgments: judged.judgments });
  payment.pause = { text, ...judged, decision };
  applyDecision(state, payment, decision, judged.judgments !== null);
}

export function callContact(state: DemoState, userId: UserId): void {
  const user = getUser(state, userId);
  const contact = trustedContact(state, user);
  if (!contact) return;
  pushMessage(state, user.id, { text: `Llamando a ${contact.name}… (simulado)` });
  pushMessage(state, contact.id, { text: `${user.name} te está llamando.` });
}

export function callBelo(state: DemoState, userId: UserId): void {
  pushMessage(state, getUser(state, userId).id, { text: 'Llamando a Belo… (simulado)' });
}
