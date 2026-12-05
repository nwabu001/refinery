import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { getContext, enableTheme, inForge } from './api.js';
import Panel from './Panel.jsx';
import Dashboard from './Dashboard.jsx';
import { TypeIcon } from './ui.jsx';

function App() {
  const [ctx, setCtx] = useState(null);
  const [err, setErr] = useState(null);
  useEffect(() => {
    enableTheme();
    getContext().then(setCtx).catch((e) => setErr(e.message || String(e)));
  }, []);
  if (err) return <div class="callout danger" style={{ margin: 16 }}>Refinery could not start: {err}</div>;
  if (!ctx) return null;
  if (!inForge) return <Preview initial={ctx} />;
  return ctx.moduleKey === 'refinery-panel' ? <Panel context={ctx} /> : <Dashboard context={ctx} />;
}

// Interactive product preview outside Jira, running the real engine on a sample backlog.
function Preview({ initial }) {
  const [view, setView] = useState(initial.moduleKey === 'refinery-panel' ? 'panel' : 'dashboard');
  const [issue, setIssue] = useState(initial.extension?.issue?.key || 'HEL-214');
  useEffect(() => {
    const on = (e) => { setIssue(e.detail); setView('panel'); window.scrollTo(0, 0); };
    window.addEventListener('rf:open-issue', on);
    return () => window.removeEventListener('rf:open-issue', on);
  }, []);
  const ctx = view === 'panel'
    ? { ...initial, moduleKey: 'refinery-panel', extension: { issue: { key: issue }, project: { key: 'HEL' } } }
    : { ...initial, moduleKey: 'refinery-dashboard', extension: { project: { key: 'HEL' } } };
  return (
    <>
      <div class="demo-banner">
        <span class="hide-sm">Interactive preview with a sample Jira backlog</span>
        <div class="demo-switch" role="group" aria-label="Preview view">
          <button aria-pressed={view === 'dashboard'} onClick={() => setView('dashboard')}>Project dashboard</button>
          <button aria-pressed={view === 'panel'} onClick={() => setView('panel')}>Issue panel</button>
        </div>
      </div>
      {view === 'dashboard' ? <Dashboard key="d" context={ctx} /> : (
        <div style={{ padding: '0 16px' }}>
          <div class="demo-issue-frame">
            <div class="demo-issue-head">
              <TypeIcon type="Story" />
              <span class="issue-key">{issue}</span>
              <span class="grow" />
              <button class="btn subtle sm" onClick={() => setView('dashboard')}>← Back to dashboard</button>
            </div>
            <div class="row" style={{ marginBottom: 8 }}><img src="logo.svg" width="16" height="16" alt="" style={{ borderRadius: 4 }} /><b style={{ fontSize: 13 }}>Refinery · Readiness</b></div>
            <Panel key={issue} context={ctx} />
          </div>
        </div>
      )}
    </>
  );
}

render(<App />, document.getElementById('root'));
