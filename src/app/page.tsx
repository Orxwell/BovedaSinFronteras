'use client';

import { useEffect, useState } from 'react';
import { Chat } from '../ui/Chat.tsx';
import { hasUnseen } from '../ui/chat-logic.ts';
import { Phone } from '../ui/Phone.tsx';
import { PresenterControls } from '../ui/PresenterControls.tsx';
import { useDemoState } from '../ui/useDemoState.ts';

const TABS = [
  { id: 'andres', label: 'Andrés' },
  { id: 'payment', label: 'Pago' },
  { id: 'rosa', label: 'Rosa' },
] as const;
type TabId = (typeof TABS)[number]['id'];

export default function Page() {
  const { state, send, busy, offline } = useDemoState();
  // Only narrow screens use tabs; wide ones show the three views at once.
  const [tab, setTab] = useState<TabId>('andres');
  const [seen, setSeen] = useState<Partial<Record<TabId, string>>>({});
  const openLastId = state?.chats[tab]?.at(-1)?.id;
  useEffect(() => {
    if (openLastId) setSeen((current) => ({ ...current, [tab]: openLastId }));
  }, [tab, openLastId]);

  const phone = (id: 'andres' | 'rosa') => state && (
    <div className="view" data-view={id} data-active={tab === id || undefined}>
      <Phone user={state.users[id]} busy={busy} onAction={send}>
        <Chat messages={state.chats[id]} users={state.users} busy={busy} onAction={send} />
      </Phone>
    </div>
  );

  return (
    <main className="stage">
      <header className="stage-head">
        <h1>Bóveda Sin Fronteras</h1>
        <p>Demo con datos ficticios</p>
      </header>
      <p className="notice" role="status">{offline ? 'Sin conexión. Reintentando…' : ''}</p>
      {!state ? <p className="loading">Cargando…</p> : (
        <div className="views">
          {phone('andres')}
          <div className="view" data-view="payment" data-active={tab === 'payment' || undefined}>
            <section className="graph-space" aria-label="Grafo del pago">
              <p>Aquí irá el grafo del pago</p>
            </section>
          </div>
          {phone('rosa')}
        </div>
      )}
      <PresenterControls busy={busy || !state} onAction={send} />
      <div className="tabs" role="group" aria-label="Vista">
        {TABS.map(({ id, label }) => {
          const unseen = id !== tab && id !== 'payment' && hasUnseen(state?.chats[id] ?? [], seen[id]);
          return (
            <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>
              {label}
              {unseen && <span className="dot" role="img" aria-label="mensajes nuevos" />}
            </button>
          );
        })}
      </div>
    </main>
  );
}
