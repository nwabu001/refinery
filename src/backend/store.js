import { kvs } from '@forge/kvs';
import { mergeConfig } from '../shared/score.js';

const cfgKey = (p) => `config:${p}`;
const histKey = (p) => `history:${p}`;
const PROJECTS_KEY = 'meta:projects';
const MAX_POINTS = 90;

export async function getConfig(projectKey) {
  return mergeConfig(projectKey ? await kvs.get(cfgKey(projectKey)).catch(() => null) : null);
}

export async function saveConfig(projectKey, cfg) {
  const merged = mergeConfig(cfg);
  merged.threshold = Math.max(40, Math.min(100, Math.round(Number(merged.threshold) || 80)));
  merged.staleDays = Math.max(7, Math.min(365, Math.round(Number(merged.staleDays) || 90)));
  merged.maxPoints = Math.max(1, Math.min(40, Math.round(Number(merged.maxPoints) || 8)));
  await kvs.set(cfgKey(projectKey), merged);
  return merged;
}

export async function getHistory(projectKey) {
  return (await kvs.get(histKey(projectKey)).catch(() => null)) || [];
}

// One point per day per project; the latest scan of the day wins.
export async function recordSnapshot(projectKey, summary) {
  const day = new Date().toISOString().slice(0, 10);
  const hist = await getHistory(projectKey);
  const point = { day, health: summary.health, readyPct: summary.readyPct, count: summary.count, ready: summary.ready };
  const next = [...hist.filter((h) => h.day !== day), point].sort((a, b) => a.day.localeCompare(b.day)).slice(-MAX_POINTS);
  await kvs.set(histKey(projectKey), next);
  await rememberProject(projectKey);
  return next;
}

export async function rememberProject(projectKey) {
  const list = (await kvs.get(PROJECTS_KEY).catch(() => null)) || [];
  if (!list.includes(projectKey)) await kvs.set(PROJECTS_KEY, [...list, projectKey].slice(-200));
}

export async function knownProjects() {
  return (await kvs.get(PROJECTS_KEY).catch(() => null)) || [];
}
