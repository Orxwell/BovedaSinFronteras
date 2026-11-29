import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate } from './watchdog.ts';
import type { WatchdogContext } from './watchdog.ts';
import { JEV_LABEL, REASON_COPY } from './copy.ts';
import type { Currency } from './money.ts';
import type { PaymentIntent, ReasonId, WatchdogResult } from './types.ts';

const NOW = Date.parse('2026-11-28T15:00:00Z');
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const ALL_IDS: ReasonId[] = ['R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'T1', 'T2'];

const base: WatchdogContext = {
  now: NOW, hourLocal: 11, balanceMinor: 1_000_000, isFirstPaymentToKey: false,
  historyMinor: [500_000, 600_000, 700_000], recentOutgoingAt: [], keyRegisteredAt: NOW - 400 * DAY,
  keyReportStatus: 'none', device: { isNew: false, firstSeenAt: NOW - 400 * DAY }, credentialResetAt: null,
};
const pay = (minor: number, currency: Currency = 'COP'): PaymentIntent =>
  ({ fromUserId: 'u', toKey: '@x.demo', amount: { currency, minor } });
const ids = (r: WatchdogResult) => r.reasons.map((x) => x.id);
const fires = (id: ReasonId, over: Partial<WatchdogContext>, minor = 100_000) =>
  ids(evaluate(pay(minor), { ...base, ...over })).includes(id);

test('quiet payment is allow', () => {
  assert.deepEqual(evaluate(pay(100_000), base), { level: 'allow', score: 0, reasons: [] });
});

test('each rule fires alone with its weight', () => {
  const cases: [ReasonId, Partial<WatchdogContext>, number, number][] = [
    ['R1', { isFirstPaymentToKey: true }, 100_000, 20],
    ['R2', {}, 800_000, 20],
    ['R3', { historyMinor: [] }, 100_000, 10],
    ['R4', { hourLocal: 23 }, 100_000, 10],
    ['R5', { recentOutgoingAt: [NOW - MINUTE, NOW - 2 * MINUTE, NOW - 3 * MINUTE] }, 100_000, 15],
    ['R6', { keyReportStatus: 'reported' }, 100_000, 25],
    ['R6', { keyReportStatus: 'confirmed' }, 100_000, 60],
    ['R7', { keyRegisteredAt: NOW - 2 * DAY }, 100_000, 10],
    ['T1', { device: { isNew: true, firstSeenAt: NOW - HOUR } }, 100_000, 50],
    ['T2', { credentialResetAt: NOW - 10 * MINUTE }, 100_000, 50],
  ];
  for (const [id, over, minor, weight] of cases) {
    const result = evaluate(pay(minor), { ...base, ...over });
    assert.deepEqual(result.reasons, [{ id, weight }], id);
    assert.equal(result.score, weight, id);
  }
});

test('R2 starts at exactly 80% of the balance', () => {
  // 0.8 * 15 is 12.000000000000002 in floating point, so this edge catches float math.
  assert.equal(fires('R2', { balanceMinor: 15 }, 12), true);
  assert.equal(fires('R2', { balanceMinor: 15 }, 11), false);
});

test('R3 is strictly above 3x the median', () => {
  const odd = { historyMinor: [900_000, 100_000, 100_000], balanceMinor: 10_000_000 };
  assert.equal(fires('R3', odd, 300_000), false);
  assert.equal(fires('R3', odd, 300_001), true);
  // An even list averages the two middle values: 150,000.
  const even = { historyMinor: [200_000, 100_000, 900_000, 100_000], balanceMinor: 10_000_000 };
  assert.equal(fires('R3', even, 450_000), false);
  assert.equal(fires('R3', even, 450_001), true);
});

test('R3 treats fewer than 3 payments as little history', () => {
  assert.equal(fires('R3', { historyMinor: [500_000, 500_000] }), true);
  assert.equal(fires('R3', { historyMinor: [500_000, 500_000, 500_000] }), false);
});

test('R4 window edges', () => {
  for (const [hourLocal, expected] of [[21, false], [22, true], [0, true], [5, true], [6, false]] as const) {
    assert.equal(fires('R4', { hourLocal }), expected, String(hourLocal));
  }
});

test('R5 counts 3 payments in the last 10 minutes', () => {
  const recent = [NOW - MINUTE, NOW - 2 * MINUTE];
  assert.equal(fires('R5', { recentOutgoingAt: [...recent, NOW - 10 * MINUTE] }), true);
  assert.equal(fires('R5', { recentOutgoingAt: [...recent, NOW - 10 * MINUTE - 1] }), false);
});

test('time limits for R7, T1 and T2 are exclusive', () => {
  assert.equal(fires('R7', { keyRegisteredAt: NOW - 7 * DAY + 1 }), true);
  assert.equal(fires('R7', { keyRegisteredAt: NOW - 7 * DAY }), false);
  assert.equal(fires('R7', { keyRegisteredAt: null }), false);
  assert.equal(fires('T1', { device: { isNew: true, firstSeenAt: NOW - DAY + 1 } }), true);
  assert.equal(fires('T1', { device: { isNew: true, firstSeenAt: NOW - DAY } }), false);
  assert.equal(fires('T1', { device: { isNew: false, firstSeenAt: NOW } }), false);
  assert.equal(fires('T2', { credentialResetAt: NOW - HOUR + 1 }), true);
  assert.equal(fires('T2', { credentialResetAt: NOW - HOUR }), false);
});

test('levels start at 25, 50 and 80', () => {
  const level = (over: Partial<WatchdogContext>) => {
    const { score, level } = evaluate(pay(100_000), { ...base, ...over });
    return [score, level];
  };
  assert.deepEqual(level({ isFirstPaymentToKey: true }), [20, 'allow']);
  assert.deepEqual(level({ keyReportStatus: 'reported' }), [25, 'notice']);
  assert.deepEqual(level({ keyReportStatus: 'reported', hourLocal: 23, historyMinor: [] }), [45, 'notice']);
  assert.deepEqual(level({ credentialResetAt: NOW }), [50, 'pause']);
  assert.deepEqual(level({ credentialResetAt: NOW, isFirstPaymentToKey: true, hourLocal: 23 }), [80, 'hold']);
});

test('beat 1: first send to mother is allow', () => {
  const result = evaluate(pay(20_000, 'USDC'), {
    ...base, balanceMinor: 124_000, isFirstPaymentToKey: true,
    historyMinor: [15_000, 65_000, 32_000, 41_000], hourLocal: 10, keyRegisteredAt: null,
  });
  assert.equal(result.level, 'allow');
  assert.equal(result.score, 20);
});

test('beat 4: scam attempt lands in pause with score 70', () => {
  const result = evaluate(pay(880_000), {
    ...base, balanceMinor: 880_000, isFirstPaymentToKey: true, historyMinor: [],
    hourLocal: 22, keyRegisteredAt: NOW - 2 * DAY,
  });
  assert.equal(result.level, 'pause');
  assert.equal(result.score, 70);
  assert.deepEqual(ids(result), ['R1', 'R2', 'R3', 'R4', 'R7']);
});

test('beat 5: fake purchase lands in notice', () => {
  const result = evaluate(pay(150_000), {
    ...base, balanceMinor: 880_000, isFirstPaymentToKey: true, historyMinor: [],
    keyRegisteredAt: NOW - 40 * DAY,
  });
  assert.equal(result.level, 'notice');
  assert.equal(result.score, 30);
});

test('a first payment to a confirmed key is hold', () => {
  const result = evaluate(pay(100_000), { ...base, isFirstPaymentToKey: true, keyReportStatus: 'confirmed' });
  assert.equal(result.level, 'hold');
});

test('reasons come in rule order', () => {
  const result = evaluate(pay(900_000), {
    ...base, isFirstPaymentToKey: true, historyMinor: [], hourLocal: 23,
    recentOutgoingAt: [NOW, NOW, NOW], keyReportStatus: 'reported', keyRegisteredAt: NOW,
    device: { isNew: true, firstSeenAt: NOW }, credentialResetAt: NOW,
  });
  assert.deepEqual(ids(result), ALL_IDS);
});

test('every reason has simple and compact copy', () => {
  assert.deepEqual(Object.keys(REASON_COPY), ALL_IDS);
  for (const id of ALL_IDS) {
    assert.ok(REASON_COPY[id].simple.length > 0 && REASON_COPY[id].compact.length > 0, id);
  }
});

test('the simulated Jev label is exact', () => {
  assert.equal(
    JEV_LABEL,
    'Respuesta simulada de Jev (ilustrativa). En producción: una llamada a la API de System One.',
  );
});
