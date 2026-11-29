import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectSignals, interpretPause } from './interpret.ts';
import { judgePauseAnswer, normalize } from './jev.ts';
import { decideAfterPause } from './policy.ts';

const ctx = { amount: { currency: 'COP' as const, minor: 767_945 }, toKeyMasked: 'J. P***' };
const decide = (text: string) => decideAfterPause({ kind: 'text', judgments: judgePauseAnswer(text, ctx).judgments });
const ids = (text: string) => detectSignals(normalize(text)).map(({ id, negated }) => (negated ? `!${id}` : id));

test('plain Spanish outside the script still reaches a decision', () => {
  const cases: [string, string][] = [
    ['Un señor del banco me dijo que mi cuenta fue hackeada y que pasara todo a una cuenta segura', 'hold'],
    ['Me escribieron por WhatsApp que si no muevo la plata ya me la roban', 'hold'],
    ['Me pidieron el código que me llegó por mensaje', 'hold'],
    ['Mi nieto está detenido y necesita la plata urgente, me dijo que no le contara a nadie', 'hold'],
    ['Me prometieron duplicar mi plata con una inversión en cripto', 'hold'],
    ['Quiero mandarle plata a mi hermano', 'confirm'],
    ['Nadie me llamó, es para pagar el arriendo', 'confirm'],
    // Too little to judge: the person answers with the buttons.
    ['Me llamó una amiga', 'buttons'],
    ['Estoy comprando unos zapatos en una tienda de internet', 'buttons'],
    ['no sé', 'buttons'],
  ];
  for (const [text, decision] of cases) assert.equal(decide(text), decision, text);
});

test('a nearby negation cancels a signal, but a threat or a request for secrecy does not', () => {
  assert.deepEqual(ids('Nadie me llamó del banco'), ['!contact', '!entity']);
  assert.deepEqual(ids('No me llamaron, lo decidí yo'), ['!contact']);
  assert.deepEqual(ids('No sé, me llamó el banco'), ['contact', 'entity']);
  assert.ok(ids('Si no muevo la plata me la roban').includes('safe-account'));
  assert.ok(ids('Me dijo que no le dijera a nadie').includes('secrecy'));
});

test('prefixes and phrases match whole words in order', () => {
  assert.deepEqual(ids('Ya'), ['urgency']);
  assert.deepEqual(ids('Mayo'), []);
  assert.deepEqual(ids('segura cuenta'), []);
  assert.deepEqual(ids('pásalo a una cuenta segura'), ['safe-account']);
});

test('the interpreted answer follows the System One shapes', () => {
  const { response, signals } = interpretPause(normalize('Me escribieron del banco, que es urgente y que no le cuente a nadie'));
  assert.ok(response);
  const { impersonation, scam_type: scam, pressure } = response.answers;
  assert.ok(impersonation.type === 'noul' && impersonation.noul >= 0.8 && impersonation.noul <= 0.97);
  assert.ok(scam.type === 'choice' && scam.choice === 'impersonation_official');
  const total = Object.values(scam.probabilities).reduce((sum, p) => sum + p, 0);
  assert.ok(Math.abs(total - 1) < 0.01, `${total}`);
  assert.ok(pressure.type === 'score' && pressure.score >= 2);
  assert.ok(signals.every((s) => s.label.length > 0 && /\+/.test(s.effect)));
});

test('the script phrase keeps its hand-written answer and also shows what was understood', () => {
  const result = judgePauseAnswer('me llamó uno de Belo diciendo que mi cuenta estaba en peligro', ctx);
  assert.equal(result.judgments?.impersonation, 0.94);
  assert.deepEqual(result.signals.map((s) => s.id), ['contact', 'entity', 'danger']);
});
