// Prompts for the AI assists, plus deterministic fallbacks so every action still works
// when the Forge LLM module is unavailable on a site.

import { findVagueTerms } from './score.js';

export const ASSISTS = {
  acceptance: { label: 'Draft acceptance criteria', verb: 'Append to description' },
  rewrite: { label: 'Restructure description', verb: 'Replace description' },
  split: { label: 'Suggest a split', verb: 'Create sub-tasks' },
  clarify: { label: 'Questions for the reporter', verb: 'Post as comment' },
};

const SYSTEM = `You are Refinery, a senior agile coach embedded in Jira. You turn rough tickets into sprint-ready work.
Rules: be concrete and testable; never invent product facts that are not implied by the ticket; prefer numbers, names and thresholds over adjectives;
keep the team's terminology; write in the same language as the ticket. Respond with JSON only, no prose, no code fences.`;

export function buildPrompt(kind, issue) {
  const bug = /bug|defect|incident/i.test(issue.type || '');
  const ticket = `Ticket ${issue.key} (${issue.type})\nSummary: ${issue.summary}\nDescription:\n${(issue.descriptionText || '(empty)').slice(0, 6000)}`;
  const tasks = {
    acceptance: bug
      ? `Write a reproduction section for this bug. Return {"markdown": string} where markdown has headings "## Steps to reproduce" (numbered list), "## Expected result", "## Actual result", "## Environment". Use placeholders like <browser/version> only where facts are unknown.`
      : `Write 3-6 acceptance criteria. Return {"markdown": string} where markdown starts with "## Acceptance criteria" followed by checklist bullets "- [ ] Given ..., when ..., then ...". Cover the happy path, one edge case and one failure case.`,
    rewrite: `Restructure the description so any engineer could pick it up. Return {"summary": string (<= 12 words, outcome-focused), "markdown": string} with headings "## Context", "## Goal", "## Scope", "## Out of scope", "## ${bug ? 'Steps to reproduce' : 'Acceptance criteria'}", "## Notes". Preserve every fact, link and name from the original.`,
    split: `Split this into 2-6 vertical slices that each deliver user-visible value and can ship independently. Return {"subtasks": [{"summary": string, "description": string}]}. Summaries <= 10 words, descriptions <= 25 words. Name each slice after the user-visible outcome, not a technical layer.`,
    clarify: `List the 3-6 most important open questions that block estimating or testing this ticket. Return {"questions": [string]}. Each question must be specific and answerable.`,
  };
  return [
    { role: 'system', content: SYSTEM },
    { role: 'user', content: `${ticket}\n\nTask: ${tasks[kind]}` },
  ];
}

export function parseJson(text) {
  if (!text) return null;
  const s = String(text).replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  try { return JSON.parse(s); } catch { /* fall through */ }
  const m = s.match(/\{[\s\S]*\}/);
  if (m) { try { return JSON.parse(m[0]); } catch { /* ignore */ } }
  const arr = s.match(/\[[\s\S]*\]/);
  if (arr) { try { return JSON.parse(arr[0]); } catch { /* ignore */ } }
  return null;
}

// Accepts the common shapes models return and maps them onto what the UI expects.
export function normalizeAssist(kind, out) {
  if (out == null) return null;
  if (kind === 'split') {
    const list = Array.isArray(out) ? out : out.subtasks || out.slices || out.items || out.tasks || out.stories;
    if (!Array.isArray(list)) return null;
    const subtasks = list
      .map((s) => (typeof s === 'string' ? { summary: s } : { summary: s?.summary || s?.title || s?.name, description: s?.description || s?.details || '' }))
      .filter((s) => s.summary && String(s.summary).trim())
      .map((s) => ({ summary: String(s.summary).trim(), description: String(s.description || '').trim() }));
    return { subtasks };
  }
  if (kind === 'clarify') {
    const list = Array.isArray(out) ? out : out.questions;
    return Array.isArray(list) ? { questions: list.map((q) => (typeof q === 'string' ? q : q?.question || q?.text)).filter(Boolean) } : null;
  }
  if (typeof out === 'string') return { markdown: out };
  return out;
}

const clean = (s) => String(s || '').replace(/[.\s]+$/, '').trim();

function subject(summary) {
  const s = clean(summary).replace(/^(as an? [^,]+, )?(i want( to)?|we need( to)?|need to|should)\s+/i, '');
  return s.charAt(0).toLowerCase() + s.slice(1);
}

export function fallbackAssist(kind, issue) {
  const subj = subject(issue.summary || 'this change');
  const bug = /bug|defect|incident/i.test(issue.type || '');
  if (kind === 'acceptance') {
    if (bug) {
      return { markdown: `## Steps to reproduce\n1. Go to <page or screen>\n2. <action that triggers the problem>\n3. Observe the result\n\n## Expected result\n<what should happen>\n\n## Actual result\n<what happens instead, include error text>\n\n## Environment\n<browser/app version, OS, account type>` };
    }
    return {
      markdown: `## Acceptance criteria\n- [ ] Given a signed-in user, when they ${subj}, then the result is saved and visible immediately\n- [ ] Given invalid or missing input, when they submit, then a clear inline error explains how to fix it\n- [ ] Given a failure on the server, when the request fails, then no data is lost and the user can retry\n- [ ] The change is covered by automated tests and documented for support`,
    };
  }
  if (kind === 'rewrite') {
    const original = (issue.descriptionText || '').trim();
    return {
      summary: clean(issue.summary),
      markdown: `## Context\n${original ? original.split('\n').slice(0, 6).join('\n') : '<Why this matters now, and who asked for it>'}\n\n## Goal\n${clean(issue.summary)}.\n\n## Scope\n- <in scope item>\n\n## Out of scope\n- <explicitly excluded item>\n\n## ${bug ? 'Steps to reproduce' : 'Acceptance criteria'}\n${bug ? '1. <step>' : `- [ ] Given <context>, when <action>, then <outcome>`}\n\n## Notes\n- <links, designs, related tickets>`,
    };
  }
  if (kind === 'split') {
    const base = clean(issue.summary);
    return {
      subtasks: [
        { summary: `${base}: data model and API`, description: 'Backend contract, persistence and validation.' },
        { summary: `${base}: user interface`, description: 'Happy-path UI wired to the API, behind a feature flag.' },
        { summary: `${base}: edge cases and errors`, description: 'Empty, invalid and failure states with clear messaging.' },
        { summary: `${base}: tests and rollout`, description: 'Automated tests, docs and staged rollout.' },
      ],
    };
  }
  if (kind === 'clarify') {
    const vague = findVagueTerms(`${issue.summary}\n${issue.descriptionText}`).slice(0, 3);
    const qs = vague.map((v) => `What exactly does "${v.term}" mean here? Can we state it as a number or a rule?`);
    qs.push('Who is the primary user, and what problem does this solve for them?');
    qs.push('How will we know this is done? What would QA check?');
    if (bug) qs.push('Which environment and version does this happen on, and how often?');
    else qs.push('What is explicitly out of scope for this ticket?');
    return { questions: qs.slice(0, 6) };
  }
  return {};
}
