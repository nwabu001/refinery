// Refinery readiness engine. Deterministic, explainable and fast: no AI needed to score.
// Shared by the Forge backend, Rovo actions and the Custom UI.

export const CRITERIA = [
  { id: 'summary', label: 'Clear summary', weight: 10, group: 'Clarity' },
  { id: 'description', label: 'Meaningful description', weight: 15, group: 'Clarity' },
  { id: 'acceptance', label: 'Acceptance criteria', weight: 20, group: 'Testability' },
  { id: 'repro', label: 'Reproduction steps', weight: 20, group: 'Testability' },
  { id: 'clarity', label: 'Unambiguous language', weight: 10, group: 'Clarity' },
  { id: 'estimate', label: 'Estimated', weight: 12, group: 'Planning' },
  { id: 'size', label: 'Right-sized', weight: 8, group: 'Planning' },
  { id: 'owner', label: 'Has an owner', weight: 8, group: 'Planning' },
  { id: 'context', label: 'Linked to context', weight: 7, group: 'Context' },
  { id: 'dependencies', label: 'Dependencies declared', weight: 5, group: 'Context' },
  { id: 'freshness', label: 'Recently reviewed', weight: 5, group: 'Context' },
];

export const DEFAULT_CONFIG = {
  threshold: 80,
  staleDays: 90,
  maxPoints: 8,
  criteria: Object.fromEntries(
    CRITERIA.map((c) => [c.id, { enabled: true, required: c.id === 'acceptance' || c.id === 'repro' }])
  ),
};

export function mergeConfig(cfg) {
  const c = cfg || {};
  return {
    ...DEFAULT_CONFIG,
    ...c,
    criteria: Object.fromEntries(
      CRITERIA.map((k) => [k.id, { ...DEFAULT_CONFIG.criteria[k.id], ...((c.criteria || {})[k.id] || {}) }])
    ),
  };
}

const VAGUE = [
  'etc', 'somehow', 'maybe', 'tbd', 'tbc', 'as needed', 'as appropriate', 'appropriate', 'user-friendly', 'user friendly',
  'fast', 'quickly', 'easy', 'simple', 'intuitive', 'some', 'various', 'several', 'and/or', 'asap', 'should work',
  'properly', 'correctly', 'better', 'improve', 'optimize', 'nice', 'robust', 'seamless', 'stuff', 'things', 'whatever',
  'and so on', 'if possible', 'probably', 'generally', 'usually', 'handle', 'support',
];
const VAGUE_SUMMARY = /^(fix|update|change|issue|bug|problem|misc|stuff|todo|test|tbd|wip|task)\b[\s:.-]*\w{0,12}$/i;
const DEP_WORDS = /\b(blocked by|depends on|dependent on|dependency|waiting (on|for)|after .{1,30} (is|are) (done|merged|released)|requires? .{1,30} first)\b/i;

const words = (s) => (String(s || '').match(/[A-Za-z0-9']+/g) || []);

export function findVagueTerms(text) {
  const t = ' ' + String(text || '').toLowerCase().replace(/[^a-z0-9/'\- ]+/g, ' ') + ' ';
  const hits = {};
  for (const v of VAGUE) {
    const re = new RegExp(`(^|\\s)${v.replace(/[/\-]/g, (m) => '\\' + m)}(?=\\s)`, 'g');
    const n = (t.match(re) || []).length;
    if (n) hits[v] = n;
  }
  return Object.entries(hits).map(([term, count]) => ({ term, count })).sort((a, b) => b.count - a.count);
}

export function detectAcceptance(text) {
  const t = String(text || '');
  const header = /(acceptance criteria|\bAC\b\s*[:\-]|definition of done|success criteria|done when)/i.test(t);
  const gwt = (t.match(/\bgiven\b[\s\S]{0,200}?\bwhen\b[\s\S]{0,200}?\bthen\b/gi) || []).length;
  const checks = (t.match(/^\s*[-*]\s*\[( |x|X)\]|^\s*[☐☑]/gm) || []).length;
  const shoulds = (t.match(/^\s*(?:[-*]|\d+\.)\s+.*\b(should|must|can|will)\b/gim) || []).length;
  const items = Math.max(gwt, checks, header ? shoulds : 0, header ? countBullets(t) : 0);
  return { header, gwt, checks, items, present: header || gwt > 0 || checks >= 2 };
}

function countBullets(t) {
  return (t.match(/^\s*(?:[-*]|\d+\.)\s+\S/gm) || []).length;
}

export function detectRepro(text) {
  const t = String(text || '');
  const steps = /(steps to reproduce|repro(duction)? steps|to reproduce|\bSTR\b)/i.test(t);
  const expected = /expected( result| behaviou?r)?\s*[:\-]?/i.test(t);
  const actual = /(actual( result| behaviou?r)?|observed|currently)\s*[:\-]?/i.test(t);
  const env = /(environment|browser|version|device|os\b|build|chrome|safari|firefox|ios|android|windows|macos)/i.test(t);
  return { steps, expected, actual, env, count: [steps, expected, actual].filter(Boolean).length };
}

// A bug by type, or by a bug/defect label (common in Task-only team-managed projects).
const isBug = (i) => /bug|defect|incident|problem/i.test(i.type || '') || (i.labels || []).some((l) => /^(bug|defect)$/i.test(l));
const isEpic = (i) => /epic/i.test(i.type || '');

export function scoreIssue(issue, rawConfig, now = Date.now()) {
  const cfg = mergeConfig(rawConfig);
  const text = issue.descriptionText || '';
  const summary = (issue.summary || '').trim();
  const wc = words(text).length;
  const sw = words(summary).length;
  const bug = isBug(issue);
  const epic = isEpic(issue);
  const checks = [];

  const add = (id, ratio, detail, fix, extra = {}) => {
    const def = CRITERIA.find((c) => c.id === id);
    const opt = cfg.criteria[id];
    if (!opt || !opt.enabled) return;
    if (ratio === null) {
      checks.push({ id, label: def.label, group: def.group, weight: 0, earned: 0, status: 'na', detail, fix: null, required: false, ...extra });
      return;
    }
    const r = Math.max(0, Math.min(1, ratio));
    checks.push({
      id, label: def.label, group: def.group, weight: def.weight, earned: +(def.weight * r).toFixed(2),
      status: r >= 0.999 ? 'pass' : r > 0 ? 'partial' : 'fail', detail, fix: r >= 0.999 ? null : fix,
      required: !!opt.required, ...extra,
    });
  };

  // 1. Summary
  {
    let r = 1;
    const notes = [];
    if (!summary) { r = 0; notes.push('No summary'); }
    else {
      if (sw < 3) { r -= 0.5; notes.push('Too short to convey intent'); }
      if (sw > 16) { r -= 0.3; notes.push('Long summary, consider moving detail into the description'); }
      if (VAGUE_SUMMARY.test(summary)) { r -= 0.5; notes.push('Generic wording'); }
      if (summary === summary.toUpperCase() && /[A-Z]{4,}/.test(summary)) { r -= 0.2; notes.push('All caps'); }
    }
    add('summary', r, notes.length ? notes.join('. ') + '.' : `${sw} words, specific and scannable.`,
      'Rewrite the summary as an outcome: "<verb> <object> so that <benefit>".', { ai: 'rewrite' });
  }

  // 2. Description depth
  {
    const target = bug ? 25 : epic ? 30 : 40;
    const r = wc === 0 ? 0 : Math.min(1, wc / target);
    add('description', r,
      wc === 0 ? 'Description is empty.' : `${wc} words${wc < target ? `, aim for ${target}+ so anyone can pick this up` : ''}.`,
      'Add context: who needs this, why now, and what is out of scope.', { ai: 'rewrite' });
  }

  // 3a. Acceptance criteria (non-bugs) / 3b. Repro steps (bugs)
  if (!bug) {
    const ac = detectAcceptance(text);
    const r = !ac.present ? 0 : ac.items >= 3 ? 1 : ac.items >= 1 ? 0.75 : 0.5;
    add('acceptance', epic ? null : r,
      epic ? 'Not required for epics.' : !ac.present ? 'No acceptance criteria found.' : `${ac.items || 'Some'} testable criteria found${ac.gwt ? ' (Given/When/Then)' : ''}.`,
      'Add 3 or more testable acceptance criteria, ideally Given/When/Then.', { ai: 'acceptance' });
    add('repro', null, 'Only applies to bugs.', null);
  } else {
    const rp = detectRepro(text);
    const r = rp.count / 3 * (rp.env ? 1 : 0.9);
    add('repro', r,
      rp.count === 3 ? `Steps, expected and actual behaviour present${rp.env ? ', environment noted' : ''}.` :
        `Missing: ${[!rp.steps && 'steps to reproduce', !rp.expected && 'expected result', !rp.actual && 'actual result'].filter(Boolean).join(', ')}.`,
      'Add steps to reproduce, expected vs actual result, and environment.', { ai: 'acceptance' });
    add('acceptance', null, 'Bugs use reproduction steps instead.', null);
  }

  // 4. Ambiguity
  {
    const vague = findVagueTerms(summary + '\n' + text);
    const total = vague.reduce((a, v) => a + v.count, 0);
    const density = (sw + wc) ? total / ((sw + wc) / 100) : 0;
    const r = (sw + wc) === 0 ? 0 : total === 0 ? 1 : density < 1.5 ? 0.8 : density < 3 ? 0.55 : 0.25;
    add('clarity', r,
      total === 0 ? (wc ? 'No vague terms detected.' : 'Nothing to analyse yet.') : `Vague: ${vague.slice(0, 5).map((v) => `"${v.term}"`).join(', ')}.`,
      'Replace vague words with measurable statements (numbers, names, thresholds).', { ai: 'clarify', vague });
  }

  // 5. Estimate
  {
    const has = issue.storyPoints != null || (issue.originalEstimate || 0) > 0;
    add('estimate', epic ? null : has ? 1 : 0,
      epic ? 'Epics are sized by their children.' : has ? (issue.storyPoints != null ? `${issue.storyPoints} story points.` : 'Time estimate set.') : 'No estimate.',
      'Estimate it in refinement, or flag it for a sizing spike.');
  }

  // 6. Size / split risk
  {
    const ac = detectAcceptance(text);
    const andCount = (summary.match(/\b(and|&|\+)\b/gi) || []).length;
    let r = 1;
    const notes = [];
    if (issue.storyPoints != null && issue.storyPoints > cfg.maxPoints) { r -= 0.6; notes.push(`${issue.storyPoints} points exceeds the ${cfg.maxPoints}-point limit`); }
    if (ac.items > 8) { r -= 0.3; notes.push(`${ac.items} criteria suggests several stories`); }
    if (andCount >= 2) { r -= 0.3; notes.push('Summary combines multiple goals'); }
    if (wc > 600) { r -= 0.2; notes.push('Very long description'); }
    add('size', issue.isSubtask || epic ? null : r,
      issue.isSubtask || epic ? 'Not applicable.' : notes.length ? notes.join('. ') + '.' : 'Fits in a sprint.',
      'Split into smaller, independently shippable slices.', { ai: 'split' });
  }

  // 7. Owner
  add('owner', issue.assignee ? 1 : 0, issue.assignee ? `Assigned to ${issue.assignee}.` : 'Unassigned.',
    'Assign an owner, or agree who picks it up at sprint planning.');

  // 8. Context
  {
    const signals = [issue.parent && 'parent', (issue.components || []).length && 'component', (issue.labels || []).length && 'label', (issue.links || 0) > 0 && 'links'].filter(Boolean);
    add('context', issue.isSubtask ? 1 : signals.length >= 2 ? 1 : signals.length === 1 ? 0.6 : 0,
      issue.isSubtask ? 'Belongs to a parent issue.' : signals.length ? `Linked via ${signals.join(', ')}.` : 'No epic, component, label or links.',
      'Link it to an epic or component so it rolls up to a goal.');
  }

  // 9. Dependencies
  {
    const mentions = DEP_WORDS.test(text);
    const linked = (issue.links || 0) > 0;
    add('dependencies', mentions && !linked ? 0 : 1,
      mentions && !linked ? 'Mentions a dependency but has no issue links.' : mentions ? 'Dependencies are linked.' : 'No dependencies mentioned.',
      'Add "is blocked by" links for every dependency mentioned.');
  }

  // 10. Freshness
  {
    const days = issue.updated ? Math.floor((now - new Date(issue.updated).getTime()) / 86400000) : 0;
    const r = days <= cfg.staleDays ? 1 : days <= cfg.staleDays * 2 ? 0.5 : 0;
    add('freshness', r, days <= 1 ? 'Updated today.' : `Last updated ${days} days ago.`,
      'Re-confirm it is still relevant, or close it.', { days });
  }

  const applicable = checks.filter((c) => c.status !== 'na');
  const totalW = applicable.reduce((a, c) => a + c.weight, 0) || 1;
  const earned = applicable.reduce((a, c) => a + c.earned, 0);
  const score = Math.round((earned / totalW) * 100);
  const blockers = applicable.filter((c) => c.required && c.status === 'fail');
  const ready = score >= cfg.threshold && blockers.length === 0;
  const level = levelFor(score, ready, cfg.threshold);
  const gaps = applicable
    .filter((c) => c.status !== 'pass')
    .map((c) => ({ ...c, lost: +(((c.weight - c.earned) / totalW) * 100).toFixed(1) }))
    .sort((a, b) => b.lost - a.lost);

  return { key: issue.key, score, ready, level, checks, blockers, gaps, threshold: cfg.threshold };
}

export function levelFor(score, ready, threshold = 80) {
  if (ready) return { id: 'ready', label: 'Sprint-ready', tone: 'success' };
  if (score >= threshold) return { id: 'blocked', label: 'Blocked by DoR', tone: 'warning' };
  if (score >= 60) return { id: 'almost', label: 'Almost ready', tone: 'information' };
  if (score >= 40) return { id: 'needs', label: 'Needs work', tone: 'warning' };
  return { id: 'not', label: 'Not ready', tone: 'danger' };
}

// Backlog-level aggregation. Position matters: the top of the backlog is what the team pulls next.
export function summarizeBacklog(results, issues) {
  const n = results.length;
  if (!n) return { count: 0, health: 0, ready: 0, readyPct: 0, readyPoints: 0, distribution: {}, criteria: [], fixNext: [], byAssignee: [] };
  const byKey = Object.fromEntries(issues.map((i) => [i.key, i]));
  const distribution = { ready: 0, blocked: 0, almost: 0, needs: 0, not: 0 };
  let weighted = 0;
  let wsum = 0;
  let readyPoints = 0;
  results.forEach((r, idx) => {
    distribution[r.level.id] = (distribution[r.level.id] || 0) + 1;
    const w = 1 / Math.sqrt(idx + 1);
    weighted += r.score * w;
    wsum += w;
    if (r.ready) readyPoints += byKey[r.key]?.storyPoints || 0;
  });
  const crit = {};
  results.forEach((r) => r.checks.forEach((c) => {
    if (c.status === 'na') return;
    crit[c.id] = crit[c.id] || { id: c.id, label: c.label, pass: 0, total: 0, lost: 0 };
    crit[c.id].total++;
    if (c.status === 'pass') crit[c.id].pass++;
    crit[c.id].lost += c.weight - c.earned;
  }));
  const criteria = Object.values(crit).map((c) => ({ ...c, rate: Math.round((c.pass / c.total) * 100) })).sort((a, b) => b.lost - a.lost);
  const fixNext = results
    .map((r, idx) => ({ ...r, rank: idx + 1, issue: byKey[r.key] }))
    .filter((r) => !r.ready)
    .slice(0, 12);
  const people = {};
  results.forEach((r) => {
    const a = byKey[r.key]?.assignee || 'Unassigned';
    people[a] = people[a] || { name: a, count: 0, ready: 0, sum: 0 };
    people[a].count++;
    people[a].sum += r.score;
    if (r.ready) people[a].ready++;
  });
  const byAssignee = Object.values(people).map((p) => ({ ...p, avg: Math.round(p.sum / p.count) })).sort((a, b) => b.count - a.count);
  const ready = distribution.ready;
  return {
    count: n,
    health: Math.round(weighted / wsum),
    average: Math.round(results.reduce((a, r) => a + r.score, 0) / n),
    ready,
    readyPct: Math.round((ready / n) * 100),
    readyPoints,
    distribution,
    criteria,
    fixNext,
    byAssignee,
  };
}
