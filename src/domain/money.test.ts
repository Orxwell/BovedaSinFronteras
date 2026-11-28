import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatMoney, usdToCop, copToUsd, isValidMinor } from './money.ts';

test('formats COP and USD in es-CO style', () => {
  assert.equal(formatMoney({ currency: 'COP', minor: 800000 }), '$800.000');
  assert.equal(formatMoney({ currency: 'USD', minor: 20000 }), 'US$200');
  assert.equal(formatMoney({ currency: 'USD', minor: 2050 }), 'US$20,50');
});
test('converts at the synthetic rate', () => {
  assert.deepEqual(usdToCop({ currency: 'USD', minor: 20000 }), { currency: 'COP', minor: 800000 });
  assert.deepEqual(copToUsd({ currency: 'COP', minor: 150000 }), { currency: 'USD', minor: 3750 });
  assert.deepEqual(copToUsd({ currency: 'COP', minor: 1 }), { currency: 'USD', minor: 0 });
});
test('rejects conversion from the wrong currency', () => {
  assert.throws(() => usdToCop({ currency: 'COP', minor: 1 }));
  assert.throws(() => copToUsd({ currency: 'USD', minor: 1 }));
});
test('only positive integers are valid amounts', () => {
  assert.equal(isValidMinor('COP', 150000), true);
  for (const bad of [0, -1, 1.5, Number.NaN]) assert.equal(isValidMinor('COP', bad), false);
});
test('groups four digit amounts and pads single digit cents', () => {
  assert.equal(formatMoney({ currency: 'COP', minor: 4000 }), '$4.000');
  assert.equal(formatMoney({ currency: 'USD', minor: 400005 }), 'US$4.000,05');
});
