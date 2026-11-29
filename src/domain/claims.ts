// A payment to a phone without an account waits here until the code sent to that phone comes
// back. The sender is already debited; only the right code credits, and only once.
import { nextId, pushMessage } from './chat.ts';
import { copToUsdc, formatMoney, usdcToCop } from './money.ts';
import type { Currency, Money } from './money.ts';
import { convert, getKey, getPayment, getUser, traceUpTo } from './payments.ts';
import type { ChatMessage, DemoState, Payment, PendingClaim, User, UserId } from './types.ts';

/** Fixed and fictitious: the SMS that carries it is simulated. */
export const CLAIM_OTP = '4821';

// ponytail: the demo has a single phone without an account; a product would look the number up.
const PHONE_USERS: Record<string, UserId> = { 'tel:rosa.demo': 'rosa' };

const DIGITAL_DOLLAR =
  'USDC es un dólar digital: 1 USDC vale 1 dólar, y en pesos puede valer más o menos según el día.';

function getClaim(state: DemoState, claimId: string): PendingClaim {
  const claim = state.claims.find((c) => c.id === claimId);
  if (!claim) throw new Error(`unknown claim: ${claimId}`);
  return claim;
}

const claimant = (state: DemoState, claim: PendingClaim) => getUser(state, PHONE_USERS[claim.toKey]);

/** Who a payment is waiting for, or null when it has no claim. */
export function claimantOf(state: DemoState, paymentId: string): User | null {
  const claim = state.claims.find((c) => c.paymentId === paymentId);
  return claim ? claimant(state, claim) : null;
}

const senderOf = (state: DemoState, claim: PendingClaim) =>
  getUser(state, getPayment(state, claim.paymentId).fromUserId);

const codeInput = (claim: PendingClaim): Pick<ChatMessage, 'buttons' | 'expectsText'> => ({
  buttons: [{
    label: `Usar el código ${claim.otp}`,
    action: { type: 'verify-claim', claimId: claim.id, otp: claim.otp },
  }],
  expectsText: { type: 'verify-claim', claimId: claim.id },
});

export function createClaim(state: DemoState, payment: Payment): PendingClaim {
  const claim: PendingClaim = {
    // Random for the same reason as payment ids: a reset restarts the sequence.
    id: `${nextId(state, 'claim')}-${crypto.randomUUID()}`, paymentId: payment.id, toKey: payment.toKey,
    amount: { ...payment.amount }, otp: CLAIM_OTP, claimed: false, stage: 'link-sent',
  };
  state.claims.push(claim);
  pushMessage(state, payment.fromUserId, {
    text: 'Le avisamos a Mamá. La plata la espera hasta que la reclame.',
  });
  pushMessage(state, claimant(state, claim).id, {
    from: 'external',
    text: `WhatsApp · ${senderOf(state, claim).name} te envió plata con Belo. Recíbela aquí:`,
    card: { kind: 'whatsapp-link', claimId: claim.id },
    buttons: [{ label: 'Abrir link', action: { type: 'open-claim', claimId: claim.id } }],
  });
  return claim;
}

export function openClaim(state: DemoState, claimId: string): void {
  const claim = getClaim(state, claimId);
  if (claim.claimed || claim.stage !== 'link-sent') return;
  claim.stage = 'asked-level';
  const { id: userId, name } = claimant(state, claim);
  pushMessage(state, userId, {
    text: `¡Hola, ${name}! ${senderOf(state, claim).name} te mandó plata con Belo.`,
  });
  pushMessage(state, userId, {
    text: '¿Has usado antes una app de banco?',
    buttons: [
      { label: 'Sí', action: { type: 'set-level', userId, level: 'compact' } },
      { label: 'No', action: { type: 'set-level', userId, level: 'simple' } },
    ],
  });
}

/** Once the level is chosen, an opened claim goes on to the one-time code. */
export function resumeClaim(state: DemoState, userId: UserId): void {
  const claim = state.claims.find(
    (c) => !c.claimed && c.stage === 'asked-level' && claimant(state, c).id === userId,
  );
  if (!claim) return;
  claim.stage = 'code-sent';
  pushMessage(state, userId, {
    text: 'Para recibirla, confirma que este celular es tuyo. Te mandamos un código.',
  });
  pushMessage(state, userId, {
    from: 'external',
    text: `Belo: tu código es ${claim.otp}. No lo compartas con nadie.`,
    card: { kind: 'sms-code', code: claim.otp },
    ...codeInput(claim),
  });
}

export function verifyClaim(state: DemoState, claimId: string, otp: string): void {
  const claim = getClaim(state, claimId);
  if (claim.claimed || claim.stage !== 'code-sent') return;
  const user = claimant(state, claim);
  if (otp.trim() !== claim.otp) {
    pushMessage(state, user.id, { text: 'Ese código no coincide. Revisa el SMS.', ...codeInput(claim) });
    return;
  }
  const payment = getPayment(state, claim.paymentId);
  const sender = senderOf(state, claim);
  const key = getKey(state, claim.toKey);
  const credited = convert(claim.amount, user.homeCurrency);
  claim.claimed = true;
  user.registered = true;
  if (key.ownerId === null) Object.assign(key, { ownerId: user.id, registeredAt: state.now });
  user.balances[credited.currency] += credited.minor;
  payment.credited = credited;
  payment.status = 'completed';
  payment.trace = traceUpTo('credit', 'done');
  pushMessage(state, user.id, {
    text: `¡Listo! Recibiste ${formatMoney(credited)} de ${sender.name}. ¿Dónde los quieres guardar?`,
    card: { kind: 'jars', userId: user.id },
    buttons: [
      { label: 'En pesos', action: { type: 'keep-in', userId: user.id, currency: 'COP' } },
      { label: 'En dólares (USDC)', action: { type: 'keep-in', userId: user.id, currency: 'USDC' } },
    ],
  });
  // The second send of the story is offered only while it has not gone out.
  const next: Money = { currency: 'USDC', minor: 2_000 };
  const alreadySent = state.payments.some(
    (p) => p.fromUserId === sender.id && p.toKey === key.key && p.amount.minor === next.minor,
  );
  pushMessage(state, sender.id, {
    text: `${user.name} recibió tu plata.`,
    buttons: alreadySent ? [] : [{
      label: 'Enviar 20 USDC',
      action: { type: 'send', fromUserId: sender.id, toKey: key.key, amount: next },
    }],
  });
}

export function keepIn(state: DemoState, userId: UserId, currency: Currency): void {
  const user = getUser(state, userId);
  let lead = 'Listo, tu plata queda como está.';
  if (currency === 'USDC') {
    const dollars = copToUsdc({ currency: 'COP', minor: user.balances.COP });
    // Only the pesos that make whole cents are converted; the rest stays in pesos.
    user.balances.COP -= usdcToCop(dollars).minor;
    user.balances.USDC += dollars.minor;
    if (dollars.minor > 0) lead = 'Listo, pasamos tus pesos a USDC.';
  }
  pushMessage(state, user.id, { text: `${lead} ${DIGITAL_DOLLAR}`, card: { kind: 'jars', userId: user.id } });
}

export function showJars(state: DemoState, userId: UserId): void {
  const user = getUser(state, userId);
  pushMessage(state, user.id, { text: 'Esta es tu plata.', card: { kind: 'jars', userId: user.id } });
}
