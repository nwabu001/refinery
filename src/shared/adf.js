// Atlassian Document Format helpers: ADF -> plain text, and a small Markdown subset -> ADF.
// Shared by the Forge backend and the Custom UI (pure, dependency free).

export function adfToText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  const out = [];
  walk(node, out, { listDepth: 0 });
  return out.join('').replace(/\n{3,}/g, '\n\n').trim();
}

function walk(node, out, ctx) {
  if (!node) return;
  switch (node.type) {
    case 'text':
      out.push(node.text || '');
      return;
    case 'hardBreak':
      out.push('\n');
      return;
    case 'mention':
      out.push(node.attrs?.text || '@user');
      return;
    case 'emoji':
      out.push(node.attrs?.text || node.attrs?.shortName || '');
      return;
    case 'inlineCard':
    case 'blockCard':
      out.push(node.attrs?.url || '');
      return;
    case 'heading':
      out.push('\n' + '#'.repeat(node.attrs?.level || 2) + ' ');
      children(node, out, ctx);
      out.push('\n');
      return;
    case 'paragraph':
      children(node, out, ctx);
      out.push('\n');
      return;
    case 'bulletList':
    case 'orderedList':
      children(node, out, { ...ctx, listDepth: ctx.listDepth + 1, ordered: node.type === 'orderedList' });
      return;
    case 'listItem':
      out.push('  '.repeat(Math.max(0, ctx.listDepth - 1)) + (ctx.ordered ? '1. ' : '- '));
      children(node, out, ctx);
      return;
    case 'taskList':
      children(node, out, { ...ctx, listDepth: ctx.listDepth + 1 });
      return;
    case 'taskItem':
      out.push((node.attrs?.state === 'DONE' ? '- [x] ' : '- [ ] '));
      children(node, out, ctx);
      out.push('\n');
      return;
    case 'codeBlock':
      out.push('\n```\n');
      children(node, out, ctx);
      out.push('\n```\n');
      return;
    case 'rule':
      out.push('\n---\n');
      return;
    case 'table':
    case 'tableRow':
      children(node, out, ctx);
      out.push('\n');
      return;
    case 'tableCell':
    case 'tableHeader':
      children(node, out, ctx);
      out.push(' | ');
      return;
    default:
      children(node, out, ctx);
  }
}

function children(node, out, ctx) {
  (node.content || []).forEach((c) => walk(c, out, ctx));
}

// ---------- Markdown subset -> ADF ----------

function inline(text) {
  // Supports **bold**, `code` and plain text.
  const nodes = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let last = 0;
  let m;
  while ((m = re.exec(text))) {
    if (m.index > last) nodes.push({ type: 'text', text: text.slice(last, m.index) });
    const tok = m[0];
    if (tok.startsWith('**')) nodes.push({ type: 'text', text: tok.slice(2, -2), marks: [{ type: 'strong' }] });
    else nodes.push({ type: 'text', text: tok.slice(1, -1), marks: [{ type: 'code' }] });
    last = m.index + tok.length;
  }
  if (last < text.length) nodes.push({ type: 'text', text: text.slice(last) });
  return nodes.filter((n) => n.text);
}

export function markdownToAdf(md) {
  const lines = String(md || '').replace(/\r/g, '').split('\n');
  const content = [];
  let list = null;
  const flush = () => {
    if (list) content.push(list);
    list = null;
  };
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      flush();
      continue;
    }
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    const bullet = line.match(/^\s*(?:[-*]|\d+\.)\s+(?:\[( |x|X)\]\s+)?(.*)$/);
    if (h) {
      flush();
      content.push({ type: 'heading', attrs: { level: Math.min(6, Math.max(2, h[1].length)) }, content: inline(h[2]) });
    } else if (bullet) {
      if (!list) list = { type: 'bulletList', content: [] };
      const prefix = bullet[1] !== undefined ? (bullet[1].trim() ? '☑ ' : '☐ ') : '';
      list.content.push({ type: 'listItem', content: [{ type: 'paragraph', content: inline(prefix + bullet[2]) }] });
    } else {
      flush();
      content.push({ type: 'paragraph', content: inline(line.trim()) });
    }
  }
  flush();
  return { type: 'doc', version: 1, content };
}

export function appendAdf(existing, addition) {
  const base = existing && existing.type === 'doc' ? existing : { type: 'doc', version: 1, content: [] };
  return { type: 'doc', version: 1, content: [...(base.content || []), ...(addition.content || [])] };
}
