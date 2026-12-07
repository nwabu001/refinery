import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreIssue, summarizeBacklog, mergeConfig, findVagueTerms, detectAcceptance } from '../src/shared/score.js';
import { adfToText, markdownToAdf, appendAdf } from '../src/shared/adf.js';
import { parseJson, fallbackAssist, normalizeAssist } from '../src/shared/assist.js';

const base = { key: 'T-1', type: 'Story', summary: 'Let customers export invoices as PDF', assignee: 'Ada', storyPoints: 3, labels: ['billing'], components: ['Invoices'], parent: 'T-0', links: 1, updated: new Date().toISOString() };
const goodText = 'Finance teams need PDF invoices for their records and auditors every month.\n\n## Acceptance criteria\n- [ ] Given an invoice, when I click Export, then a PDF downloads within 3 seconds\n- [ ] Given a failed export, when it errors, then I see a retry option\n- [ ] Given a 200-line invoice, when exported, then all lines appear across pages with page numbers and the company logo';

test('a well-refined story is sprint-ready', () => {
  const r = scoreIssue({ ...base, descriptionText: goodText });
  assert.ok(r.score >= 90, `score ${r.score}`);
  assert.equal(r.ready, true);
  assert.equal(r.level.id, 'ready');
});

test('an empty story is not ready and blocked by required acceptance criteria', () => {
  const r = scoreIssue({ ...base, summary: 'Fix stuff', descriptionText: '', assignee: null, storyPoints: null, labels: [], components: [], parent: null, links: 0 });
  assert.ok(r.score < 40, `score ${r.score}`);
  assert.equal(r.ready, false);
  assert.ok(r.blockers.some((b) => b.id === 'acceptance'));
});

test('bugs are scored on reproduction steps, not acceptance criteria', () => {
  const r = scoreIssue({ ...base, type: 'Bug', descriptionText: '## Steps to reproduce\n1. Open app\n## Expected result\nWorks\n## Actual result\nCrash on Android 15' });
  assert.equal(r.checks.find((c) => c.id === 'acceptance').status, 'na');
  assert.equal(r.checks.find((c) => c.id === 'repro').status, 'pass');
});

test('required criteria block readiness even with a high score', () => {
  const cfg = mergeConfig({ threshold: 50 });
  const r = scoreIssue({ ...base, descriptionText: 'A long and specific description of the export feature for finance teams that covers formats, limits and audit needs in detail.' }, cfg);
  assert.ok(r.score >= 50);
  assert.equal(r.ready, false);
  assert.equal(r.level.id, 'blocked');
});

test('disabling a criterion removes it from scoring', () => {
  const cfg = mergeConfig({ criteria: { acceptance: { enabled: false } } });
  const r = scoreIssue({ ...base, descriptionText: 'Short.' }, cfg);
  assert.ok(!r.checks.some((c) => c.id === 'acceptance'));
});

test('vague terms and acceptance criteria are detected', () => {
  assert.deepEqual(findVagueTerms('Make it fast and user-friendly etc').map((v) => v.term).sort(), ['etc', 'fast', 'user-friendly']);
  assert.equal(detectAcceptance(goodText).items, 3);
});

test('backlog summary weights the top of the backlog', () => {
  const issues = [{ ...base, key: 'A-1', descriptionText: goodText }, { ...base, key: 'A-2', descriptionText: '' }];
  const results = issues.map((i) => scoreIssue(i));
  const s = summarizeBacklog(results, issues);
  assert.equal(s.count, 2);
  assert.equal(s.ready, 1);
  assert.ok(s.health > s.average, 'top-ranked ready issue should lift the health index');
  assert.equal(s.fixNext[0].key, 'A-2');
});

test('markdown converts to ADF and back', () => {
  const adf = markdownToAdf('## Acceptance criteria\n- [ ] Given **x**, when y, then `z`\nPlain line');
  assert.equal(adf.type, 'doc');
  assert.equal(adf.content[0].type, 'heading');
  assert.equal(adf.content[1].type, 'bulletList');
  const text = adfToText(appendAdf({ type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Intro' }] }] }, adf));
  assert.match(text, /Intro/);
  assert.match(text, /Given x, when y, then z/);
});

test('AI output parsing tolerates code fences and fallbacks always produce content', () => {
  assert.deepEqual(parseJson('```json\n{"questions":["a"]}\n```'), { questions: ['a'] });
  for (const kind of ['acceptance', 'rewrite', 'split', 'clarify']) {
    const out = fallbackAssist(kind, { ...base, descriptionText: 'Make it fast etc' });
    assert.ok(Object.keys(out).length > 0, kind);
  }
});

test('split output in common model shapes is normalised', () => {
  const want = ['Save a card at checkout', 'Pay with a saved card'];
  const shapes = [
    { subtasks: [{ summary: want[0], description: 'a' }, { summary: want[1] }] },
    { slices: [{ title: want[0] }, { title: want[1] }] },
    [want[0], want[1]],
  ];
  for (const s of shapes) assert.deepEqual(normalizeAssist('split', s).subtasks.map((x) => x.summary), want);
  assert.deepEqual(normalizeAssist('split', parseJson('Here you go: [{"name":"A"},{"name":"B"}]')).subtasks.map((x) => x.summary), ['A', 'B']);
  assert.equal(normalizeAssist('split', { foo: 1 }), null);
});

test('a Task labelled "bug" is scored like a bug (repro steps, no acceptance criteria needed)', () => {
  const repro = '## Steps to reproduce\n1. Add 2 items to cart\n2. Remove one\n3. Go back home\n\n## Expected result\nBadge shows 1.\n\n## Actual result\nBadge still shows 2 until restart.\n\n## Environment\niOS 18, app 4.12.0';
  const asBug = scoreIssue({ ...base, type: 'Task', labels: ['bug'], descriptionText: repro });
  const asTask = scoreIssue({ ...base, type: 'Task', labels: ['cart'], descriptionText: repro });
  assert.ok(asBug.checks.some((c) => c.id === 'repro' && c.status === 'pass'), 'repro check applies');
  assert.ok(asBug.score > asTask.score, `bug ${asBug.score} vs task ${asTask.score}`);
});
