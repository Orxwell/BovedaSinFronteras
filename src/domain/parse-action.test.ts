import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseAction } from './parse-action.ts';
import { ACTION_TYPES } from './types.ts';
import type { ActionBody } from './types.ts';

// One valid body per action type; the mapped type makes the compiler require all of them.
const valid: { [T in ActionBody['type']]: Extract<ActionBody, { type: T }> } = {
  reset: { type: 'reset' },
  beat: { type: 'beat', beat: 'b4-scam-attempt' },
  'set-level': { type: 'set-level', userId: 'rosa', level: 'simple' },
  send: { type: 'send', fromUserId: 'andres', toKey: 'tel:rosa.demo', amount: { currency: 'USDC', minor: 20000 } },
  'confirm-payment': { type: 'confirm-payment', paymentId: 'pay-1' },
  'cancel-payment': { type: 'cancel-payment', paymentId: 'pay-1' },
  'pause-answer': { type: 'pause-answer', paymentId: 'pay-1', answer: 'no' },
  'pause-text': { type: 'pause-text', paymentId: 'pay-1', text: 'me llamaron' },
  'call-contact': { type: 'call-contact', userId: 'rosa' },
  'call-belo': { type: 'call-belo', userId: 'andres' },
  'open-claim': { type: 'open-claim', claimId: 'claim-1' },
  'verify-claim': { type: 'verify-claim', claimId: 'claim-1', otp: '000000' },
  'keep-in': { type: 'keep-in', userId: 'rosa', currency: 'COP' },
  'show-jars': { type: 'show-jars', userId: 'rosa' },
  'report-start': { type: 'report-start', userId: 'rosa' },
  'report-text': { type: 'report-text', userId: 'rosa', text: 'pagué 150 mil' },
  'report-set-type': { type: 'report-set-type', caseId: 'case-1', scamType: 'fake_purchase' },
  'report-submit': { type: 'report-submit', caseId: 'case-1' },
  'advisor-start': { type: 'advisor-start', userId: 'rosa' },
  'advisor-goal': { type: 'advisor-goal', userId: 'rosa', goalCop: 300000, months: 1 },
  'advisor-answer': { type: 'advisor-answer', userId: 'rosa', text: 'poco riesgo' },
  'advisor-confirm': { type: 'advisor-confirm', userId: 'rosa' },
};

test('ACTION_TYPES lists every action type', () => {
  assert.deepEqual([...ACTION_TYPES].sort(), Object.keys(valid).sort());
});

test('accepts a valid action of every type, with and without messageId', () => {
  for (const body of Object.values(valid)) {
    assert.deepEqual(parseAction({ ...body, id: 'a1' }), { ...body, id: 'a1' });
    assert.deepEqual(parseAction({ ...body, id: 'a1', messageId: 'msg-1' }), { ...body, id: 'a1', messageId: 'msg-1' });
  }
});

test('rejects any action with a missing field', () => {
  for (const body of Object.values(valid)) {
    const action: Record<string, unknown> = { ...body, id: 'a1' };
    for (const field of Object.keys(action)) {
      const { [field]: _removed, ...rest } = action;
      assert.equal(parseAction(rest), null, `${body.type} without ${field}`);
    }
  }
});

test('drops fields that are not part of the action', () => {
  const parsed = parseAction({
    ...valid.send, id: 'a1', extra: 'x',
    amount: { currency: 'USDC', minor: 1, extra: 'y' },
  });
  assert.deepEqual(parsed, { ...valid.send, id: 'a1', amount: { currency: 'USDC', minor: 1 } });
});

test('rejects things that are not an action', () => {
  for (const input of [null, undefined, 1, 'reset', [], [valid.reset]]) assert.equal(parseAction(input), null);
});

test('rejects unknown types, including object prototype names', () => {
  for (const type of ['nope', 'constructor', '__proto__', 'toString', 7]) {
    assert.equal(parseAction({ id: 'a1', type }), null, String(type));
  }
});

test('rejects wrong field values', () => {
  const bad: Record<string, unknown>[] = [
    { ...valid.reset, id: '' },
    { ...valid.reset, id: 'x'.repeat(101) },
    { ...valid.reset, id: 7 },
    { ...valid.reset, messageId: 7 },
    { ...valid.beat, beat: 'b2' },
    { ...valid['set-level'], level: 'huge' },
    { ...valid['set-level'], userId: ['rosa'] },
    { ...valid.send, amount: null },
    { ...valid.send, amount: { currency: 'EUR', minor: 1 } },
    { ...valid.send, amount: { currency: 'USDC', minor: '1' } },
    { ...valid.send, amount: { currency: 'USDC', minor: Number.POSITIVE_INFINITY } },
    { ...valid['pause-answer'], answer: 'maybe' },
    { ...valid['pause-text'], text: '   ' },
    { ...valid['pause-text'], text: 'x'.repeat(2001) },
    { ...valid['keep-in'], currency: 'toString' },
    { ...valid['report-set-type'], scamType: 'other' },
    { ...valid['advisor-goal'], months: '1' },
    { ...valid['advisor-goal'], goalCop: Number.NaN },
  ];
  for (const input of bad) assert.equal(parseAction({ id: 'a1', ...input }), null, JSON.stringify(input));
});

test('leaves business rules on amounts to the domain', () => {
  for (const minor of [0, -5, 1.5]) {
    assert.notEqual(parseAction({ ...valid.send, id: 'a1', amount: { currency: 'COP', minor } }), null);
  }
});
