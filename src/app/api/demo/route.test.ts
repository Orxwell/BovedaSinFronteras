import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { GET, POST } from './route.ts';
import { seedState } from '../../../domain/seed.ts';

const url = 'http://demo.test/api/demo';
const level = { id: 'a1', type: 'set-level', userId: 'andres', level: 'simple' };

function post(body: unknown, headers: Record<string, string> = {}): Promise<Response> {
  return POST(new Request(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', host: 'demo.test', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  }));
}
const read = async () => (await GET()).json();

beforeEach(() => {
  globalThis.__demoState = undefined;
});

test('GET returns the seeded state', async () => {
  assert.deepEqual(await read(), seedState());
});

test('POST applies the action once and keeps the result', async () => {
  const response = await post(level);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).users.andres.level, 'simple');
  await post({ ...level, level: 'compact' });
  assert.equal((await read()).users.andres.level, 'simple');
});

test('POST reset restores the seed', async () => {
  await post(level);
  await post({ id: 'r', type: 'reset' });
  assert.deepEqual(await read(), seedState());
});

test('POST answers 400 to invalid actions and bodies', async () => {
  for (const body of [{ id: 'q', type: 'nope' }, { type: 'reset' }, { ...level, level: 'huge' }, 'not json', '']) {
    const response = await post(body);
    assert.equal(response.status, 400, JSON.stringify(body));
    assert.equal(typeof (await response.json()).error, 'string');
  }
  assert.deepEqual(await read(), seedState());
});

test('POST leaves the state untouched when dispatch throws', async () => {
  const messageId = seedState().chats.andres[0].id;
  for (const body of [
    { id: 'p', type: 'show-jars', userId: 'andres', messageId },
    { ...level, userId: 'nobody', messageId },
  ]) {
    assert.equal((await post(body)).status, 400);
  }
  assert.deepEqual(await read(), seedState());
});

test('POST requires a JSON content type', async () => {
  for (const type of ['text/plain', 'application/x-www-form-urlencoded', 'application/jsonp']) {
    assert.equal((await post(level, { 'content-type': type })).status, 415, type);
  }
  assert.equal((await post(level, { 'content-type': 'Application/JSON; charset=utf-8' })).status, 200);
});

test('POST rejects requests from another origin', async () => {
  for (const origin of ['https://evil.test', 'http://demo.test:8080', 'null', 'garbage']) {
    assert.equal((await post(level, { origin })).status, 403, origin);
  }
  assert.deepEqual(await read(), seedState());
  // TLS ends at the proxy, so only the host is compared.
  assert.equal((await post(level, { origin: 'https://demo.test' })).status, 200);
});

test('POST rejects oversized bodies', async () => {
  assert.equal((await post({ ...level, padding: 'x'.repeat(10_000) })).status, 413);
});
