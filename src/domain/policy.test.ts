import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decideAfterPause, describeDecision, PAUSE_POLICY } from './policy.ts';
import type { PauseJudgments, ScamType } from './types.ts';

const judged = (impersonation: number, scamType: ScamType, scamTypeP: number): PauseJudgments =>
  ({ impersonation, scamType, scamTypeP, pressure: 1 });
const decide = (judgments: PauseJudgments) => decideAfterPause({ kind: 'text', judgments });

test('the thresholds are 0.8 and 0.7', () => {
  assert.deepEqual(PAUSE_POLICY, { impersonation: 0.8, scamType: 0.7 });
});

test('Yes holds the payment and No lets the person confirm', () => {
  assert.equal(decideAfterPause({ kind: 'button', answer: 'yes' }), 'hold');
  assert.equal(decideAfterPause({ kind: 'button', answer: 'no' }), 'confirm');
});

test('impersonation holds from 0.8', () => {
  assert.equal(decide(judged(0.8, 'none', 0.9)), 'hold');
  assert.equal(decide(judged(0.79, 'none', 0.9)), 'confirm');
});

test('a scam type other than none holds from 0.7', () => {
  assert.equal(decide(judged(0.1, 'family_emergency', 0.7)), 'hold');
  assert.equal(decide(judged(0.1, 'family_emergency', 0.69)), 'confirm');
});

test('text without judgments goes back to the buttons', () => {
  assert.equal(decideAfterPause({ kind: 'text', judgments: null }), 'buttons');
});

test('the decision is explained with the numbers that made it', () => {
  const explain = (judgments: PauseJudgments) => describeDecision(judgments, decide(judgments));
  assert.equal(explain(judged(0.94, 'impersonation_official', 0.88)), 'Suplantación 0,94 ≥ 0,8 → retención');
  assert.equal(explain(judged(0.15, 'family_emergency', 0.82)), 'Emergencia familiar 0,82 ≥ 0,7 → retención');
  assert.equal(
    explain(judged(0.15, 'family_emergency', 0.6)),
    'Suplantación 0,15 < 0,8; emergencia familiar 0,6 < 0,7 → pide confirmación',
  );
  assert.equal(
    explain(judged(0.03, 'none', 0.9)),
    'Suplantación 0,03 < 0,8; sin tipo de estafa → pide confirmación',
  );
});

test('decisions without judgments are explained too', () => {
  assert.equal(describeDecision(null, 'buttons'), 'Sin coincidencia en el guion → solo reglas, botones');
  assert.equal(describeDecision(null, 'hold'), 'Respuesta "Sí" → retención');
  assert.equal(describeDecision(null, 'confirm'), 'Respuesta "No" → pide confirmación');
});
