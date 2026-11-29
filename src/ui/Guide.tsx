'use client';

import type { ActionBody, DemoState } from '../domain/types.ts';
import { currentStep, GUIDE_STEPS } from './guide-logic.ts';

/** One step at a time: what is happening, what to tap, and a button when no phone has one. */
export function Guide({ state, busy, onAction }: {
  state: DemoState; busy: boolean; onAction: (body: ActionBody) => void;
}) {
  const { index, step } = currentStep(state);
  const { action } = step;
  return (
    <section className="guide" aria-label="Guía de la demo">
      <span className="guide-count" aria-label={`Paso ${index + 1} de ${GUIDE_STEPS.length}`}>
        {index + 1}<small>/{GUIDE_STEPS.length}</small>
      </span>
      {/* The key restarts the entry animation on every new step. */}
      <div className="guide-body" key={step.id} aria-live="polite">
        <b>{step.title}</b>
        <p>{step.text}</p>
      </div>
      {action && (
        <button type="button" className="guide-next" disabled={busy} onClick={() => onAction(action.body)}>
          {action.label}
        </button>
      )}
    </section>
  );
}
