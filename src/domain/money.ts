export type Currency = 'USDC' | 'COP';

/** `minor` is an integer: cents for USDC, whole pesos for COP. */
export type Money = { currency: Currency; minor: number };

/** Demo rate (TRM): 3.490,66 pesos per USDC, kept in hundredths of a peso so the math stays integer. */
export const FX_USDC_COP_HUNDREDTHS = 349_066;

const integerFormat = new Intl.NumberFormat('es-CO');

/** The rate as people read it: "3.490,66". */
export const FX_TEXT = new Intl.NumberFormat('es-CO', { minimumFractionDigits: 2 }).format(FX_USDC_COP_HUNDREDTHS / 100);

function assertCurrency(m: Money, expected: Currency): void {
  if (m.currency !== expected) throw new Error(`Expected ${expected}, got ${m.currency}`);
}

export function usdcToCop(m: Money): Money {
  assertCurrency(m, 'USDC');
  // cents × hundredths of a peso = ten-thousandths of a peso; round down to the peso.
  return { currency: 'COP', minor: Math.floor((m.minor * FX_USDC_COP_HUNDREDTHS) / 10_000) };
}

/** Rounds down to the cent. */
export function copToUsdc(m: Money): Money {
  assertCurrency(m, 'COP');
  return { currency: 'USDC', minor: Math.floor((m.minor * 10_000) / FX_USDC_COP_HUNDREDTHS) };
}

// The symbol is prefixed by hand: Intl's currency style adds a space and ",00"; USDC goes after the amount.
export function formatMoney({ currency, minor }: Money): string {
  const sign = minor < 0 ? '-' : '';
  const absolute = Math.abs(minor);
  if (currency === 'COP') return `${sign}$${integerFormat.format(absolute)}`;
  const cents = absolute % 100;
  const decimals = cents === 0 ? '' : `,${String(cents).padStart(2, '0')}`;
  return `${sign}${integerFormat.format((absolute - cents) / 100)}${decimals} USDC`;
}

/** Both currencies share the rule: a positive integer number of minor units. */
export function isValidMinor(_currency: Currency, minor: number): boolean {
  return Number.isSafeInteger(minor) && minor > 0;
}
