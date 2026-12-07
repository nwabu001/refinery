import { useEffect, useMemo, useState } from 'preact/hooks';
import { call, openIssue, askCoach } from './api.js';
import { Ring, Lozenge, ScoreChip, Avatar, TypeIcon, Icon, useToast, Toast, timeAgo, scoreTone } from './ui.jsx';
import { CRITERIA, levelFor } from '../../../src/shared/score.js';
const logoUrl = 'logo.svg';
const LEVELS = [
  ['ready', 'Sprint-ready'], ['blocked', 'Blocked by DoR'], ['almost', 'Almost ready'], ['needs', 'Needs work'], ['not', 'Not ready'],
];

export default function Dashboard({ context }) {
  const projectKey = context?.extension?.project?.key;
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState(() => { try { return localStorage.getItem('rf:tab') || 'overview'; } catch { return 'overview'; } });
  const [toast, setToast] = useToast();

  const load = async () => {
    setLoading(true);
    try {
      setData(await call('getBacklogReport', { projectKey }));
      setError(null);
    } catch (e) {
      setError(e.message || String(e));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, [projectKey]);
  useEffect(() => { try { localStorage.setItem('rf:tab', tab); } catch { /* ignore */ } }, [tab]);

  return (
    <div class="dash">
      <header class="topbar">
        <span class="brand"><img src={logoUrl} alt="" /><span class="brand-name">Refinery</span></span>
        {data?.project && (
          <span class="proj hide-sm">
            <span aria-hidden="true">/</span>
            {data.project.avatar && <img src={data.project.avatar} alt="" />}
            {data.project.name}
          </span>
        )}
        <nav class="tabs" role="tablist" aria-label="Refinery sections">
          {[['overview', 'Overview'], ['backlog', 'Backlog'], ['dor', 'Definition of Ready']].map(([id, label]) => (
            <button key={id} class="tab" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{label}</button>
          ))}
        </nav>
        <span class="grow" />
        {data && <span class="muted hide-sm" style={{ fontSize: 12 }}>Scanned {timeAgo(data.scannedAt)} · {data.summary.count} issues</span>}
        <button class="btn sm" onClick={load} disabled={loading}>{loading ? <span class="spinner" /> : <Icon.refresh />} Rescan</button>
      </header>

      <main class="content">
        {error && <div class="callout danger" style={{ marginTop: 0 }}>{error}</div>}
        {!data && !error && <DashSkeleton />}
        {data && data.summary.count === 0 && (
          <div class="card empty">
            <img src={logoUrl} alt="" />
            <h3>No open work to refine</h3>
            <p>Refinery scores unresolved issues in this project. Create a few issues and rescan, or load a sample backlog to see it at work.</p>
            <SampleBacklog data={data} projectKey={projectKey} onDone={(msg) => { setToast(msg); load(); }} compact />
          </div>
        )}
        {data && data.isAdmin && data.summary.count > 0 && data.summary.count < 10 && !data.sampleCount && tab === 'overview' && (
          <div class="card sample-hint">
            <div class="grow"><b>Only {data.summary.count} open issue{data.summary.count === 1 ? '' : 's'} here.</b> <span class="subtle">Load a sample backlog to see Refinery on a realistic one: scores, gaps and one-click AI fixes. Removable in one click.</span></div>
            <SampleBacklog data={data} projectKey={projectKey} onDone={(msg) => { setToast(msg); load(); }} compact />
          </div>
        )}
        {data && data.summary.count > 0 && tab === 'overview' && <Overview data={data} projectKey={projectKey} />}
        {data && data.summary.count > 0 && tab === 'backlog' && <Backlog data={data} />}
        {data && tab === 'dor' && <DorSettings data={data} projectKey={projectKey} onSaved={(cfg) => { setToast('Definition of Ready saved. Rescanning…'); load(); }} />}
        {data && tab === 'dor' && data.isAdmin && <div class="card" style={{ marginTop: 16 }}><SampleBacklog data={data} projectKey={projectKey} onDone={(msg) => { setToast(msg); load(); }} /></div>}
      </main>
      <Toast msg={toast} />
    </div>
  );
}

function verdict(s) {
  if (s.health >= 80) return 'Your backlog is in great shape. The top of the queue is ready to pull.';
  if (s.health >= 60) return 'Close. A short refinement session on the top items will get you there.';
  if (s.health >= 40) return 'Sprint planning will stall on unclear work. Refine the top of the backlog first.';
  return 'Most upcoming work is not ready. Book a refinement session before planning.';
}

function Overview({ data, projectKey }) {
  const s = data.summary;
  const hist = data.history || [];
  const prev = hist.length > 7 ? hist[hist.length - 8] : hist[0];
  const dHealth = prev ? s.health - prev.health : 0;
  const dReady = prev ? s.readyPct - prev.readyPct : 0;
  const totalPoints = data.issues.reduce((a, i) => a + (i.storyPoints || 0), 0);

  return (
    <>
      <section class="hero">
        <div class="card health-card">
          <Ring value={s.health} size={164} stroke={14} threshold={data.config.threshold} caption="Health index" />
          <div style={{ marginTop: 12 }}><Lozenge tone={scoreTone(s.health, data.config.threshold)}>{levelFor(s.health, s.health >= data.config.threshold, data.config.threshold).label.replace('Sprint-ready', 'Healthy')}</Lozenge></div>
          <p class="verdict">{verdict(s)}</p>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
          <div class="kpis">
            <Kpi label="Sprint-ready issues" value={`${s.ready}`} unit={` / ${s.count}`} foot={<><Trend d={dReady} suffix="%" /> {s.readyPct}% of backlog</>} />
            <Kpi label="Ready story points" value={s.readyPoints} unit={totalPoints ? ` / ${totalPoints}` : ''} foot={<>Capacity you can plan today</>} />
            <Kpi label="Average readiness" value={s.average} unit="/100" foot={<><Trend d={dHealth} /> health vs last week</>} />
          </div>
          <div class="card trend">
            <div class="row"><h3 class="grow">Readiness over time</h3>
              <span class="legend" style={{ marginTop: 0 }}><span><i style={{ background: 'var(--rf-accent)' }} />Health index</span><span><i style={{ background: 'var(--rf-accent-2)' }} />% sprint-ready</span></span>
            </div>
            <p class="card-sub">Snapshotted daily, so you can see refinement pay off.</p>
            <TrendChart points={hist} threshold={data.config.threshold} />
          </div>
        </div>
      </section>

      <section class="grid-2">
        <div class="card">
          <div class="row"><h3 class="grow">Refine next</h3><button class="btn subtle sm" onClick={() => askCoach(`What should we refine in ${projectKey} before sprint planning?`)}><Icon.chat /> Plan with Coach</button></div>
          <p class="card-sub">Not-ready issues in backlog order. The top is what your team pulls next.</p>
          <ul class="fix-list">
            {s.fixNext.slice(0, 8).map((i) => (
              <li class="fix-item" key={i.key} onClick={() => openIssue(i.key)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && openIssue(i.key)}>
                <span class="rank">#{data.issues.findIndex((x) => x.key === i.key) + 1}</span>
                <div style={{ minWidth: 0 }}>
                  <div class="issue-cell"><TypeIcon type={i.type} src={i.typeIcon} /><span class="issue-key">{i.key}</span><span class="fix-sum ellipsis">{i.summary}</span></div>
                  {i.topGap && <div class="fix-gap">Missing: {i.gaps.slice(0, 3).join(' · ')}</div>}
                </div>
                <ScoreChip score={i.score} threshold={data.config.threshold} />
              </li>
            ))}
            {s.fixNext.length === 0 && <li class="callout success">Every open issue is sprint-ready.</li>}
          </ul>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div class="card">
            <h3>Readiness mix</h3>
            <p class="card-sub">{s.count} open issues by status.</p>
            <div class="distbar" role="img" aria-label="Distribution of readiness levels">
              {LEVELS.map(([id]) => s.distribution[id] ? <span key={id} class={`c-${id}`} style={{ width: `${(s.distribution[id] / s.count) * 100}%` }} title={`${s.distribution[id]} ${id}`} /> : null)}
            </div>
            <div class="legend">
              {LEVELS.map(([id, label]) => s.distribution[id] ? <span key={id}><i class={`c-${id}`} />{label} <b class="tnum">{s.distribution[id]}</b></span> : null)}
            </div>
          </div>
          <div class="card">
            <h3>Where readiness is lost</h3>
            <p class="card-sub">Pass rate per Definition of Ready check, worst first.</p>
            <div class="bars">
              {s.criteria.slice(0, 6).map((c) => (
                <div class="bar-row" key={c.id}>
                  <span class="ellipsis">{c.label}</span>
                  <div class="bar-track"><div class="bar-fill" style={{ width: `${c.rate}%`, background: c.rate >= 75 ? 'var(--rf-success-bold)' : c.rate >= 50 ? 'var(--rf-info-bold)' : c.rate >= 30 ? '#F38A3F' : 'var(--rf-danger-bold)' }} /></div>
                  <span class="tnum subtle" style={{ textAlign: 'right' }}>{c.rate}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section class="card" style={{ marginTop: 16 }}>
        <h3>Readiness by owner</h3>
        <p class="card-sub">Spot who needs refinement support, or which work has no owner at all.</p>
        <table class="table">
          <thead><tr><th>Owner</th><th>Open</th><th>Sprint-ready</th><th class="hide-sm">Average score</th></tr></thead>
          <tbody>
            {s.byAssignee.map((p) => (
              <tr key={p.name} style={{ cursor: 'default' }}>
                <td><span class="row"><Avatar name={p.name === 'Unassigned' ? null : p.name} />{p.name}</span></td>
                <td class="tnum">{p.count}</td>
                <td class="tnum">{p.ready} <span class="muted">({Math.round((p.ready / p.count) * 100)}%)</span></td>
                <td class="hide-sm"><span class="row"><div class="bar-track" style={{ width: 120 }}><div class="bar-fill" style={{ width: `${p.avg}%`, background: 'var(--rf-accent)' }} /></div><span class="tnum">{p.avg}</span></span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}

const Kpi = ({ label, value, unit, foot }) => (
  <div class="card kpi">
    <div class="kpi-label">{label}</div>
    <div class="kpi-value">{value}<span class="muted" style={{ fontSize: 16, fontWeight: 600 }}>{unit}</span></div>
    <div class="kpi-foot">{foot}</div>
  </div>
);

const Trend = ({ d, suffix = '' }) => d === 0 ? <span class="muted">±0{suffix}</span> : <span class={d > 0 ? 'up' : 'down'}>{d > 0 ? '▲' : '▼'} {Math.abs(d)}{suffix}</span>;

function TrendChart({ points, threshold }) {
  const pts = points.slice(-30);
  if (pts.length < 2) {
    return <div class="empty" style={{ padding: 24 }}><p class="muted" style={{ margin: 0 }}>The trend appears after the second daily snapshot.</p></div>;
  }
  const W = 640, H = 180, P = { l: 28, r: 8, t: 8, b: 22 };
  const x = (i) => P.l + (i / (pts.length - 1)) * (W - P.l - P.r);
  const y = (v) => P.t + (1 - v / 100) * (H - P.t - P.b);
  const path = (k) => pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[k]).toFixed(1)}`).join(' ');
  const area = `${path('health')} L${x(pts.length - 1)},${y(0)} L${x(0)},${y(0)} Z`;
  const last = pts[pts.length - 1];
  const fmt = (d) => new Date(d + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Health index trend, now ${last.health}`}>
      <defs>
        <linearGradient id="rf-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7B8CFF" stop-opacity=".28" /><stop offset="1" stop-color="#7B8CFF" stop-opacity="0" /></linearGradient>
      </defs>
      {[0, 25, 50, 75, 100].map((v) => (
        <g key={v}><line class="grid-line" x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} /><text class="axis" x={P.l - 6} y={y(v) + 3} text-anchor="end">{v}</text></g>
      ))}
      <line x1={P.l} x2={W - P.r} y1={y(threshold)} y2={y(threshold)} stroke="var(--rf-success-bold)" stroke-dasharray="4 4" stroke-width="1" opacity=".7" />
      <text class="axis" x={W - P.r} y={y(threshold) - 4} text-anchor="end" style={{ fill: 'var(--rf-success)' }}>Ready threshold {threshold}</text>
      <path d={area} fill="url(#rf-area)" />
      <path d={path('readyPct')} fill="none" stroke="var(--rf-accent-2)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />
      <path d={path('health')} fill="none" stroke="var(--rf-accent)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />
      <circle cx={x(pts.length - 1)} cy={y(last.health)} r="4" fill="var(--rf-accent)" stroke="var(--rf-surface-raised)" stroke-width="2" />
      {[0, Math.floor((pts.length - 1) / 2), pts.length - 1].map((i) => (
        <text key={i} class="axis" x={x(i)} y={H - 4} text-anchor={i === 0 ? 'start' : i === pts.length - 1 ? 'end' : 'middle'}>{fmt(pts[i].day)}</text>
      ))}
    </svg>
  );
}

function Backlog({ data }) {
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState({ k: 'rank', dir: 1 });
  const rows = useMemo(() => {
    let r = data.issues.map((i, idx) => ({ ...i, rank: idx + 1 }));
    if (filter === 'ready') r = r.filter((i) => i.ready);
    if (filter === 'not') r = r.filter((i) => !i.ready);
    if (q.trim()) {
      const t = q.toLowerCase();
      r = r.filter((i) => i.key.toLowerCase().includes(t) || i.summary.toLowerCase().includes(t) || (i.assignee || '').toLowerCase().includes(t));
    }
    const k = sort.k;
    return r.sort((a, b) => ((a[k] ?? -1) > (b[k] ?? -1) ? 1 : (a[k] ?? -1) < (b[k] ?? -1) ? -1 : 0) * sort.dir);
  }, [data, filter, q, sort]);
  const th = (k, label, cls = '') => (
    <th class={`sortable ${cls}`} onClick={() => setSort((s) => ({ k, dir: s.k === k ? -s.dir : 1 }))} aria-sort={sort.k === k ? (sort.dir > 0 ? 'ascending' : 'descending') : 'none'}>
      {label}{sort.k === k ? (sort.dir > 0 ? ' ↑' : ' ↓') : ''}
    </th>
  );
  return (
    <div class="card">
      <div class="toolbar">
        <input class="search" type="search" placeholder="Search issues or people" value={q} onInput={(e) => setQ(e.currentTarget.value)} aria-label="Search issues" />
        <div class="seg" role="group" aria-label="Filter">
          {[['all', `All ${data.issues.length}`], ['not', `Not ready ${data.issues.filter((i) => !i.ready).length}`], ['ready', `Ready ${data.summary.ready}`]].map(([id, label]) => (
            <button key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>
          ))}
        </div>
      </div>
      <div style={{ overflowX: 'auto' }}>
        <table class="table">
          <thead><tr>{th('rank', '#')}{th('key', 'Issue')}{th('score', 'Score')}<th class="hide-sm">Status</th><th class="hide-sm">Gaps</th>{th('storyPoints', 'SP', 'hide-sm')}<th class="hide-sm">Owner</th></tr></thead>
          <tbody>
            {rows.map((i) => (
              <tr key={i.key} onClick={() => openIssue(i.key)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && openIssue(i.key)}>
                <td class="rank" style={{ textAlign: 'left' }}>{i.rank}</td>
                <td style={{ maxWidth: 420 }}><div class="issue-cell"><TypeIcon type={i.type} src={i.typeIcon} /><span class="issue-key">{i.key}</span><span class="ellipsis">{i.summary}</span></div></td>
                <td><ScoreChip score={i.score} threshold={data.config.threshold} /></td>
                <td class="hide-sm"><Lozenge tone={i.level.tone}>{i.level.label}</Lozenge></td>
                <td class="hide-sm"><div class="gap-tags">{i.gaps.slice(0, 3).map((g) => <span class="gap-tag" key={g}>{g}</span>)}</div></td>
                <td class="tnum hide-sm">{i.storyPoints ?? <span class="muted">–</span>}</td>
                <td class="hide-sm"><Avatar name={i.assignee} src={i.assigneeAvatar} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <div class="empty"><p>No issues match.</p></div>}
      </div>
    </div>
  );
}

// Re-score every issue in the browser with a draft config, using the compact per-check results.
function simulate(issues, cfg) {
  let ready = 0;
  let sum = 0;
  issues.forEach((i) => {
    let w = 0, e = 0, blocked = false;
    (i.c || []).forEach(([id, weight, earned, status]) => {
      const opt = cfg.criteria[id];
      if (!opt?.enabled || status === 'na') return;
      w += weight; e += earned;
      if (opt.required && status === 'fail') blocked = true;
    });
    const score = w ? Math.round((e / w) * 100) : 0;
    sum += score;
    if (score >= cfg.threshold && !blocked) ready++;
  });
  return { ready, avg: issues.length ? Math.round(sum / issues.length) : 0 };
}

function DorSettings({ data, projectKey, onSaved }) {
  const [cfg, setCfg] = useState(() => JSON.parse(JSON.stringify(data.config)));
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState(null);
  const sim = useMemo(() => simulate(data.issues, cfg), [data, cfg]);
  const base = useMemo(() => simulate(data.issues, data.config), [data]);
  const dirty = JSON.stringify(cfg) !== JSON.stringify(data.config);
  const disabled = !data.isAdmin;
  const setCrit = (id, patch) => setCfg((c) => ({ ...c, criteria: { ...c.criteria, [id]: { ...c.criteria[id], ...patch } } }));

  const save = async () => {
    setSaving(true); setErr(null);
    try { onSaved(await call('saveConfig', { projectKey, config: cfg })); } catch (e) { setErr(e.message || String(e)); } finally { setSaving(false); }
  };

  return (
    <div class="settings">
      <div class="card">
        <h3>Definition of Ready</h3>
        <p class="card-sub">Agree as a team what "ready" means. Refinery scores every issue against it. {disabled && <b>Only project admins can change it.</b>}</p>

        <div class="section-title" style={{ marginTop: 4 }}>Ready threshold</div>
        <div class="row">
          <input type="range" min="50" max="100" step="5" value={cfg.threshold} disabled={disabled} onInput={(e) => setCfg({ ...cfg, threshold: +e.currentTarget.value })} aria-label="Ready threshold" />
          <span class="chip tone-success" style={{ minWidth: 48 }}>{cfg.threshold}</span>
        </div>
        <div class="row wrap" style={{ gap: 24, marginTop: 12 }}>
          <label class="row">Max story points per issue <input class="num-input" type="number" min="1" max="40" value={cfg.maxPoints} disabled={disabled} onInput={(e) => setCfg({ ...cfg, maxPoints: +e.currentTarget.value })} /></label>
          <label class="row">Stale after (days) <input class="num-input" type="number" min="7" max="365" value={cfg.staleDays} disabled={disabled} onInput={(e) => setCfg({ ...cfg, staleDays: +e.currentTarget.value })} /></label>
        </div>

        <div class="section-title">Checks</div>
        <div class="crit-row" style={{ paddingTop: 0, borderBottom: '2px solid var(--rf-border)' }}>
          <span class="muted" style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase' }}>Check</span>
          <span class="muted crit-w" style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase' }}>Weight</span>
          <span class="muted" style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase' }}>Enabled</span>
          <span class="muted" style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase' }}>Required</span>
        </div>
        {CRITERIA.map((c) => (
          <div class="crit-row" key={c.id}>
            <div><b style={{ fontWeight: 600 }}>{c.label}</b><div class="muted" style={{ fontSize: 12 }}>{c.group}{c.id === 'repro' ? ' · bugs only' : c.id === 'acceptance' ? ' · stories and tasks' : ''}</div></div>
            <span class="tnum subtle crit-w">{c.weight}</span>
            <label class="toggle"><input type="checkbox" checked={cfg.criteria[c.id].enabled} disabled={disabled} onChange={(e) => setCrit(c.id, { enabled: e.currentTarget.checked, required: e.currentTarget.checked && cfg.criteria[c.id].required })} /><span /><span class="sr-only">Enable {c.label}</span></label>
            <label class="toggle"><input type="checkbox" checked={cfg.criteria[c.id].required} disabled={disabled || !cfg.criteria[c.id].enabled} onChange={(e) => setCrit(c.id, { required: e.currentTarget.checked })} /><span /><span class="sr-only">Require {c.label}</span></label>
          </div>
        ))}
        {err && <div class="callout danger">{err}</div>}
      </div>

      <div class="card impact">
        <h3>Live impact</h3>
        <p class="card-sub">How your backlog scores with these settings, before you save.</p>
        <div class="big">{sim.ready}<span class="muted" style={{ fontSize: 20 }}> / {data.issues.length}</span></div>
        <div class="subtle">issues sprint-ready {sim.ready !== base.ready && <Trend d={sim.ready - base.ready} />}</div>
        <div class="distbar" style={{ marginTop: 14 }}><span class="c-ready" style={{ width: `${(sim.ready / Math.max(1, data.issues.length)) * 100}%` }} /></div>
        <div class="row" style={{ marginTop: 16 }}>
          <span class="subtle grow">Average score</span><b class="tnum">{sim.avg}</b>{sim.avg !== base.avg && <Trend d={sim.avg - base.avg} />}
        </div>
        <div class="row" style={{ marginTop: 20, gap: 8 }}>
          <button class="btn subtle" disabled={!dirty || saving} onClick={() => setCfg(JSON.parse(JSON.stringify(data.config)))}>Reset</button>
          <span class="grow" />
          <button class="btn primary" disabled={!dirty || saving || disabled} onClick={save}>{saving ? <span class="spinner" /> : null} Save changes</button>
        </div>
      </div>
    </div>
  );
}

// Loads (or removes) 22 realistic sample issues, so a new project shows real scores and AI fixes at once.
function SampleBacklog({ data, projectKey, onDone, compact = false }) {
  const [busy, setBusy] = useState(false);
  const [armed, setArmed] = useState(false);
  const [err, setErr] = useState(null);
  const has = (data.sampleCount || 0) > 0;
  const run = async () => {
    if (!armed) { setArmed(true); return; }
    setBusy(true); setErr(null);
    try {
      if (has) {
        const r = await call('removeSampleBacklog', { projectKey });
        onDone(`Removed ${r.deleted} sample issue${r.deleted === 1 ? '' : 's'}.${r.failed ? ` ${r.failed} could not be deleted.` : ''}`);
      } else {
        const r = await call('loadSampleBacklog', { projectKey });
        onDone(`Created ${r.created} sample issues. Scoring them now…${r.failed ? ` ${r.failed} could not be created.` : ''}`);
      }
    } catch (e) {
      setErr(e.message || String(e));
    } finally {
      setBusy(false); setArmed(false);
    }
  };
  if (!data.isAdmin) return compact ? <p class="muted" style={{ fontSize: 12 }}>A project admin can load a sample backlog here.</p> : null;
  return (
    <div style={compact ? { marginTop: 8 } : {}}>
      {!compact && <h3>Sample backlog</h3>}
      {!compact && <p class="card-sub">{has
        ? `${data.sampleCount} sample issues (label "refinery-sample") are in this project. Remove them when you are done exploring.`
        : 'Add 22 realistic issues, from sprint-ready to vague, labelled "refinery-sample" so you can remove them in one click.'}</p>}
      <div class="row" style={{ gap: 8, justifyContent: compact ? 'center' : 'flex-start' }}>
        <button class={`btn ${has ? 'subtle' : 'primary'}`} disabled={busy} onClick={run}>
          {busy ? <span class="spinner" /> : null}
          {armed ? (has ? 'Confirm: delete sample issues' : 'Confirm: create 22 issues') : (has ? 'Remove sample issues' : 'Load sample backlog')}
        </button>
        {armed && !busy && <button class="btn subtle" onClick={() => setArmed(false)}>Cancel</button>}
      </div>
      {err && <div class="callout danger">{err}</div>}
    </div>
  );
}

function DashSkeleton() {
  return (
    <div class="hero" aria-busy="true">
      <div class="card health-card"><div class="skeleton" style={{ width: 164, height: 164, borderRadius: '50%' }} /></div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div class="kpis">{[0, 1, 2].map((i) => <div key={i} class="card"><div class="skeleton" style={{ height: 70 }} /></div>)}</div>
        <div class="card"><div class="skeleton" style={{ height: 200 }} /></div>
      </div>
    </div>
  );
}
