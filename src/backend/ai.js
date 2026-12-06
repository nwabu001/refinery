import { chat, list } from '@forge/llm';
import { buildPrompt, parseJson, normalizeAssist, fallbackAssist } from '../shared/assist.js';

let modelCache = null;

// Pick the best available fast model at runtime instead of hard-coding an ID that may be retired.
async function pickModel() {
  if (modelCache && Date.now() - modelCache.at < 3600_000) return modelCache.model;
  const { models = [] } = await list();
  const active = models.filter((m) => m.status === 'active');
  const pref = ['sonnet', 'haiku', 'opus'];
  active.sort((a, b) => pref.indexOf(a.class) - pref.indexOf(b.class) || String(b.model).localeCompare(String(a.model)));
  const model = active[0]?.model;
  if (!model) throw new Error('No active Forge LLM model available');
  modelCache = { at: Date.now(), model };
  return model;
}

function textOf(response) {
  const msg = response?.choices?.[0]?.message;
  if (!msg) return '';
  if (typeof msg.content === 'string') return msg.content;
  if (Array.isArray(msg.content)) return msg.content.map((p) => p.text || '').join('');
  return '';
}

function valid(kind, out) {
  if (!out) return false;
  if (kind === 'acceptance') return typeof out.markdown === 'string' && out.markdown.length > 20;
  if (kind === 'rewrite') return typeof out.markdown === 'string' && out.markdown.length > 40;
  if (kind === 'split') return Array.isArray(out.subtasks) && out.subtasks.length >= 2 && out.subtasks.every((s) => s && s.summary);
  if (kind === 'clarify') return Array.isArray(out.questions) && out.questions.length > 0;
  return false;
}

export async function runAssist(kind, issue) {
  const started = Date.now();
  try {
    const model = await pickModel();
    const response = await chat({ model, messages: buildPrompt(kind, issue), max_completion_tokens: 2500 });
    const text = textOf(response);
    const out = normalizeAssist(kind, parseJson(text));
    if (valid(kind, out)) {
      return { ...out, source: 'ai', model, ms: Date.now() - started };
    }
    console.warn(`AI ${kind} output rejected (model ${model}, finish ${response?.choices?.[0]?.finish_reason}, ${text.length} chars): ${text.slice(0, 300)}`);
    return { ...fallbackAssist(kind, issue), source: 'template', note: 'The AI response could not be parsed, so a template was used.', ms: Date.now() - started };
  } catch (e) {
    console.warn('Forge LLM unavailable, using template', e?.message || e);
    return { ...fallbackAssist(kind, issue), source: 'template', note: 'Forge LLM is not available on this site, so a smart template was used.', ms: Date.now() - started };
  }
}
