import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dispatch } from './actions.ts';
import { pushMessage } from './chat.ts';
import { seedState } from './seed.ts';
import type { Action } from './types.ts';

test('seed is synthetic and Rosa starts unregistered', () => {
  const s = seedState();
  assert.equal(s.users.rosa.registered, false);
  assert.equal(s.users.rosa.level, null);
  assert.equal(s.users.rosa.trustedContactId, 'andres');
  assert.equal(s.keys['tel:rosa.demo'].ownerId, null);
  const keys = [...Object.keys(s.keys), ...s.payments.map((p) => p.toKey)];
  for (const k of keys) assert.match(k, /^(@|tel:)[a-z0-9.]+$/);
});

test('seed has the planned clock, balances, keys and history', () => {
  const s = seedState();
  const day = 24 * 60 * 60 * 1000;
  assert.equal(s.now, Date.parse('2026-11-28T14:50:00Z'));
  assert.deepEqual(Object.keys(s.users), ['andres', 'rosa', 'mule1', 'shop']);
  assert.deepEqual(s.users.andres.balances, { USDC: 124000, COP: 0 });
  assert.deepEqual(s.users.rosa.balances, { USDC: 0, COP: 0 });
  assert.deepEqual(
    Object.values(s.keys).map((k) => [k.key, k.ownerId, k.holderMasked, k.registeredAt && (s.now - k.registeredAt) / day]),
    [
      ['tel:rosa.demo', null, 'R. ***', null],
      ['@seguridad.belo', 'mule1', 'J. P***', 2],
      ['@ofertas.tienda', 'shop', 'O. T***', 40],
      ['@andres.demo', 'andres', 'A. ***', 400],
    ],
  );
  assert.deepEqual(
    s.payments.map((p) => [p.fromUserId, p.status, p.amount.currency, p.amount.minor]),
    [15000, 65000, 32000, 41000].map((minor) => ['andres', 'completed', 'USDC', minor]),
  );
  assert.ok(s.payments.every((p) => p.createdAt < s.now));
});

test('Andrés starts with the button that sends 200 USDC to Rosa', () => {
  const [message, ...rest] = seedState().chats.andres;
  assert.equal(rest.length, 0);
  assert.equal(message.text, 'Mamá (celular ficticio) aún no tiene Belo. Le llegará un link para recibir.');
  assert.deepEqual(message.buttons, [
    {
      label: 'Enviar 200 USDC',
      action: { type: 'send', fromUserId: 'andres', toKey: 'tel:rosa.demo', amount: { currency: 'USDC', minor: 20000 } },
    },
  ]);
});

test('pushMessage fills defaults and numbers ids in order', () => {
  const s = seedState();
  const first = pushMessage(s, 'rosa', { text: 'uno' });
  const second = pushMessage(s, 'rosa', { text: 'dos', from: 'user' });
  assert.deepEqual(first, {
    id: first.id, from: 'belo', text: 'uno', card: null, buttons: [],
    expectsText: null, answered: false, jevLabel: false,
  });
  assert.match(first.id, new RegExp(`^msg-${s.seq - 1}-[0-9a-f-]{36}$`));
  assert.match(second.id, new RegExp(`^msg-${s.seq}-[0-9a-f-]{36}$`));
  assert.equal(second.from, 'user');
  assert.deepEqual(s.chats.rosa, [first, second]);
});

test('reset returns the seed', () => {
  const s = dispatch(seedState(), { id: 'a1', type: 'set-level', userId: 'andres', level: 'simple' });
  assert.deepEqual(dispatch(s, { id: 'a2', type: 'reset' }), seedState());
});

test('the same action id is applied once', () => {
  let s = dispatch(seedState(), { id: 'x', type: 'set-level', userId: 'andres', level: 'simple' });
  s = dispatch(s, { id: 'x', type: 'set-level', userId: 'andres', level: 'compact' });
  assert.equal(s.users.andres.level, 'simple');
});

test('messageId marks the message answered', () => {
  const s = seedState();
  const msgId = s.chats.andres[0].id;
  dispatch(s, { id: 'y', type: 'set-level', userId: 'andres', level: 'simple', messageId: msgId });
  assert.equal(s.chats.andres[0].answered, true);
});

test('a second action on an answered message is ignored', () => {
  const s = seedState();
  const messageId = s.chats.andres[0].id;
  dispatch(s, { id: 'first', type: 'set-level', userId: 'andres', level: 'simple', messageId });
  dispatch(s, { id: 'second', type: 'set-level', userId: 'andres', level: 'compact', messageId });
  assert.equal(s.users.andres.level, 'simple');
});

test('the seed message keeps its id and later messages never repeat one', () => {
  assert.equal(seedState().chats.andres[0].id, seedState().chats.andres[0].id);
  const run = () => dispatch(seedState(), { id: 'jars', type: 'show-jars', userId: 'rosa' }).chats.rosa[0].id;
  assert.notEqual(run(), run());
});

test('an action pointing at a message that no longer exists changes nothing', () => {
  const old = dispatch(seedState(), { id: 'a', type: 'show-jars', userId: 'rosa' });
  const messageId = old.chats.rosa[0].id;
  const s = dispatch(old, { id: 'b', type: 'reset' });
  assert.throws(
    () => dispatch(s, { id: 'c', type: 'keep-in', userId: 'rosa', currency: 'USDC', messageId }),
    /unknown message/,
  );
  assert.deepEqual(s, seedState());
});

test('only the latest 500 action ids are remembered', () => {
  const s = seedState();
  for (let i = 0; i < 501; i++) dispatch(s, { id: `n${i}`, type: 'set-level', userId: 'andres', level: 'simple' });
  assert.equal(s.appliedActionIds.length, 500);
  assert.equal(s.appliedActionIds[0], 'n1');
});

test('set-level rejects users that do not exist', () => {
  for (const userId of ['nobody', 'constructor', '__proto__']) {
    assert.throws(
      () => dispatch(seedState(), { id: 'u', type: 'set-level', userId, level: 'simple' }),
      /unknown user/,
    );
  }
});

test('actions without an implementation yet throw', () => {
  assert.throws(
    () => dispatch(seedState(), { id: 'p', type: 'report-start', userId: 'andres' }),
    /not implemented: report-start/,
  );
});

test('unknown action types throw', () => {
  assert.throws(() => dispatch(seedState(), { id: 'z', type: 'nope' } as unknown as Action), /unknown action/);
});
