import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAdvisorRequest, buildPauseRequest, buildReportRequest, getJudgments, judgePauseAnswer, normalize,
} from './jev.ts';
import type { JudgmentKind } from './jev.ts';
import { FIXTURES } from './jev-fixtures.ts';
import { decideAfterPause } from './policy.ts';
import type { Money } from './money.ts';
import type { SystemOneRequest } from './types.ts';

// Fictitious payment context.
const ctx: { amount: Money; toKeyMasked: string } = {
  amount: { currency: 'COP', minor: 880_000 }, toKeyMasked: 'J. P***',
};
const requests: Record<JudgmentKind, SystemOneRequest> = {
  pause: buildPauseRequest('hola', ctx), report: buildReportRequest('hola'), advisor: buildAdvisorRequest('hola'),
};
const ask = (kind: JudgmentKind, text: string) =>
  getJudgments(kind, { ...requests[kind], state: { text } });
const close = (actual: number, expected: number, message: string) =>
  assert.ok(Math.abs(actual - expected) <= 0.01, `${message}: ${actual} is not ${expected}`);
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

test('normalize strips accents, case and extra spaces', () => {
  assert.equal(normalize('  Me LLAMÓ \n uno de   Belo '), 'me llamo uno de belo');
});

test('the pause request has the System One shape and carries the context', () => {
  const request = buildPauseRequest('Me llamaron', ctx);
  assert.equal(request.model, 'jev-latest');
  assert.deepEqual(request.state, { text: 'Me llamaron', ...ctx });
  assert.deepEqual(Object.keys(request.questions), ['impersonation', 'scam_type', 'pressure']);
  const { impersonation, scam_type: scam, pressure } = request.questions;
  assert.equal(impersonation.type, 'noul');
  assert.ok(scam.type === 'choice' && Object.keys(scam.criteria).length === 6);
  assert.ok(pressure.type === 'score' && pressure.criteria.length === 4);
});

test('report and advisor requests ask their own question', () => {
  assert.deepEqual(Object.keys(requests.report.questions), ['scam_type']);
  const { loss_tolerance: tolerance } = requests.advisor.questions;
  assert.ok(tolerance.type === 'score' && tolerance.criteria.length === 5);
});

test('impersonation phrase from the script', () => {
  const result = judgePauseAnswer('me llamó uno de Belo diciendo que mi cuenta estaba en peligro', ctx);
  assert.equal(result.judgments?.impersonation, 0.94);
  assert.equal(result.judgments?.scamType, 'impersonation_official');
  assert.equal(result.judgments?.scamTypeP, 0.88);
  assert.equal(result.judgments?.pressure, 2.6);
  assert.equal(result.response?.model, 'jev-1.14.0');
});

test('tolerates other wording of the same scam', () => {
  const result = judgePauseAnswer('Un asesor del banco me llamaron por teléfono', ctx);
  assert.equal(result.judgments?.scamType, 'impersonation_official');
});

test('each pause answer leads to its decision', () => {
  const cases: [string, string | undefined, string][] = [
    ['Me llamaron de Belo', 'impersonation_official', 'hold'],
    // Naming an authority counts as impersonation even when the words also mention a debt.
    ['me llamó la policía, es para pagar una deuda', 'impersonation_official', 'hold'],
    ['Me llamaron de la fiscalía', 'impersonation_official', 'hold'],
    ['Mi hijo tuvo un accidente y es urgente', 'family_emergency', 'hold'],
    ['Es un regalo de cumpleaños', 'none', 'confirm'],
    ['hola cómo estás', undefined, 'buttons'],
  ];
  for (const [text, scamType, decision] of cases) {
    const { judgments } = judgePauseAnswer(text, ctx);
    assert.equal(judgments?.scamType, scamType, text);
    assert.equal(decideAfterPause({ kind: 'text', judgments }), decision, text);
  }
});

test('unmatched text returns no response and no judgments', () => {
  const result = judgePauseAnswer('hola cómo estás', ctx);
  assert.equal(result.response, null);
  assert.equal(result.judgments, null);
});

test('report and advisor phrases reach their scenarios', () => {
  const report = ask('report', 'Compré un producto en una tienda y nunca llegó');
  assert.equal(report?.answers.scam_type.type === 'choice' && report.answers.scam_type.choice, 'fake_purchase');
  for (const [text, expected] of [
    ['Sacaría todo, me da miedo', 0.6], ['Esperaría tranquilo', 2.1], ['Pondría más plata', 3.4],
  ] as const) {
    const answer = ask('advisor', text)?.answers.loss_tolerance;
    assert.equal(answer?.type === 'score' && answer.score, expected, text);
  }
});

test('a scenario needs a word from every keyword group', () => {
  // A call with no institution, and an institution with no call.
  assert.equal(ask('pause', 'Me llamó una amiga'), null);
  assert.equal(ask('pause', 'Voy a ir al banco'), null);
});

test('a scenario only answers its own kind of question', () => {
  assert.equal(ask('report', 'Me llamaron de Belo'), null);
  assert.equal(ask('pause', 'Pondría más plata'), null);
});

test('changing a returned response does not change the fixtures', () => {
  const first = ask('pause', 'Me llamaron de Belo');
  assert.ok(first);
  first.answers = {};
  assert.notDeepEqual(ask('pause', 'Me llamaron de Belo')?.answers, {});
});

test('every fixture answers its questions the way System One documents', () => {
  for (const { id, kind, response } of FIXTURES) {
    const { questions } = requests[kind];
    assert.deepEqual(Object.keys(response.answers), Object.keys(questions), id);
    assert.deepEqual(response.usage, { input_tokens: 0, output_tokens: 0 }, id);
    for (const [name, answer] of Object.entries(response.answers)) {
      const question = questions[name];
      const where = `${id}.${name}`;
      assert.equal(answer.type, question.type, where);
      if (answer.type === 'noul') {
        assert.ok(answer.noul >= 0 && answer.noul <= 1, where);
        assert.ok(!('confidence' in answer), where);
        continue;
      }
      const probabilities = Object.values(answer.probabilities);
      close(sum(probabilities), 1, where);
      const n = probabilities.length;
      const top = Math.max(...probabilities);
      if (answer.type === 'choice' && question.type === 'choice') {
        assert.deepEqual(Object.keys(answer.probabilities).sort(), Object.keys(question.criteria).sort(), where);
        assert.equal(answer.probabilities[answer.choice], top, where);
        close(answer.confidence, (top - 1 / n) / (1 - 1 / n), where);
      }
      if (answer.type === 'score' && question.type === 'score') {
        const levels = question.criteria.map((_, i) => String(i));
        assert.deepEqual(Object.keys(answer.probabilities), levels, where);
        assert.deepEqual(answer.legend, Object.fromEntries(question.criteria.map((text, i) => [i, text])), where);
        close(answer.score, sum(probabilities.map((p, i) => i * p)), where);
        const mode = probabilities.indexOf(top);
        const spread = sum(probabilities.map((p, i) => p * Math.abs(i - mode)));
        const uniform = sum(probabilities.map((_, i) => Math.abs(i - (n - 1) / 2))) / n;
        close(answer.confidence, Math.max(0, 1 - spread / uniform), where);
      }
    }
  }
});
