// Every person, key, number and amount here is fictitious.
import { nextId, pushMessage } from './chat.ts';
import type { DemoState, Key, User } from './types.ts';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.parse('2026-11-28T14:50:00Z'); // 09:50 in Bogotá

function user(
  id: string,
  name: string,
  overrides: Partial<User> = {},
): User {
  return {
    id,
    name,
    country: 'CO',
    timeZone: 'America/Bogota',
    homeCurrency: 'COP',
    registered: true,
    level: null,
    trustedContactId: null,
    balances: { USDC: 0, COP: 0 },
    savingsCop: 0,
    device: { isNew: false, firstSeenAt: NOW - 400 * DAY },
    credentialResetAt: null,
    riskScores: [],
    savingsGoal: null,
    ...overrides,
  };
}

function key(name: string, ownerId: string | null, holderMasked: string, ageDays: number | null): Key {
  const registeredAt = ageDays === null ? null : NOW - ageDays * DAY;
  return { key: name, ownerId, holderMasked, registeredAt, reportStatus: 'none' };
}

export function seedState(): DemoState {
  const users = [
    user('andres', 'Andrés', {
      country: 'CL',
      timeZone: 'America/Santiago',
      homeCurrency: 'USDC',
      level: 'compact',
      balances: { USDC: 124000, COP: 0 },
    }),
    user('rosa', 'Rosa', { registered: false, trustedContactId: 'andres' }),
    user('mule1', 'J. P.'),
    user('shop', 'Ofertas T.'),
  ];
  const keys = [
    key('tel:rosa.demo', null, 'R. ***', null),
    key('@seguridad.belo', 'mule1', 'J. P***', 2),
    key('@ofertas.tienda', 'shop', 'O. T***', 40),
    key('@andres.demo', 'andres', 'A. ***', 400),
  ];
  const state: DemoState = {
    seq: 0,
    now: NOW,
    users: Object.fromEntries(users.map((u) => [u.id, u])),
    keys: Object.fromEntries(keys.map((k) => [k.key, k])),
    payments: [],
    claims: [],
    cases: [],
    complianceQueue: [],
    chats: Object.fromEntries(users.map((u) => [u.id, []])),
    appliedActionIds: [],
    focusFrom: {},
  };

  // Andrés' usual payments to third parties, oldest first.
  const history = [
    { toKey: '@arriendo.demo', minor: 15000, daysAgo: 90 },
    { toKey: '@universidad.demo', minor: 65000, daysAgo: 60 },
    { toKey: '@mercado.demo', minor: 32000, daysAgo: 30 },
    { toKey: '@servicios.demo', minor: 41000, daysAgo: 10 },
  ];
  for (const { toKey, minor, daysAgo } of history) {
    state.payments.push({
      id: nextId(state, 'pay'),
      fromUserId: 'andres',
      toKey,
      amount: { currency: 'USDC', minor },
      credited: null,
      status: 'completed',
      watchdog: { level: 'allow', score: 0, reasons: [] },
      trace: [],
      createdAt: NOW - daysAgo * DAY,
      pause: null,
      heldAt: null,
      abandonedPauseAt: null,
    });
  }

  pushMessage(state, 'andres', {
    id: 'msg-welcome', // Fixed, so every reset gives the same state.
    text: 'Mamá (celular ficticio) aún no tiene Belo. Le llegará un link para recibir.',
    buttons: [
      {
        label: 'Enviar 200 USDC',
        action: {
          type: 'send',
          fromUserId: 'andres',
          toKey: 'tel:rosa.demo',
          amount: { currency: 'USDC', minor: 20000 },
        },
      },
    ],
  });
  return state;
}
