'use client';

import { useEffect, useState } from 'react';
import type { ActionBody, BeatId } from '../domain/types.ts';

const BEATS: { beat: BeatId; short: string; label: string }[] = [
  { beat: 'b1-first-send', short: '1', label: '1 · Andrés envía US$200' },
  { beat: 'b3-second-send', short: '3', label: '3 · Andrés envía US$20' },
  { beat: 'b4-scam-attempt', short: '4', label: '4 · Llamada del estafador' },
  { beat: 'b5-fake-purchase', short: '5', label: '5 · Compra falsa' },
];
const CONFIRM_MS = 4000;

export function PresenterControls({ busy, onAction }: {
  busy: boolean; onAction: (body: ActionBody) => void;
}) {
  // Reset wipes the state everyone shares, so it takes a second tap.
  const [confirming, setConfirming] = useState(false);
  useEffect(() => {
    if (!confirming) return;
    const timer = setTimeout(() => setConfirming(false), CONFIRM_MS);
    return () => clearTimeout(timer);
  }, [confirming]);

  const reset = () => {
    setConfirming(!confirming);
    if (confirming) onAction({ type: 'reset' });
  };

  return (
    <nav className="controls" aria-label="Controles del presentador">
      {BEATS.map(({ beat, short, label }) => (
        <button key={beat} type="button" disabled={busy} aria-label={label}
          onClick={() => { setConfirming(false); onAction({ type: 'beat', beat }); }}>
          <span className="wide">{label}</span>
          <span className="narrow">{short}</span>
        </button>
      ))}
      <button type="button" className="reset" disabled={busy} data-confirming={confirming || undefined}
        aria-label={confirming ? 'Confirmar reinicio' : 'Reiniciar'} onClick={reset}>
        <span className="wide">{confirming ? '¿Seguro? Toca otra vez' : 'Reiniciar'}</span>
        <span className="narrow">
          {confirming ? '¿Seguro?' : (
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.75"
              strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 12a8 8 0 1 0 2.5-5.8" />
              <path d="M4 4v5h5" />
            </svg>
          )}
        </span>
      </button>
    </nav>
  );
}
