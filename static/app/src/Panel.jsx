import { useEffect, useState, useCallback, useRef } from 'preact/hooks';
import { call, onIssueChanged, askCoach, flag } from './api.js';
import { Ring, Lozenge, Icon, Markdown, useToast, Toast } from './ui.jsx';
import { ASSISTS } from '../../../src/shared/assist.js';

const ASSIST_META = {
  acceptance: { icon: Icon.list, hint: 'Testable Given/When/Then' },
  rewrite: { icon: Icon.layout, hint: 'Context, scope, criteria' },
  split: { icon: Icon.split, hint: 'Vertical, shippable slices' },
  clarify: { icon: Icon.question, hint: 'Unblock estimation' },
};

export default function Panel({ context }) {
  const issueKey = context?.extension?.issue?.key;
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [delta, setDelta] = useState(null);
  const [assist, setAssist] = useState(null); // { kind, loading, result, editing, applying }
  const [showAll, setShowAll] = useState(false);
  const [toast, setToast] = useToast();

  const load = useCallback(async (prevScore) => {
    try {
      const d = await call('getIssueReport', { issueKey });
      setData(d);
      setError(null);
      if (prevScore != null && d.report.score !== prevScore) setDelta(d.report.score - prevScore);
    } catch (e) {
      setError(e.message || String(e));
    }
  }, [issueKey]);

  useEffect(() => { load(); }, [load]);
  const scoreRef = useRef(null);
  scoreRef.current = data?.report?.score ?? null;
  useEffect(() => onIssueChanged(() => load(scoreRef.current)), [load]);

  const runAssist = async (kind) => {
    setAssist({ kind, loading: true });
    try {
      const result = await call('runAssist', { issueKey, kind });
      if (kind === 'split') result.subtasks = (result.subtasks || []).map((s) => ({ ...s, selected: true }));
      if (kind === 'rewrite') result.applySummary = false;
      setAssist({ kind, result });
    } catch (e) {
      setAssist(null);
      const msg = `Could not run the assist: ${e.message || e}`;
      flag('Refinery', msg, 'error');
      setToast(msg);
    }
  };

  const apply = async () => {
    const prev = data.report.score;
    setAssist((a) => ({ ...a, applying: true }));
    try {
      const res = await call('applyAssist', { issueKey, kind: assist.kind, result: assist.result });
      setData(res);
      setAssist(null);
      if (res.report.score !== prev) setDelta(res.report.score - prev);
      flag('Refinery', res.message, 'success');
      setToast(res.message);
    } catch (e) {
      const msg = `Could not apply: ${e.message || e}`;
      setAssist((a) => ({ ...a, applying: false, error: msg }));
      flag('Refinery', msg, 'error');
      setToast(msg);
    }
  };

  if (error) return <div class="panel"><div class="callout danger">{error}</div><button class="btn sm" style={{ marginTop: 8 }} onClick={() => load()}>Try again</button></div>;
  if (!data) return <PanelSkeleton />;

  const { report, issue } = data;
  const bug = /bug|defect|incident/i.test(issue.type);
  const recommended = report.gaps.find((g) => g.ai)?.ai;
  const applicable = report.checks.filter((c) => c.status !== 'na');
  const visible = showAll ? applicable : applicable.filter((c) => c.status !== 'pass');
  const toGo = Math.max(0, report.threshold - report.score);

  return (
    <div class="panel">
      <div class="panel-hero">
        <Ring value={report.score} size={84} threshold={report.threshold} caption="Ready" />
        <div class="grow">
          <div class="row wrap">
            <Lozenge tone={report.level.tone}>{report.level.label}</Lozenge>
            {delta != null && delta !== 0 && <span class="delta" key={report.score}>{delta > 0 ? `+${delta}` : delta} pts</span>}
          </div>
          <h2 style={{ marginTop: 6 }}>
            {report.ready ? 'Ready for sprint planning' : report.blockers.length ? `Blocked by ${report.blockers.length} required check${report.blockers.length > 1 ? 's' : ''}` : `${toGo} points to sprint-ready`}
          </h2>
          <p>{report.ready ? 'Meets your Definition of Ready. Nice work.' : report.gaps[0] ? `Biggest win: ${report.gaps[0].label.toLowerCase()} (+${Math.round(report.gaps[0].lost)} pts).` : ''}</p>
        </div>
      </div>

      {report.blockers.length > 0 && (
        <div class="callout danger"><Icon.cross /><div><b>Required by your Definition of Ready:</b> {report.blockers.map((b) => b.label).join(', ')}.</div></div>
      )}

      <div class="section-title row"><span class="grow">Refine with AI</span><span class="badge-ai"><Icon.sparkle size={11} /> Forge LLM</span></div>
      <div class="assists">
        {Object.entries(ASSISTS).map(([kind, a]) => {
          const M = ASSIST_META[kind];
          const label = kind === 'acceptance' && bug ? 'Draft repro steps' : a.label;
          return (
            <button key={kind} class={`assist ${recommended === kind ? 'recommended' : ''}`} onClick={() => runAssist(kind)} disabled={assist?.loading}>
              <span class="assist-ico"><M.icon /></span>
              <span><b>{label}</b><span>{recommended === kind ? 'Recommended' : M.hint}</span></span>
            </button>
          );
        })}
      </div>

      {assist && <AssistDrawer assist={assist} setAssist={setAssist} onApply={apply} bug={bug} />}

      <div class="section-title row">
        <span class="grow">{showAll ? 'All checks' : `To fix (${visible.length})`}</span>
        <button class="btn subtle sm" onClick={() => setShowAll(!showAll)}>{showAll ? 'Only gaps' : `Show all ${applicable.length}`}</button>
      </div>
      {visible.length === 0 ? (
        <div class="callout success"><Icon.check /> Every check passes.</div>
      ) : (
        <ul class="checks">
          {visible.map((c) => (
            <li class={`check ${c.status}`} key={c.id}>
              <span class="check-ico">{c.status === 'pass' ? <Icon.check /> : c.status === 'partial' ? <Icon.partial /> : <Icon.cross />}</span>
              <div class="grow">
                <div class="row">
                  <span class="check-title grow">{c.label}{c.required && <span class="req">Required</span>}</span>
                  <span class="pts">{Math.round(c.earned)}/{c.weight}</span>
                </div>
                <div class="check-detail">{c.detail}</div>
                {c.fix && <div class="check-fix">{c.fix}</div>}
                {c.ai && c.status !== 'pass' && (
                  <button class="btn subtle sm" style={{ marginTop: 6, marginLeft: -8, color: 'var(--rf-discovery)' }} onClick={() => runAssist(c.ai)}>
                    <Icon.sparkle size={12} /> Fix with AI
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <div class="row" style={{ marginTop: 14 }}>
        <button class="btn sm" onClick={() => askCoach(`Is ${issue.key} ready for the sprint? Help me refine it.`)}><Icon.chat /> Ask Refinery Coach</button>
        <span class="grow" />
        <button class="btn subtle sm" onClick={() => load(report.score)} title="Re-score"><Icon.refresh /> Re-score</button>
      </div>
      <Toast msg={toast} />
    </div>
  );
}

function AssistDrawer({ assist, setAssist, onApply, bug }) {
  const { kind, loading, result, editing, applying } = assist;
  const title = kind === 'acceptance' && bug ? 'Reproduction steps' : ASSISTS[kind].label;
  const update = (patch) => setAssist((a) => ({ ...a, result: { ...a.result, ...patch } }));

  return (
    <div class="drawer" aria-live="polite">
      <div class="drawer-head">
        <span class="badge-ai"><Icon.sparkle size={11} /> {title}</span>
        <span class="grow" />
        {result && <span class="muted" style={{ fontSize: 11 }}>{result.source === 'ai' ? `AI · ${(result.ms / 1000).toFixed(1)}s` : 'Smart template'}</span>}
        <button class="btn subtle sm icon" aria-label="Close" onClick={() => setAssist(null)}><Icon.cross /></button>
      </div>
      <div class="drawer-body">
        {loading && (
          <div>
            <div class="row subtle" style={{ marginBottom: 12 }}><span class="spinner" style={{ color: 'var(--rf-accent)' }} /> Reading the ticket and drafting…</div>
            {[92, 78, 85, 60].map((w, i) => <div key={i} class="skeleton" style={{ height: 12, width: `${w}%`, marginBottom: 10 }} />)}
          </div>
        )}
        {assist.error && <div class="callout danger" style={{ marginTop: 0, marginBottom: 10 }}>{assist.error}</div>}
        {result && result.note && <div class="callout info" style={{ marginTop: 0, marginBottom: 10 }}>{result.note}</div>}
        {result && (kind === 'acceptance' || kind === 'rewrite') && (
          editing
            ? <textarea class="editor" value={result.markdown} onInput={(e) => update({ markdown: e.currentTarget.value })} aria-label="Edit draft" />
            : <Markdown text={result.markdown} />
        )}
        {result && kind === 'rewrite' && result.summary && (
          <label class="row" style={{ marginTop: 12, fontSize: 13 }}>
            <input type="checkbox" checked={result.applySummary} onChange={(e) => update({ applySummary: e.currentTarget.checked })} />
            <span>Also rename to <b>“{result.summary}”</b></span>
          </label>
        )}
        {result && kind === 'split' && (
          <div>
            {(result.subtasks || []).map((s, i) => (
              <div class="split-item" key={i}>
                <input type="checkbox" checked={s.selected} aria-label={`Include ${s.summary}`}
                  onChange={(e) => update({ subtasks: result.subtasks.map((x, j) => (j === i ? { ...x, selected: e.currentTarget.checked } : x)) })} />
                <div class="grow">
                  <input type="text" value={s.summary} aria-label="Sub-task summary"
                    onInput={(e) => update({ subtasks: result.subtasks.map((x, j) => (j === i ? { ...x, summary: e.currentTarget.value } : x)) })} />
                  {s.description && <p>{s.description}</p>}
                </div>
              </div>
            ))}
          </div>
        )}
        {result && kind === 'clarify' && (
          <ol style={{ margin: 0, paddingLeft: 20, fontSize: 13 }}>
            {(result.questions || []).map((q, i) => <li key={i} style={{ margin: '6px 0' }}>{q}</li>)}
          </ol>
        )}
      </div>
      {result && (
        <div class="drawer-foot">
          {(kind === 'acceptance' || kind === 'rewrite') && (
            <button class="btn subtle sm" onClick={() => setAssist((a) => ({ ...a, editing: !a.editing }))}>{editing ? 'Preview' : 'Edit'}</button>
          )}
          <span class="grow" />
          <button class="btn subtle sm" onClick={() => setAssist(null)}>Discard</button>
          <button class="btn magic sm" onClick={onApply} disabled={applying || (kind === 'split' && !result.subtasks?.some((s) => s.selected))}>
            {applying ? <span class="spinner" /> : <Icon.check />} {ASSISTS[kind].verb}
          </button>
        </div>
      )}
    </div>
  );
}

function PanelSkeleton() {
  return (
    <div class="panel" aria-busy="true">
      <div class="panel-hero">
        <div class="skeleton" style={{ width: 84, height: 84, borderRadius: '50%' }} />
        <div class="grow">
          <div class="skeleton" style={{ width: 90, height: 18, marginBottom: 10 }} />
          <div class="skeleton" style={{ width: '70%', height: 18, marginBottom: 8 }} />
          <div class="skeleton" style={{ width: '50%', height: 14 }} />
        </div>
      </div>
      <div class="assists">{[0, 1, 2, 3].map((i) => <div key={i} class="skeleton" style={{ height: 50 }} />)}</div>
    </div>
  );
}
