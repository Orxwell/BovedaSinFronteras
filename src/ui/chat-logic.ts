// The parts of the interface that can go wrong quietly, kept free of React so they can be tested.
import { usdcToCop } from '../domain/money.ts';
import type { Currency, Money } from '../domain/money.ts';
import type { ActionBody, ChatButton, ChatMessage, TextTarget, User } from '../domain/types.ts';

/** Where the person decides about a payment, no option may look like the recommended one. */
export function needsEvenWeight(buttons: ChatButton[]): boolean {
  return buttons.some(({ action }) => action.type === 'pause-answer' || action.type === 'confirm-payment');
}

// Report and advisor questions get their input with the pull requests that add those flows.
const hasInput = ({ answered, expectsText }: ChatMessage) =>
  !answered && (expectsText?.type === 'pause-text' || expectsText?.type === 'verify-claim');

/**
 * The newest open question that takes text. Not simply the last message: calling a contact adds
 * messages while the question stays open.
 */
export function openTextPrompt(messages: ChatMessage[]): ChatMessage | null {
  return messages.findLast(hasInput) ?? null;
}

export function textAction(target: TextTarget, text: string): ActionBody | null {
  const value = text.trim();
  if (value === '') return null;
  if (target.type === 'pause-text') return { type: 'pause-text', paymentId: target.paymentId, text: value };
  if (target.type === 'verify-claim') return { type: 'verify-claim', claimId: target.claimId, otp: value };
  return null;
}

export function hasUnseen(messages: ChatMessage[], seenId: string | undefined): boolean {
  const last = messages.at(-1);
  return last !== undefined && last.id !== seenId;
}

/**
 * Keeps one action in flight and drops polls that an action overtook, so the screen never goes
 * back in time. `state.seq` cannot order responses: a reset restarts it.
 */
export function createSyncGate() {
  let version = 0;
  let running = false;
  return {
    busy: () => running,
    /** Call before fetching; the result says whether the response may still be used. */
    startPoll() {
      const startedAt = version;
      const startedIdle = !running;
      return () => startedIdle && version === startedAt;
    },
    /** Returns the function that ends the action, or null while another one is running. */
    startAction() {
      if (running) return null;
      running = true;
      version += 1;
      return () => {
        running = false;
        version += 1;
      };
    },
  };
}

/** `crypto.randomUUID` only exists on HTTPS or localhost; the local backup is opened by IP. */
export function newActionId(): string {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(16)).join('-');
}

const CURRENCY_LABELS: Record<Currency, string> = { COP: 'Pesos', USDC: 'USDC' };

type BalanceRow = { label: string; amount: Money; equivalent: Money | null };

/** What the balance card shows: the home currency first, dollars also valued in pesos. */
export function balanceSummary({ balances, homeCurrency, savingsCop }: User): { rows: BalanceRow[]; totalCop: Money } {
  const order: Currency[] = homeCurrency === 'USDC' ? ['USDC', 'COP'] : ['COP', 'USDC'];
  const rows: BalanceRow[] = order.map((currency) => {
    const amount: Money = { currency, minor: balances[currency] };
    const equivalent = currency === 'USDC' && amount.minor > 0 ? usdcToCop(amount) : null;
    return { label: CURRENCY_LABELS[currency], amount, equivalent };
  });
  if (savingsCop > 0) rows.push({ label: 'Ahorro', amount: { currency: 'COP', minor: savingsCop }, equivalent: null });
  // Zero dollars have no equivalent, so what is left in dollar rows adds nothing.
  const total = rows.reduce((sum, { amount, equivalent }) =>
    sum + (amount.currency === 'COP' ? amount.minor : equivalent?.minor ?? 0), 0);
  return { rows, totalCop: { currency: 'COP', minor: total } };
}

/** Index of the first message that is still current: an open text question, or just the last one. */
export function currentFrom(messages: ChatMessage[]): number {
  const prompt = openTextPrompt(messages);
  return prompt ? messages.indexOf(prompt) : Math.max(messages.length - 1, 0);
}

/** The current message waits for an answer: buttons to tap or text to write. */
export function hasOpenDecision(messages: ChatMessage[]): boolean {
  const current = messages.at(currentFrom(messages));
  return current !== undefined && !current.answered && (current.buttons.length > 0 || current.expectsText !== null);
}

export function voiceErrorKind(error: string): 'blocked' | 'ignore' | 'retry' {
  if (error === 'not-allowed' || error === 'service-not-allowed') return 'blocked';
  return error === 'aborted' ? 'ignore' : 'retry';
}
