import { useEffect, useState } from 'preact/hooks';

export const toneColor = {
  success: 'var(--rf-success-bold)',
  warning: '#E2B203',
  information: 'var(--rf-info-bold)',
  danger: 'var(--rf-danger-bold)',
};

export function scoreTone(score, threshold = 80) {
  if (score >= threshold) return 'success';
  if (score >= 60) return 'information';
  if (score >= 40) return 'warning';
  return 'danger';
}

export function Ring({ value, size = 88, stroke = 8, tone, caption, threshold }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(value));
    return () => cancelAnimationFrame(id);
  }, [value]);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const t = tone || scoreTone(value, threshold);
  const tick = threshold ? threshold / 100 : null;
  return (
    <div class="ring" style={{ width: size, height: size }} role="img" aria-label={`Score ${value} out of 100`}>
      <svg width={size} height={size}>
        <circle class="ring-track" cx={size / 2} cy={size / 2} r={r} fill="none" stroke-width={stroke} />
        <circle class="ring-value" cx={size / 2} cy={size / 2} r={r} fill="none" stroke={toneColor[t]} stroke-width={stroke}
          stroke-linecap="round" stroke-dasharray={c} stroke-dashoffset={c * (1 - shown / 100)} />
        {tick && (
          <line x1={size / 2 + (r - stroke) * Math.cos(tick * 2 * Math.PI)} y1={size / 2 + (r - stroke) * Math.sin(tick * 2 * Math.PI)}
            x2={size / 2 + (r + stroke) * Math.cos(tick * 2 * Math.PI)} y2={size / 2 + (r + stroke) * Math.sin(tick * 2 * Math.PI)}
            stroke="var(--rf-text-subtlest)" stroke-width="2" stroke-linecap="round" opacity=".6" />
        )}
      </svg>
      <div class="ring-label">
        <div>
          <span class="ring-num" style={{ fontSize: Math.round(size * 0.3) }}>{value}</span>
          {caption && <span class="ring-cap">{caption}</span>}
        </div>
      </div>
    </div>
  );
}

export const Lozenge = ({ tone = 'neutral', children }) => <span class={`lozenge tone-${tone}`}>{children}</span>;

export const ScoreChip = ({ score, threshold }) => <span class={`chip tone-${scoreTone(score, threshold)}`}>{score}</span>;

const COLORS = ['#6D3BFF', '#0C66E4', '#1F845A', '#C9372C', '#B65C02', '#5E4DB2', '#206A83', '#943D73'];
export function Avatar({ name, src }) {
  if (src) return <img class="avatar" src={src} alt="" />;
  if (!name) return <span class="avatar" style={{ background: 'var(--ds-background-neutral-bold, #8590A2)' }} title="Unassigned">?</span>;
  const initials = name.split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return <span class="avatar" style={{ background: COLORS[h % COLORS.length] }} title={name}>{initials}</span>;
}

const TYPE_COLORS = { story: '#63BA3C', bug: '#E5493A', task: '#4BADE8', epic: '#904EE2', 'sub-task': '#4BADE8', subtask: '#4BADE8' };
export function TypeIcon({ type, src }) {
  if (src) return <img src={src} alt={type} width="16" height="16" />;
  const t = (type || 'task').toLowerCase();
  const bg = TYPE_COLORS[t] || '#4BADE8';
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-label={type} role="img" style={{ flex: 'none' }}>
      <rect width="16" height="16" rx="3" fill={bg} />
      {t === 'bug' ? <circle cx="8" cy="8" r="3.2" fill="#fff" /> : t === 'story' ? <path d="M5 4h6v8.5L8 10.5 5 12.5z" fill="#fff" /> : <path d="M4.5 8.2l2.2 2.2 4.8-4.8" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round" />}
    </svg>
  );
}

export const Icon = {
  check: () => <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 6.2 5 8.5 9.5 3.5" /></svg>,
  partial: () => <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor"><rect x="2.5" y="5" width="7" height="2" rx="1" /></svg>,
  cross: () => <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 3l6 6M9 3 3 9" /></svg>,
  sparkle: (p) => <svg width={p?.size || 16} height={p?.size || 16} viewBox="0 0 16 16" fill="currentColor"><path d="M8 0.8l1.6 4.3 4.3 1.6-4.3 1.6L8 12.6 6.4 8.3 2.1 6.7l4.3-1.6zM13 10.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" /></svg>,
  list: () => <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M6 4h7M6 8h7M6 12h7" /><path d="M2.5 4l.8.8L4.8 3.3M2.5 8l.8.8 1.5-1.5M2.5 12l.8.8 1.5-1.5" /></svg>,
  layout: () => <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="2" y="2.5" width="12" height="11" rx="2" /><path d="M2 6h12M6.5 6v7.5" /></svg>,
  split: () => <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2v4M8 6l-4 4v4M8 6l4 4v4" /></svg>,
  question: () => <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z" stroke-linejoin="round" /><path d="M6.6 5.6a1.5 1.5 0 1 1 2 1.4c-.4.2-.6.5-.6.9" /><circle cx="8" cy="9.3" r=".4" fill="currentColor" /></svg>,
  refresh: () => <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9" /><path d="M13.5 2.5v3h-3" /></svg>,
  chat: () => <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M2.5 3h11v7.5H8L4.5 13v-2.5h-2z" /></svg>,
  external: () => <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M5 2H2.5v7.5H10V7M7 2h3v3M10 2 5.5 6.5" /></svg>,
};

// Minimal markdown renderer for previews (headings, bullets, checkboxes, bold, code).
export function Markdown({ text }) {
  const blocks = [];
  let list = null;
  String(text || '').split('\n').forEach((line, i) => {
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    const b = line.match(/^\s*(?:[-*]|\d+\.)\s+(?:\[( |x|X)\]\s+)?(.*)$/);
    if (b) {
      if (!list) { list = []; blocks.push({ t: 'ul', items: list }); }
      list.push({ box: b[1] !== undefined, text: b[2] });
      return;
    }
    list = null;
    if (h) blocks.push({ t: 'h', text: h[2] });
    else if (line.trim()) blocks.push({ t: 'p', text: line });
  });
  const inline = (s) => s.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, i) =>
    part.startsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : part.startsWith('`') ? <code key={i}>{part.slice(1, -1)}</code> : part);
  return (
    <div class="md">
      {blocks.map((bl, i) => bl.t === 'h' ? <h3 key={i}>{inline(bl.text)}</h3> : bl.t === 'p' ? <p key={i}>{inline(bl.text)}</p> : (
        <ul key={i}>{bl.items.map((it, j) => <li key={j} style={it.box ? { listStyle: 'none', marginLeft: -18 } : null}>{it.box ? '☐ ' : ''}{inline(it.text)}</li>)}</ul>
      ))}
    </div>
  );
}

export function useToast() {
  const [msg, setMsg] = useState(null);
  useEffect(() => {
    const on = (e) => setMsg(e.detail);
    window.addEventListener('rf:toast', on);
    return () => window.removeEventListener('rf:toast', on);
  }, []);
  useEffect(() => {
    if (!msg) return undefined;
    const t = setTimeout(() => setMsg(null), 3200);
    return () => clearTimeout(t);
  }, [msg]);
  return [msg, setMsg];
}

export const Toast = ({ msg }) => (msg ? <div class="toast" role="status">{msg}</div> : null);

export function timeAgo(iso) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}
