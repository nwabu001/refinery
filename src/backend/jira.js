import api, { route } from '@forge/api';
import { kvs } from '@forge/kvs';
import { adfToText } from '../shared/adf.js';

const FIELD_CACHE_KEY = 'meta:estimation-fields';
const FIELD_TTL = 6 * 3600 * 1000;

function client(asApp) {
  return asApp ? api.asApp() : api.asUser();
}

async function jira(path, { asApp = false, method = 'GET', body } = {}) {
  const res = await client(asApp).requestJira(path, {
    method,
    headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    const err = new Error(`Jira ${method} failed (${res.status}): ${text.slice(0, 300)}`);
    err.status = res.status;
    throw err;
  }
  return res.status === 204 ? null : res.json();
}

// Story point fields differ per site (company-managed vs team-managed), so discover them once.
export async function estimationFields(asApp) {
  const cached = await kvs.get(FIELD_CACHE_KEY).catch(() => null);
  if (cached && Date.now() - cached.at < FIELD_TTL) return cached.ids;
  const fields = await jira(route`/rest/api/3/field`, { asApp });
  const ids = fields
    .filter((f) => /^(story point estimate|story points|story point|sp)$/i.test(f.name || '') || f.schema?.custom?.endsWith(':jsw-story-points'))
    .map((f) => f.id);
  await kvs.set(FIELD_CACHE_KEY, { at: Date.now(), ids }).catch(() => {});
  return ids;
}

const BASE_FIELDS = ['summary', 'description', 'issuetype', 'assignee', 'priority', 'labels', 'components', 'parent', 'issuelinks', 'updated', 'status', 'timeoriginalestimate', 'project'];

export function normalize(raw, spFields = []) {
  const f = raw.fields || {};
  let sp = null;
  for (const id of spFields) {
    if (typeof f[id] === 'number') { sp = f[id]; break; }
  }
  return {
    key: raw.key,
    id: raw.id,
    summary: f.summary || '',
    descriptionText: adfToText(f.description),
    descriptionAdf: f.description || null,
    type: f.issuetype?.name || 'Task',
    typeIcon: f.issuetype?.iconUrl || null,
    isSubtask: !!f.issuetype?.subtask,
    assignee: f.assignee?.displayName || null,
    assigneeAvatar: f.assignee?.avatarUrls?.['24x24'] || null,
    priority: f.priority?.name || null,
    labels: f.labels || [],
    components: (f.components || []).map((c) => c.name),
    parent: f.parent?.key || null,
    links: (f.issuelinks || []).length,
    storyPoints: sp,
    originalEstimate: f.timeoriginalestimate || null,
    updated: f.updated,
    status: f.status?.name || '',
    statusCategory: f.status?.statusCategory?.key || '',
    projectKey: f.project?.key || null,
    projectId: f.project?.id || null,
  };
}

export async function getIssue(key, { asApp = false } = {}) {
  const sp = await estimationFields(asApp);
  const fields = [...BASE_FIELDS, ...sp].join(',');
  const raw = await jira(route`/rest/api/3/issue/${key}?fields=${fields}`, { asApp });
  return normalize(raw, sp);
}

// Unresolved work in backlog order (rank), the order the team will actually pull it.
export async function getBacklog(projectKey, { asApp = false, limit = 100 } = {}) {
  const sp = await estimationFields(asApp);
  const fields = [...BASE_FIELDS, ...sp];
  const jql = `project = "${projectKey.replace(/"/g, '')}" AND statusCategory != Done AND issuetype not in (Epic) ORDER BY Rank ASC`;
  const out = [];
  let nextPageToken;
  while (out.length < limit) {
    const body = { jql, fields, maxResults: Math.min(100, limit - out.length), ...(nextPageToken ? { nextPageToken } : {}) };
    const page = await jira(route`/rest/api/3/search/jql`, { asApp, method: 'POST', body });
    (page.issues || []).forEach((i) => out.push(normalize(i, sp)));
    if (!page.nextPageToken || !(page.issues || []).length) break;
    nextPageToken = page.nextPageToken;
  }
  return out;
}

export async function updateIssue(key, fields) {
  return jira(route`/rest/api/3/issue/${key}`, { method: 'PUT', body: { fields } });
}

export async function addComment(key, adf) {
  return jira(route`/rest/api/3/issue/${key}/comment`, { method: 'POST', body: { body: adf } });
}

const norm = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();

// Creates sub-tasks under parentKey. Summaries that already exist as sub-tasks of the
// parent (or repeat within the request) are skipped, so applying a split twice is safe.
export async function createSubtasks(parentKey, subtasks) {
  const parent = await jira(route`/rest/api/3/issue/${parentKey}?fields=project,subtasks`);
  const projectId = parent.fields.project.id;
  const seen = new Set((parent.fields.subtasks || []).map((s) => norm(s.fields?.summary)));
  const fresh = [];
  const skipped = [];
  for (const s of subtasks) {
    const n = norm(s.summary);
    if (!n) continue;
    if (seen.has(n)) { skipped.push(String(s.summary)); continue; }
    seen.add(n);
    fresh.push(s);
  }
  if (!fresh.length) return { created: [], skipped };
  const types = await jira(route`/rest/api/3/issuetype/project?projectId=${projectId}`).catch(() => null);
  const subtaskType = (types || []).find((t) => t.subtask);
  if (!subtaskType) throw new Error('This project has no sub-task issue type enabled.');
  const issueUpdates = fresh.slice(0, 10).map((s) => ({
    fields: {
      project: { id: projectId },
      parent: { key: parentKey },
      issuetype: { id: subtaskType.id },
      summary: String(s.summary).slice(0, 250),
      ...(s.descriptionAdf ? { description: s.descriptionAdf } : {}),
    },
  }));
  const res = await jira(route`/rest/api/3/issue/bulk`, { method: 'POST', body: { issueUpdates } });
  return { created: (res.issues || []).map((i) => i.key), skipped };
}

export async function getProject(projectKey, { asApp = false } = {}) {
  const p = await jira(route`/rest/api/3/project/${projectKey}`, { asApp });
  return { key: p.key, id: p.id, name: p.name, avatar: p.avatarUrls?.['48x48'] || null };
}
