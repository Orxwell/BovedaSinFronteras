'use client';

import { useCallback, useEffect, useState } from 'react';
import type { ActionBody, DemoState } from '../domain/types.ts';
import { createSyncGate, newActionId } from './chat-logic.ts';

const POLL_MS = 1500;
const TIMEOUT_MS = 10_000;
const URL_PATH = '/api/demo';

async function readState(response: Response): Promise<DemoState> {
  if (!response.ok) throw new Error(`request failed: ${response.status}`);
  return response.json();
}

/** The shared demo state: polled so every open screen follows, and changed through `send`. */
export function useDemoState() {
  const [state, setState] = useState<DemoState | null>(null);
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(false);
  const [gate] = useState(createSyncGate);

  const refresh = useCallback(async () => {
    const isFresh = gate.startPoll();
    try {
      const next = await readState(
        await fetch(URL_PATH, { cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT_MS) }),
      );
      if (isFresh()) setState(next);
      setOffline(false);
    } catch {
      setOffline(true);
    }
  }, [gate]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    let polling = false;
    // One poll at a time, so a slow response cannot land after a newer one.
    const poll = async () => {
      if (polling) return;
      polling = true;
      clearTimeout(timer);
      if (!document.hidden) await refresh();
      polling = false;
      if (!stopped) timer = setTimeout(poll, POLL_MS);
    };
    void poll();
    document.addEventListener('visibilitychange', poll);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [refresh]);

  /** Resolves to false when the action was not applied. */
  const send = useCallback(async (body: ActionBody, messageId?: string): Promise<boolean> => {
    const finish = gate.startAction();
    if (!finish) return false;
    setBusy(true);
    let rejected = false;
    try {
      const response = await fetch(URL_PATH, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...body, id: newActionId(), messageId }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      // A 400 is expected from a button that a reset left behind: just catch up.
      rejected = response.status === 400;
      if (rejected) return false;
      setState(await readState(response));
      setOffline(false);
      return true;
    } catch {
      setOffline(true);
      return false;
    } finally {
      finish();
      setBusy(false);
      if (rejected) void refresh();
    }
  }, [gate, refresh]);

  return { state, send, busy, offline };
}
