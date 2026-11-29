import type { ActionBody, DemoState, Payment, UserId } from '../domain/types.ts';

/** What the guide points at: a button by its label, Rosa's text box, or the payment view. */
export type GuideTarget =
  | { kind: 'button'; userId: UserId; label: string }
  | { kind: 'input'; userId: UserId }
  | { kind: 'payment' };

export type GuideStep = {
  id: string;
  title: string;
  text: string;
  /** An example the person can copy, shown apart from the text. */
  example?: string;
  target: GuideTarget | null;
  /** A guide button that moves the story on when there is nothing to tap in a phone. */
  action?: { label: string; body: ActionBody };
  done: (state: DemoState) => boolean;
};

export const EXAMPLE_PHRASE = 'me llamó uno de Belo diciendo que mi cuenta estaba en peligro';

const sentToRosa = (state: DemoState, minor: number) =>
  state.payments.find((p) => p.fromUserId === 'andres' && p.toKey === 'tel:rosa.demo' && p.amount.minor === minor);
const fromRosaTo = (state: DemoState, toKey: string): Payment | undefined =>
  state.payments.find((p) => p.fromUserId === 'rosa' && p.toKey === toKey);
const keptSomewhere = (state: DemoState) => state.chats.rosa.some(
  (m) => m.answered && m.buttons.some(({ action }) => action.type === 'keep-in'),
);

// Every line here is fixed copy. The checks read the shared state, so every open tab agrees.
export const GUIDE_STEPS: GuideStep[] = [
  {
    id: 'first-send', title: 'Andrés le envía plata a su mamá',
    text: 'Andrés vive en Chile; Rosa, en Colombia, y aún no tiene cuenta. Toca «Enviar 200 USDC» en el teléfono de Andrés.',
    target: { kind: 'button', userId: 'andres', label: 'Enviar 200 USDC' },
    done: (state) => sentToRosa(state, 20_000) !== undefined,
  },
  {
    id: 'open-link', title: 'El pago no se rechaza: espera a Rosa',
    text: 'La plata queda reservada y a Rosa le llega un link (simulado). Toca «Abrir link» en su teléfono.',
    target: { kind: 'button', userId: 'rosa', label: 'Abrir link' },
    done: (state) => state.claims.some((c) => c.stage !== 'link-sent'),
  },
  {
    id: 'level', title: 'La app se adapta a quien la usa',
    text: 'Rosa tiene 68 años y nunca usó un banco. Toca «No»: verás letra grande y frases completas.',
    target: { kind: 'button', userId: 'rosa', label: 'No' },
    done: (state) => state.users.rosa.level !== null,
  },
  {
    id: 'code', title: 'Confirma su celular',
    text: 'El código de un solo uso es simulado. Toca «Usar el código 4821».',
    target: { kind: 'button', userId: 'rosa', label: 'Usar el código 4821' },
    done: (state) => state.users.rosa.registered,
  },
  {
    id: 'keep', title: 'Rosa elige dónde guardar su plata',
    text: 'Puede quedarse en pesos o pasar a USDC, un dólar digital. Toca «En pesos» o «En dólares (USDC)».',
    target: { kind: 'button', userId: 'rosa', label: 'En pesos' },
    done: keptSomewhere,
  },
  {
    id: 'second-send', title: 'Ahora, en menos de un segundo',
    text: 'Rosa ya tiene cuenta. Toca «Enviar 20 USDC» en el teléfono de Andrés y mira el recorrido: 740 ms (simulado).',
    target: { kind: 'button', userId: 'andres', label: 'Enviar 20 USDC' },
    done: (state) => sentToRosa(state, 2_000) !== undefined,
  },
  {
    id: 'scam-call', title: 'Un falso asesor de Belo llama a Rosa',
    text: 'Son las 22:40. Le dice que su cuenta está en peligro y que pase toda su plata a una «cuenta segura». Toca «Siguiente» para que Rosa lo intente.',
    target: null,
    action: { label: 'Siguiente', body: { type: 'beat', beat: 'b4-scam-attempt' } },
    done: (state) => fromRosaTo(state, '@seguridad.belo') !== undefined,
  },
  {
    id: 'answer', title: 'El vigilante pausa y pregunta',
    text: 'No bloquea a ciegas. Responde como Rosa, con tus palabras, en «Escribe aquí…». Prueba la frase de ejemplo o inventa otra.',
    example: EXAMPLE_PHRASE,
    target: { kind: 'input', userId: 'rosa' },
    done: (state) => fromRosaTo(state, '@seguridad.belo')?.status !== 'paused',
  },
  {
    id: 'why', title: 'Mira por qué decidió',
    text: 'Las reglas que saltaron, lo que entendió Jev (simulado) y la línea de la política que decidió. Ninguna IA movió plata.',
    target: { kind: 'payment' },
    action: { label: 'Siguiente', body: { type: 'beat', beat: 'b5-fake-purchase' } },
    done: (state) => fromRosaTo(state, '@ofertas.tienda') !== undefined,
  },
  {
    id: 'soft-notice', title: 'Lo de bajo riesgo pasa sin fricción',
    text: 'Una compra de $150.000 solo recibe un aviso suave. Rosa decide: toca «Continuar» o «Cancelar».',
    target: { kind: 'button', userId: 'rosa', label: 'Continuar' },
    done: (state) => {
      const status = fromRosaTo(state, '@ofertas.tienda')?.status;
      return status !== undefined && status !== 'awaiting-confirm';
    },
  },
  {
    id: 'end', title: 'Eso es todo',
    text: 'Una sola historia: enviar a quien no tiene cuenta, recibir en segundos y frenar una estafa sin que una IA toque la plata.',
    target: null,
    action: { label: 'Empezar de nuevo', body: { type: 'reset' } },
    done: () => false,
  },
];

/**
 * Shown in place of the explanation when Rosa confirmed the payment to the fake adviser: it was her
 * call, and with no money left the purchase of the last moment cannot happen.
 */
export const CONFIRMED_SCAM_STEP: GuideStep = {
  id: 'confirmed-scam', title: 'Rosa decidió enviar el pago',
  text: 'La app pausó, preguntó y pidió confirmar, pero la decisión final es de la persona. Sin saldo, la compra del final no puede hacerse: empieza de nuevo y prueba otra respuesta.',
  target: null,
  action: { label: 'Empezar de nuevo', body: { type: 'reset' } },
  done: () => false,
};

/** The first step not done yet. Steps are checked in order, so jumping ahead is still followed. */
export function currentStep(state: DemoState): { index: number; step: GuideStep } {
  const index = GUIDE_STEPS.findIndex((step) => !step.done(state));
  const safe = index === -1 ? GUIDE_STEPS.length - 1 : index;
  const step = GUIDE_STEPS[safe];
  const scamSent = fromRosaTo(state, '@seguridad.belo')?.status === 'completed';
  return { index: safe, step: step.id === 'why' && scamSent ? CONFIRMED_SCAM_STEP : step };
}

/** The label the guide highlights in one person's chat, if any. */
export function highlightFor(target: GuideTarget | null, userId: UserId): { label: string | null; input: boolean } {
  if (target?.kind === 'button' && target.userId === userId) return { label: target.label, input: false };
  return { label: null, input: target?.kind === 'input' && target.userId === userId };
}
