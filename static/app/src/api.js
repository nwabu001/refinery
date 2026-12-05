// Runtime adapter: real Forge bridge inside Jira, an in-browser simulation everywhere else.
// The bridge is loaded lazily because it throws at import time outside an Atlassian product.
import { mockInvoke, mockContext } from './mock.js';

export const inForge = typeof window !== 'undefined' && !!window.__bridge && !/[?&]preview\b/.test(location.search);

let bridgePromise = null;
const B = () => (bridgePromise ||= import('@forge/bridge'));

export async function getContext() {
  if (!inForge) return mockContext();
  return (await B()).view.getContext();
}

export async function enableTheme() {
  if (!inForge) {
    const dark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.setAttribute('data-color-mode', dark ? 'dark' : 'light');
    return;
  }
  try { await (await B()).view.theme.enable(); } catch { /* older hosts */ }
}

export async function call(fn, payload = {}) {
  if (!inForge) return mockInvoke(fn, payload);
  return (await B()).invoke(fn, payload);
}

export async function openIssue(key) {
  if (inForge) {
    try { return await (await B()).router.open(`/browse/${key}`); } catch { /* fall through */ }
  }
  window.dispatchEvent(new CustomEvent('rf:open-issue', { detail: key }));
  return null;
}

export async function askCoach(prompt) {
  if (!inForge) {
    window.dispatchEvent(new CustomEvent('rf:toast', { detail: 'In Jira, this opens Rovo Chat with Refinery Coach.' }));
    return false;
  }
  try {
    await (await B()).rovo.open({ type: 'forge', agentKey: 'refinery-coach', agentName: 'Refinery Coach', prompt });
    return true;
  } catch {
    window.dispatchEvent(new CustomEvent('rf:toast', { detail: 'Rovo is not enabled on this site yet.' }));
    return false;
  }
}

export async function flag(title, description, type = 'success') {
  if (!inForge) return;
  try { (await B()).showFlag({ id: Date.now(), title, description, type, isAutoDismiss: true }); } catch { /* ignore */ }
}

export function onIssueChanged(cb) {
  if (!inForge) return () => {};
  let sub = null;
  let active = true;
  B().then((b) => b.events?.on('JIRA_ISSUE_CHANGED', () => active && cb()))
    .then((s) => { sub = s; if (!active) sub?.unsubscribe?.(); })
    .catch(() => {});
  return () => { active = false; sub?.unsubscribe?.(); };
}
