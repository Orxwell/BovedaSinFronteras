'use client';

import { useEffect, useState } from 'react';
import '../graph.css';
import { Chat } from '../../ui/Chat.tsx';
import { Guide } from '../../ui/Guide.tsx';
import { currentStep, highlightFor } from '../../ui/guide-logic.ts';
import { hasOpenDecision, hasUnseen } from '../../ui/chat-logic.ts';
import { PaymentGraph } from '../../ui/PaymentGraph.tsx';
import { Phone } from '../../ui/Phone.tsx';
import { PresenterControls } from '../../ui/PresenterControls.tsx';
import { useDemoState } from '../../ui/useDemoState.ts';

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
  // The guide is on by default; turning it off is remembered in this browser only.
  const [guided, setGuided] = useState(true);
  useEffect(() => {
    try { if (localStorage.getItem('guide') === 'off') setGuided(false); } catch { /* storage blocked */ }
  }, []);
  const toggleGuide = () => {
    setGuided(!guided);
    try { localStorage.setItem('guide', guided ? 'off' : 'on'); } catch { /* storage blocked */ }
  };
  const step = state && guided ? currentStep(state).step : null;
  // On a phone, the guide opens the view it points at, once per step.
  const stepId = step?.id;
  const target = step?.target;
  const stepView: TabId | null = !target ? null : target.kind === 'payment' ? 'payment'
    : TABS.find((t) => t.id === target.userId)?.id ?? null;
  useEffect(() => {
    if (stepView) setTab(stepView);
  }, [stepId, stepView]);
  const openLastId = state?.chats[tab]?.at(-1)?.id;
  useEffect(() => {
    if (openLastId) setSeen((current) => ({ ...current, [tab]: openLastId }));
  }, [tab, openLastId]);

  const phone = (id: 'andres' | 'rosa') => state && (
    <div className="view" data-view={id} data-active={tab === id || undefined}>
      <Phone user={state.users[id]} busy={busy} deciding={hasOpenDecision(state.chats[id])} onAction={send}>
        <Chat messages={state.chats[id]} users={state.users} busy={busy} onAction={send} focusFrom={state.focusFrom[id]}
          guide={{ ...highlightFor(step?.target ?? null, id), example: step?.example ?? null }} />
      </Phone>
    </div>
  );

  return (
    <main className="stage">
      <header className="topbar">
        <div className="brand-group">
          <h1 className="brand">
          <a href="/" className="brand-link" title="Volver a la presentación">
          <i aria-hidden="true">
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2.2"
              strokeLinecap="round" strokeLinejoin="round">
              <rect x="4" y="8" width="16" height="11" rx="2.5" />
              <path d="M8 8V6.5a4 4 0 0 1 8 0V8M12 12.5V15" />
            </svg>
          </i>
            Bóveda Sin Fronteras
          </a>
          </h1>
          <span className="chip">Demo con datos ficticios</span>
        </div>
        <PresenterControls busy={busy || !state} onAction={send}
          guide={state && guided ? <Guide state={state} busy={busy} onAction={send} /> : undefined} />
        <button type="button" className="mode" aria-pressed={guided} onClick={toggleGuide}
          title={guided ? 'Ver los atajos del presentador' : 'Volver a la guía paso a paso'}>
          {guided ? 'Atajos' : 'Guía'}
        </button>
      </header>
      <p className="notice" role="status">{offline ? 'Sin conexión. Reintentando…' : ''}</p>
      {!state ? <p className="loading">Cargando…</p> : (
        <div className="views">
          {phone('andres')}
          <div className="view" data-view="payment" data-active={tab === 'payment' || undefined}
            data-guide={step?.target?.kind === 'payment' || undefined}>
            <PaymentGraph state={state} />
          </div>
          {phone('rosa')}
        </div>
      )}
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
