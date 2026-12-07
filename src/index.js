import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';
import { scoreIssue, summarizeBacklog } from './shared/score.js';
import { markdownToAdf, appendAdf } from './shared/adf.js';
import { getIssue, getBacklog, updateIssue, addComment, createSubtasks, getProject, createSampleIssues, deleteLabelled, countLabelled } from './backend/jira.js';
import { SAMPLE_ROWS, SAMPLE_LABEL } from './shared/sample.js';
import { getConfig, saveConfig, getHistory, recordSnapshot, knownProjects } from './backend/store.js';
import { runAssist } from './backend/ai.js';

const KEY_RE = /^[A-Z][A-Z0-9_]+-\d+$/;
const PROJECT_RE = /^[A-Z][A-Z0-9_]+$/;

function issueKeyFrom(req) {
  const key = req.context?.extension?.issue?.key || req.payload?.issueKey;
  if (!key || !KEY_RE.test(key)) throw new Error('A valid issue key is required.');
  return key;
}

function projectKeyFrom(req) {
  const key = req.context?.extension?.project?.key || req.payload?.projectKey;
  if (!key || !PROJECT_RE.test(key)) throw new Error('A valid project key is required.');
  return key;
}

const light = (issue, r) => ({
  key: issue.key, summary: issue.summary, type: issue.type, typeIcon: issue.typeIcon, assignee: issue.assignee,
  assigneeAvatar: issue.assigneeAvatar, storyPoints: issue.storyPoints, status: issue.status, priority: issue.priority,
  score: r.score, ready: r.ready, level: r.level, topGap: r.gaps[0] ? { id: r.gaps[0].id, label: r.gaps[0].label, fix: r.gaps[0].fix } : null,
  gaps: r.gaps.slice(0, 4).map((g) => g.label),
  // Compact per-criterion results so the Definition of Ready editor can preview impact instantly.
  c: r.checks.map((c) => [c.id, c.weight, c.earned, c.status]),
});

async function issueReport(key) {
  const issue = await getIssue(key);
  const config = await getConfig(issue.projectKey);
  const report = scoreIssue(issue, config);
  const { descriptionAdf, ...rest } = issue;
  return { issue: rest, report, config };
}

async function backlogReport(projectKey, { asApp = false, limit = 100 } = {}) {
  const [config, issues] = await Promise.all([getConfig(projectKey), getBacklog(projectKey, { asApp, limit })]);
  const results = issues.map((i) => scoreIssue(i, config));
  const summary = summarizeBacklog(results, issues);
  return { config, issues, results, summary };
}

async function canAdminister(projectKey) {
  try {
    const res = await api.asUser().requestJira(route`/rest/api/3/mypermissions?projectKey=${projectKey}&permissions=ADMINISTER_PROJECTS`);
    const data = await res.json();
    return !!data?.permissions?.ADMINISTER_PROJECTS?.havePermission;
  } catch {
    return false;
  }
}

// ---------------- Custom UI resolvers ----------------
const resolver = new Resolver();

resolver.define('getIssueReport', async (req) => issueReport(issueKeyFrom(req)));

resolver.define('runAssist', async (req) => {
  const key = issueKeyFrom(req);
  const kind = req.payload?.kind;
  if (!['acceptance', 'rewrite', 'split', 'clarify'].includes(kind)) throw new Error('Unknown assist.');
  const issue = await getIssue(key);
  return runAssist(kind, issue);
});

resolver.define('applyAssist', async (req) => {
  const key = issueKeyFrom(req);
  const { kind, result } = req.payload || {};
  if (!result) throw new Error('Nothing to apply.');
  let message = '';
  if (kind === 'acceptance') {
    const issue = await getIssue(key);
    await updateIssue(key, { description: appendAdf(issue.descriptionAdf, markdownToAdf(result.markdown)) });
    message = 'Added to the description.';
  } else if (kind === 'rewrite') {
    const fields = { description: markdownToAdf(result.markdown) };
    if (result.applySummary && result.summary) fields.summary = String(result.summary).slice(0, 250);
    await updateIssue(key, fields);
    message = 'Description restructured.';
  } else if (kind === 'split') {
    const chosen = (result.subtasks || []).filter((s) => s.selected !== false);
    const { created, skipped } = await createSubtasks(key, chosen.map((s) => ({ summary: s.summary, descriptionAdf: s.description ? markdownToAdf(s.description) : null })));
    const parts = [];
    if (created.length) parts.push(`Created ${created.length} sub-task${created.length === 1 ? '' : 's'}: ${created.join(', ')}.`);
    if (skipped.length) parts.push(`Skipped ${skipped.length} that already exist${skipped.length === 1 ? 's' : ''}.`);
    message = parts.join(' ') || 'No sub-tasks to create.';
  } else if (kind === 'clarify') {
    const md = `**Refinement questions** (via Refinery)\n${(result.questions || []).map((q) => `- ${q}`).join('\n')}`;
    await addComment(key, markdownToAdf(md));
    message = 'Questions posted as a comment.';
  } else {
    throw new Error('Unknown assist.');
  }
  return { message, ...(await issueReport(key)) };
});

resolver.define('getBacklogReport', async (req) => {
  const projectKey = projectKeyFrom(req);
  const [project, data, isAdmin] = await Promise.all([getProject(projectKey), backlogReport(projectKey), canAdminister(projectKey)]);
  const history = data.summary.count ? await recordSnapshot(projectKey, data.summary) : await getHistory(projectKey);
  const byKey = Object.fromEntries(data.issues.map((i) => [i.key, i]));
  return {
    project,
    config: data.config,
    isAdmin,
    summary: { ...data.summary, fixNext: data.summary.fixNext.map((r) => light(byKey[r.key], r)) },
    issues: data.results.map((r) => light(byKey[r.key], r)),
    history,
    sampleCount: await countLabelled(projectKey, SAMPLE_LABEL).then((k) => k.length, () => 0),
    scannedAt: new Date().toISOString(),
  };
});

// Sample backlog for new users and judges: 22 realistic issues, from sprint-ready to vague.
resolver.define('loadSampleBacklog', async (req) => {
  const projectKey = projectKeyFrom(req);
  if (!(await canAdminister(projectKey))) throw new Error('Only project administrators can load the sample backlog.');
  const rows = SAMPLE_ROWS.map(([, type, summary, who, storyPoints, labels, , , , , description]) => ({ type, summary, owner: who !== null, storyPoints, labels, description }));
  const { created, failed } = await createSampleIssues(projectKey, rows, { label: SAMPLE_LABEL, toAdf: markdownToAdf });
  return { created: created.length, failed };
});

resolver.define('removeSampleBacklog', async (req) => {
  const projectKey = projectKeyFrom(req);
  if (!(await canAdminister(projectKey))) throw new Error('Only project administrators can remove the sample backlog.');
  return deleteLabelled(projectKey, SAMPLE_LABEL);
});

resolver.define('saveConfig', async (req) => {
  const projectKey = projectKeyFrom(req);
  if (!(await canAdminister(projectKey))) throw new Error('Only project administrators can change the Definition of Ready.');
  return saveConfig(projectKey, req.payload?.config || {});
});

export const handler = resolver.getDefinitions();

// ---------------- Rovo agent actions ----------------
const rovoIssueKey = (payload) => {
  const k = String(payload?.issueKey || payload?.context?.jira?.issueKey || '').trim().toUpperCase();
  if (!KEY_RE.test(k)) throw new Error('Please provide a Jira issue key such as PROJ-123.');
  return k;
};
const rovoProjectKey = (payload) => {
  const k = String(payload?.projectKey || payload?.context?.jira?.projectKey || '').trim().toUpperCase();
  if (!PROJECT_RE.test(k)) throw new Error('Please provide a Jira project key such as PROJ.');
  return k;
};

export async function rovoIssueReadiness(payload) {
  const { issue, report } = await issueReport(rovoIssueKey(payload));
  return {
    issueKey: issue.key, summary: issue.summary, type: issue.type, score: report.score, threshold: report.threshold,
    status: report.level.label, sprintReady: report.ready,
    blockers: report.blockers.map((b) => b.label),
    gaps: report.gaps.map((g) => ({ criterion: g.label, pointsLost: g.lost, detail: g.detail, howToFix: g.fix })),
    description: issue.descriptionText.slice(0, 4000),
  };
}

export async function rovoBacklogHealth(payload) {
  const projectKey = rovoProjectKey(payload);
  const { summary, results, issues } = await backlogReport(projectKey, { limit: 100 });
  const byKey = Object.fromEntries(issues.map((i) => [i.key, i]));
  return {
    projectKey, issuesScanned: summary.count, healthIndex: summary.health, averageScore: summary.average,
    sprintReady: summary.ready, sprintReadyPercent: summary.readyPct, sprintReadyStoryPoints: summary.readyPoints,
    distribution: summary.distribution,
    weakestCriteria: summary.criteria.slice(0, 5).map((c) => ({ criterion: c.label, passRatePercent: c.rate })),
    fixNext: results.filter((r) => !r.ready).slice(0, Math.min(25, Number(payload?.limit) || 10)).map((r) => ({
      issueKey: r.key, summary: byKey[r.key].summary, score: r.score, mainGap: r.gaps[0]?.label || null,
    })),
  };
}

export async function rovoUpdateDescription(payload) {
  const key = rovoIssueKey(payload);
  const md = String(payload?.markdown || '').trim();
  if (md.length < 10) throw new Error('Provide the new content in markdown.');
  const mode = String(payload?.mode || 'append').toLowerCase();
  const issue = await getIssue(key);
  const adf = mode === 'replace' ? markdownToAdf(md) : appendAdf(issue.descriptionAdf, markdownToAdf(md));
  await updateIssue(key, { description: adf });
  const { report } = await issueReport(key);
  return { issueKey: key, updated: true, mode, newScore: report.score, sprintReady: report.ready };
}

export async function rovoCreateSubtasks(payload) {
  const key = rovoIssueKey(payload);
  const items = String(payload?.subtasks || '').split(/\n|;/).map((s) => s.replace(/^\s*[-*\d.]+\s*/, '').trim()).filter(Boolean);
  if (items.length < 1) throw new Error('Provide sub-task summaries separated by new lines or semicolons.');
  const { created, skipped } = await createSubtasks(key, items.map((summary) => ({ summary })));
  return { parent: key, created, skippedAsDuplicates: skipped };
}

// ---------------- Daily health snapshot ----------------
export async function dailySnapshot() {
  const projects = await knownProjects();
  for (const p of projects) {
    try {
      const { summary } = await backlogReport(p, { asApp: true, limit: 100 });
      if (summary.count) await recordSnapshot(p, summary);
    } catch (e) {
      console.warn(`Snapshot failed for ${p}:`, e?.message || e);
    }
  }
  return { ok: true, projects: projects.length };
}
