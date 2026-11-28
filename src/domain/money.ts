export type Currency = 'USD' | 'COP';

/** `minor` is an integer: cents for USD, whole pesos for COP. */
export type Money = { currency: Currency; minor: number };

/** Synthetic demo rate: pesos per dollar. */
export const FX_USD_COP = 4000;

const integerFormat = new Intl.NumberFormat('es-CO');

function assertCurrency(m: Money, expected: Currency): void {
  if (m.currency !== expected) throw new Error(`Expected ${expected}, got ${m.currency}`);
}

export function usdToCop(m: Money): Money {
  assertCurrency(m, 'USD');
  return { currency: 'COP', minor: (m.minor * FX_USD_COP) / 100 };
}

/** Rounds down to the cent. */
export function copToUsd(m: Money): Money {
  assertCurrency(m, 'COP');
  return { currency: 'USD', minor: Math.floor((m.minor * 100) / FX_USD_COP) };
}

// The symbol is prefixed by hand: Intl's currency style adds a space and ",00".
export function formatMoney({ currency, minor }: Money): string {
  const sign = minor < 0 ? '-' : '';
  const absolute = Math.abs(minor);
  if (currency === 'COP') return `${sign}$${integerFormat.format(absolute)}`;
  const cents = absolute % 100;
  const decimals = cents === 0 ? '' : `,${String(cents).padStart(2, '0')}`;
  return `${sign}US$${integerFormat.format((absolute - cents) / 100)}${decimals}`;
}

/** Both currencies share the rule: a positive integer number of minor units. */
export function isValidMinor(_currency: Currency, minor: number): boolean {
  return Number.isSafeInteger(minor) && minor > 0;
}
