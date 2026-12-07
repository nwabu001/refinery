// In-browser simulation of the Forge backend, used for the public preview and local development.
// It runs the exact same scoring engine as production, on a realistic sample backlog.
import { scoreIssue, summarizeBacklog, mergeConfig } from '../../../src/shared/score.js';
import { fallbackAssist } from '../../../src/shared/assist.js';
import { SAMPLE_ROWS as RAW, SAMPLE_PEOPLE as PEOPLE } from '../../../src/shared/sample.js';

const DAY = 86400000;
const ago = (d) => new Date(Date.now() - d * DAY).toISOString();


let ISSUES = RAW.map(([key, type, summary, who, sp, labels, components, parent, links, days, desc], i) => ({
  key, id: String(10000 + i), summary, type, isSubtask: false,
  assignee: who === null ? null : PEOPLE[who], storyPoints: sp, labels, components, parent, links,
  updated: ago(days), status: i % 5 === 0 ? 'In Refinement' : 'To Do', statusCategory: 'new', priority: i % 3 ? 'Medium' : 'High',
  descriptionText: desc, projectKey: 'HEL', typeIcon: null,
}));

let CONFIG = mergeConfig(null);
const DEMO_ISSUE = 'HEL-214';

function history() {
  const pts = [];
  for (let d = 34; d >= 1; d--) {
    const t = 34 - d;
    const health = Math.round(41 + t * 0.62 + Math.sin(t / 2.3) * 2.5);
    const readyPct = Math.round(18 + t * 0.55 + Math.cos(t / 3) * 2);
    pts.push({ day: new Date(Date.now() - d * DAY).toISOString().slice(0, 10), health, readyPct, count: 22, ready: Math.round(22 * readyPct / 100) });
  }
  return pts;
}
const HISTORY = history();

const light = (issue, r) => ({
  key: issue.key, summary: issue.summary, type: issue.type, typeIcon: issue.typeIcon, assignee: issue.assignee,
  assigneeAvatar: null, storyPoints: issue.storyPoints, status: issue.status, priority: issue.priority,
  score: r.score, ready: r.ready, level: r.level, topGap: r.gaps[0] ? { id: r.gaps[0].id, label: r.gaps[0].label, fix: r.gaps[0].fix } : null,
  gaps: r.gaps.slice(0, 4).map((g) => g.label),
  c: r.checks.map((c) => [c.id, c.weight, c.earned, c.status]),
});

const AI = {
  acceptance: {
    markdown: '## Acceptance criteria\n- [ ] Given a signed-in customer paying by card, when they tick "Save this card" and the payment succeeds, then the card is tokenized with the existing payment provider and listed under Saved payment methods\n- [ ] Given a customer with saved cards, when they reach the payment step, then their default card is preselected and they can pay with a single tap plus CVC\n- [ ] Given a saved card that has expired, when checkout loads, then it is shown as "Expired" and cannot be selected\n- [ ] Given a customer removes a saved card, when they confirm, then the token is deleted at the provider and the card disappears on all devices\n- [ ] Visa, Mastercard and Amex are supported; no raw card data is stored on our servers (PCI SAQ-A remains valid)',
  },
  rewrite: {
    summary: 'Let returning customers pay with a saved card',
    markdown: '## Context\nReturning customers re-enter their card on every purchase. Checkout abandonment for returning users is the top complaint in app reviews.\n\n## Goal\nReturning customers can save a card once and pay with it in a single tap.\n\n## Scope\n- Save a card after a successful payment (opt-in)\n- Choose a default card; select saved cards at checkout\n- Remove saved cards\n\n## Out of scope\n- Wallet payments (covered by HEL-216)\n- Editing card details (remove and re-add instead)\n\n## Acceptance criteria\n- [ ] Given a successful card payment, when "Save this card" is ticked, then the tokenized card appears under Saved payment methods\n- [ ] Given saved cards, when I reach payment, then my default card is preselected\n- [ ] Given an expired card, when checkout loads, then it is marked Expired and cannot be selected\n\n## Notes\n- Use the existing payment provider vault; no raw card data on our servers\n- Supported networks: Visa, Mastercard, Amex',
  },
  split: {
    subtasks: [
      { summary: 'Save card after successful payment (opt-in)', description: 'Checkbox on the payment step, tokenize via the provider vault, persist the token reference.' },
      { summary: 'Select a saved card at checkout', description: 'List saved cards, preselect default, CVC re-entry, expired-card state.' },
      { summary: 'Manage saved payment methods in settings', description: 'View, set default and remove cards; removal deletes the provider token.' },
      { summary: 'Analytics and staged rollout for saved cards', description: 'Events for save/select/remove, feature flag, 10% to 100% rollout plan.' },
    ],
  },
  clarify: {
    questions: [
      'Which card networks must be supported at launch: Visa, Mastercard and Amex only, or local schemes too?',
      'Should saving a card be opt-in (checkbox) or the default for signed-in customers?',
      'Do we require CVC re-entry when paying with a saved card, or is 3-D Secure enough?',
      'How many saved cards can a customer keep, and can they set a default?',
      'Are saved cards shared with the web store through the same customer account?',
    ],
  },
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const find = (key) => ISSUES.find((i) => i.key === key);

function issueReport(key) {
  const issue = find(key);
  const report = scoreIssue(issue, CONFIG);
  return { issue, report, config: CONFIG };
}

export function mockContext() {
  const params = new URLSearchParams(location.search);
  const view = params.get('view') === 'panel' ? 'panel' : 'dashboard';
  return {
    moduleKey: view === 'panel' ? 'refinery-panel' : 'refinery-dashboard',
    siteUrl: 'https://your-site.atlassian.net',
    extension: view === 'panel' ? { issue: { key: params.get('issue') || DEMO_ISSUE, type: 'Story' }, project: { key: 'HEL' } } : { project: { key: 'HEL' } },
    preview: true,
  };
}

export async function mockInvoke(fn, payload) {
  const key = payload.issueKey || DEMO_ISSUE;
  switch (fn) {
    case 'getIssueReport':
      await sleep(350);
      return issueReport(key);
    case 'runAssist': {
      await sleep(900 + Math.random() * 500);
      const t0 = performance.now();
      const out = key === DEMO_ISSUE && AI[payload.kind] ? JSON.parse(JSON.stringify(AI[payload.kind])) : fallbackAssist(payload.kind, find(key));
      return { ...out, source: key === DEMO_ISSUE ? 'ai' : 'template', model: 'claude (Forge LLM)', ms: Math.round(1100 + performance.now() - t0) };
    }
    case 'applyAssist': {
      await sleep(600);
      const issue = find(key);
      const { kind, result } = payload;
      let message = '';
      if (kind === 'acceptance') { issue.descriptionText += `\n\n${result.markdown}`; message = 'Added to the description.'; }
      if (kind === 'rewrite') { issue.descriptionText = result.markdown; if (result.applySummary && result.summary) issue.summary = result.summary; message = 'Description restructured.'; }
      if (kind === 'split') {
        const chosen = (result.subtasks || []).filter((s) => s.selected !== false);
        const keys = chosen.map((_, i) => `HEL-${300 + i}`);
        issue.links += chosen.length;
        issue.storyPoints = Math.min(issue.storyPoints || 5, 5);
        message = `Created ${keys.length} sub-tasks: ${keys.join(', ')}.`;
      }
      if (kind === 'clarify') message = 'Questions posted as a comment.';
      issue.updated = new Date().toISOString();
      return { message, ...issueReport(key) };
    }
    case 'getBacklogReport': {
      await sleep(700);
      const results = ISSUES.map((i) => scoreIssue(i, CONFIG));
      const summary = summarizeBacklog(results, ISSUES);
      const byKey = Object.fromEntries(ISSUES.map((i) => [i.key, i]));
      const today = { day: new Date().toISOString().slice(0, 10), health: summary.health, readyPct: summary.readyPct, count: summary.count, ready: summary.ready };
      return {
        project: { key: 'HEL', name: 'Helios Mobile', avatar: null },
        config: CONFIG,
        isAdmin: true,
        summary: { ...summary, fixNext: summary.fixNext.map((r) => light(byKey[r.key], r)) },
        issues: results.map((r) => light(byKey[r.key], r)),
        history: [...HISTORY, today],
        sampleCount: 0,
        scannedAt: new Date().toISOString(),
      };
    }
    case 'loadSampleBacklog':
      await sleep(900);
      return { created: RAW.length, failed: 0 };
    case 'removeSampleBacklog':
      await sleep(600);
      return { deleted: 0, failed: 0 };
    case 'saveConfig':
      await sleep(400);
      CONFIG = mergeConfig(payload.config);
      return CONFIG;
    default:
      throw new Error(`Unknown function ${fn}`);
  }
}
