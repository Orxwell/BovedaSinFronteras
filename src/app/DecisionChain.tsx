'use client';

import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';

const STEPS = ['Reglas fijas', 'Una pregunta', 'Jev interpreta', 'Política en código', 'La persona decide'];

const order = (i: number): CSSProperties & Record<'--i', number> => ({ '--i': i });

/**
 * How a payment is decided, played once when it scrolls into view: each step hands over to the next
 * and the last one, the person, lights up. Without JavaScript the chain simply shows its end state.
 */
export function DecisionChain() {
  const list = useRef<HTMLOListElement>(null);
  const [phase, setPhase] = useState<'still' | 'armed' | 'play'>('still');
  useEffect(() => {
    const element = list.current;
    if (!element || typeof IntersectionObserver === 'undefined') return;
    setPhase('armed');
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      setPhase('play');
      observer.disconnect();
    }, { threshold: 0.6 });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <ol ref={list} className="chain" aria-label="Cómo decide" data-phase={phase === 'still' ? undefined : phase}>
      {STEPS.map((step, i) => <li key={step} style={order(i)}>{step}</li>)}
    </ol>
  );
}
