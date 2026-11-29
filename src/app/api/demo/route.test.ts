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
    { id: 'p', type: 'verify-claim', claimId: 'missing', otp: '4821', messageId },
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

/** A 200 KiB body sent in 1 KiB chunks, which records how much of it was consumed. */
function streamedPost(headers: Record<string, string> = {}) {
  const seen = { pulls: 0, cancelled: false };
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (++seen.pulls > 200) controller.close();
      else controller.enqueue(new Uint8Array(1024));
    },
    cancel() {
      seen.cancelled = true;
    },
  }, { highWaterMark: 0 });
  // Node requires `duplex` for stream bodies; the DOM types do not declare it.
  const init: RequestInit & { duplex: 'half' } = {
    method: 'POST',
    headers: { 'content-type': 'application/json', host: 'demo.test', ...headers },
    body,
    duplex: 'half',
  };
  return { seen, response: POST(new Request(url, init)) };
}

test('POST stops reading a body as soon as it passes the limit', async () => {
  const { seen, response } = streamedPost();
  assert.equal((await response).status, 413);
  assert.ok(seen.pulls <= 11, `read ${seen.pulls} chunks`);
  assert.equal(seen.cancelled, true);
});

test('POST rejects a declared oversized body without reading it', async () => {
  const { seen, response } = streamedPost({ 'content-length': '204800' });
  assert.equal((await response).status, 413);
  assert.equal(seen.pulls, 0);
});

test('POST measures the limit in bytes', async () => {
  // 3,400 characters that take 3 bytes each: under 10,000 characters, over 10,000 bytes.
  assert.equal((await post({ ...level, padding: '€'.repeat(3_400) })).status, 413);
});
