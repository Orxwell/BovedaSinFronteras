import { dispatch } from '../../../domain/actions.ts';
import { parseAction } from '../../../domain/parse-action.ts';
import { seedState } from '../../../domain/seed.ts';
import type { DemoState } from '../../../domain/types.ts';

export const dynamic = 'force-dynamic';

declare global {
  // One shared in-memory demo state per server process, also kept across dev reloads.
  var __demoState: DemoState | undefined;
}

const MAX_BODY_BYTES = 10_000;

const currentState = (): DemoState => (globalThis.__demoState ??= seedState());
const reject = (status: number, error: string) => Response.json({ error }, { status });

/** The body as text, or null once it passes the limit. The rest is never read. */
async function readLimitedBody(request: Request): Promise<string | null> {
  if (Number(request.headers.get('content-length')) > MAX_BODY_BYTES) return null;
  if (request.body === null) return '';
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = '';
  for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
    size += chunk.value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(chunk.value, { stream: true });
  }
  return text + decoder.decode();
}

export function GET(): Response {
  return Response.json(currentState());
}

// There is no authentication and the URL is public (ADR-001). The origin and content type
// checks only stop other websites from posting through a visitor's browser.
export async function POST(request: Request): Promise<Response> {
  const origin = request.headers.get('origin');
  if (origin !== null && (!URL.canParse(origin) || new URL(origin).host !== request.headers.get('host'))) {
    return reject(403, 'cross-origin request');
  }
  const mediaType = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (mediaType !== 'application/json') return reject(415, 'content-type must be application/json');

  const body = await readLimitedBody(request);
  if (body === null) return reject(413, 'body too large');
  let input: unknown;
  try {
    input = JSON.parse(body);
  } catch {
    return reject(400, 'invalid JSON');
  }
  const action = parseAction(input);
  if (action === null) return reject(400, 'invalid action');

  // Nothing below awaits, so actions apply one at a time. Dispatching on a copy means
  // an action that throws leaves the state as it was.
  try {
    globalThis.__demoState = dispatch(structuredClone(currentState()), action);
  } catch (error) {
    return reject(400, error instanceof Error ? error.message : 'action failed');
  }
  return Response.json(globalThis.__demoState);
}
