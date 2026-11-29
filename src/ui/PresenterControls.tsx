'use client';

import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { ActionBody, BeatId } from '../domain/types.ts';

const BEATS: { beat: BeatId; short: string; label: string }[] = [
  { beat: 'b1-first-send', short: '1', label: '1 · Andrés envía 200 USDC' },
  { beat: 'b3-second-send', short: '3', label: '3 · Andrés envía 20 USDC' },
  { beat: 'b4-scam-attempt', short: '4', label: '4 · Llamada del estafador' },
  { beat: 'b5-fake-purchase', short: '5', label: '5 · Compra falsa' },
];
const CONFIRM_MS = 4000;

/**
 * The moments of the script, the one tapped last highlighted, and a reset that takes two taps.
 * With `guide`, the guide takes the place of the moments.
 */
export function PresenterControls({ busy, onAction, guide }: {
  busy: boolean; onAction: (body: ActionBody) => void; guide?: ReactNode;
}) {
  // Reset wipes the state everyone shares, so it takes a second tap.
  const [confirming, setConfirming] = useState(false);
  const [last, setLast] = useState<BeatId | null>(null);
  useEffect(() => {
    if (!confirming) return;
    const timer = setTimeout(() => setConfirming(false), CONFIRM_MS);
    return () => clearTimeout(timer);
  }, [confirming]);

  const reset = () => {
    setConfirming(!confirming);
    if (!confirming) return;
    setLast(null);
    onAction({ type: 'reset' });
  };

  return (
    <nav className="controls" aria-label="Controles del presentador">
      {guide ?? <div className="moments">
        {BEATS.map(({ beat, short, label }) => (
          <button key={beat} type="button" disabled={busy} aria-label={label} data-current={last === beat || undefined}
            onClick={() => { setConfirming(false); setLast(beat); onAction({ type: 'beat', beat }); }}>
            <span className="wide">{label}</span>
            <span className="narrow">{short}</span>
          </button>
        ))}
      </div>}
      <button type="button" className="reset" disabled={busy} data-confirming={confirming || undefined}
          aria-label={confirming ? 'Confirmar reinicio' : 'Reiniciar'} title="Reiniciar" onClick={reset}>
          {confirming ? (
            <>
              <span className="wide">¿Seguro? Toca otra vez</span>
              <span className="narrow">¿Seguro?</span>
            </>
          ) : (
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2"
              strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 12a8 8 0 1 0 2.5-5.8" />
              <path d="M4 4v5h5" />
            </svg>
          )}
      </button>
    </nav>
  );
}
