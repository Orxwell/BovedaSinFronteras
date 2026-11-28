import type {
  KeyReportStatus, PaymentIntent, ReasonId, WatchdogLevel, WatchdogReason, WatchdogResult,
} from './types.ts';

export type WatchdogContext = {
  now: number;
  /** Local hour of the sender, 0 to 23. */
  hourLocal: number;
  /** Balance and history are in the same currency as the payment. */
  balanceMinor: number;
  isFirstPaymentToKey: boolean;
  historyMinor: number[];
  recentOutgoingAt: number[];
  keyRegisteredAt: number | null;
  keyReportStatus: KeyReportStatus;
  device: { isNew: boolean; firstSeenAt: number };
  credentialResetAt: number | null;
};

/** Every weight, threshold and limit of the rules (spec §6.5). Times are in milliseconds. */
export const WATCHDOG_CONFIG = {
  weights: {
    R1: 20, R2: 20, R3: 10, R4: 10, R5: 15, R6_reported: 25, R6_confirmed: 60, R7: 10, T1: 50, T2: 50,
  },
  thresholds: { notice: 25, pause: 50, hold: 80 },
  r2BalancePercent: 80,
  r3MinHistory: 3,
  r3MedianMultiplier: 3,
  // ponytail: one default window for every user; per-user usual hours once history exists.
  r4Start: 22,
  r4End: 6,
  r5Count: 3,
  r5WindowMs: 600_000, // 10 minutes
  r7MaxAgeMs: 604_800_000, // 7 days
  t1WindowMs: 86_400_000, // 24 hours
  t2WindowMs: 3_600_000, // 1 hour
} as const;

function median(values: number[]): number {
  const sorted = values.toSorted((a, b) => a - b);
  return (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.floor(sorted.length / 2)]) / 2;
}

function levelFor(score: number): WatchdogLevel {
  const { thresholds } = WATCHDOG_CONFIG;
  if (score >= thresholds.hold) return 'hold';
  if (score >= thresholds.pause) return 'pause';
  if (score >= thresholds.notice) return 'notice';
  return 'allow';
}

/** Scores a payment before any money moves. Pure: everything it knows comes in the context. */
export function evaluate(payment: PaymentIntent, ctx: WatchdogContext): WatchdogResult {
  const config = WATCHDOG_CONFIG;
  const { weights } = config;
  const amount = payment.amount.minor;
  const youngerThan = (at: number | null, ms: number) => at !== null && ctx.now - at < ms;

  const reasons: WatchdogReason[] = [];
  const rule = (id: ReasonId, applies: boolean, weight: number) => {
    if (applies) reasons.push({ id, weight });
  };

  rule('R1', ctx.isFirstPaymentToKey, weights.R1);
  // Compared in integers: money never goes through floating point ratios.
  rule('R2', amount * 100 >= ctx.balanceMinor * config.r2BalancePercent, weights.R2);
  rule(
    'R3',
    ctx.historyMinor.length < config.r3MinHistory
      || amount > config.r3MedianMultiplier * median(ctx.historyMinor),
    weights.R3,
  );
  rule('R4', ctx.hourLocal >= config.r4Start || ctx.hourLocal < config.r4End, weights.R4);
  rule(
    'R5',
    ctx.recentOutgoingAt.filter((at) => ctx.now - at <= config.r5WindowMs).length >= config.r5Count,
    weights.R5,
  );
  rule(
    'R6',
    ctx.keyReportStatus !== 'none',
    ctx.keyReportStatus === 'confirmed' ? weights.R6_confirmed : weights.R6_reported,
  );
  rule('R7', youngerThan(ctx.keyRegisteredAt, config.r7MaxAgeMs), weights.R7);
  rule('T1', ctx.device.isNew && youngerThan(ctx.device.firstSeenAt, config.t1WindowMs), weights.T1);
  rule('T2', youngerThan(ctx.credentialResetAt, config.t2WindowMs), weights.T2);

  const score = reasons.reduce((sum, reason) => sum + reason.weight, 0);
  return { level: levelFor(score), score, reasons };
}
