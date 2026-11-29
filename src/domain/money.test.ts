import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatMoney, usdcToCop, copToUsdc, isValidMinor } from './money.ts';

test('formats COP and USDC in es-CO style', () => {
  assert.equal(formatMoney({ currency: 'COP', minor: 800000 }), '$800.000');
  assert.equal(formatMoney({ currency: 'USDC', minor: 20000 }), '200 USDC');
  assert.equal(formatMoney({ currency: 'USDC', minor: 2050 }), '20,50 USDC');
});
test('converts at the demo TRM of 3.490,66 and rounds down', () => {
  assert.deepEqual(usdcToCop({ currency: 'USDC', minor: 20000 }), { currency: 'COP', minor: 698132 });
  assert.deepEqual(usdcToCop({ currency: 'USDC', minor: 2000 }), { currency: 'COP', minor: 69813 });
  assert.deepEqual(copToUsdc({ currency: 'COP', minor: 150000 }), { currency: 'USDC', minor: 4297 });
  assert.deepEqual(copToUsdc({ currency: 'COP', minor: 1 }), { currency: 'USDC', minor: 0 });
});
test('rejects conversion from the wrong currency', () => {
  assert.throws(() => usdcToCop({ currency: 'COP', minor: 1 }));
  assert.throws(() => copToUsdc({ currency: 'USDC', minor: 1 }));
});
test('only positive integers are valid amounts', () => {
  assert.equal(isValidMinor('COP', 150000), true);
  for (const bad of [0, -1, 1.5, Number.NaN]) assert.equal(isValidMinor('COP', bad), false);
});
test('groups four digit amounts and pads single digit cents', () => {
  assert.equal(formatMoney({ currency: 'COP', minor: 4000 }), '$4.000');
  assert.equal(formatMoney({ currency: 'USDC', minor: 400005 }), '4.000,05 USDC');
});
