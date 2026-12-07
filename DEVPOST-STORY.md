## Inspiration

Every team we have worked with has a Definition of Ready somewhere in Confluence, and almost nobody checks it. Sprint planning then stalls on the same questions: what does done mean, how do we test it, is it too big? We wanted the Definition of Ready to be alive inside Jira: measured on every ticket, visible to the whole team, and fixable without another meeting.

## What it does

- **Readiness score on every issue.** Refinery scores each Jira issue from 0 to 100 against 10 readiness checks, and explains every point with how to fix it. Required checks act as hard gates.
- **One-click AI refinement with Forge LLM.** Draft acceptance criteria in Given/When/Then, restructure a vague description, split a big story into vertical slices that become real sub-tasks, or post clarifying questions as a comment. Everything is previewed and editable before anything is written to Jira.
- **Backlog health dashboard.** A health index weighted to the top of the backlog, sprint-ready story points, a daily trend, where readiness is lost, readiness by owner and a ranked "Refine next" list.
- **Your own Definition of Ready.** Each project sets its threshold, weights and required checks, with a live impact preview before saving.
- **Refinery Coach, a Rovo agent.** It reads the same scores, answers "is this ready?", plans a refinement session and, with approval, writes fixes back to Jira (four actions: issue readiness, backlog health, update description, create sub-tasks).

## How we built it

Atlassian Forge with Custom UI (Preact, Atlassian design tokens, light and dark themes), Forge resolvers, Forge KVS, a scheduled trigger for daily snapshots, Forge LLM for writing, and a Rovo agent with four actions. The scoring engine is pure JavaScript shared by the backend, the Rovo actions and the UI, so scores are identical everywhere and the settings page can preview the impact of a change instantly. There are no external services, so all data stays on Atlassian (Runs on Atlassian).

## Challenges we ran into

- Story point fields differ between company-managed and team-managed projects, so Refinery discovers them at runtime.
- Turning AI output into clean Atlassian Document Format, safely appended to existing descriptions.
- Keeping scores explainable: every check reports what it found and what to do, instead of a black-box AI grade.

## Accomplishments that we're proud of

Readiness scoring that is instant and free, with AI used only where it adds value. A full product loop: measure, fix in one click, and watch backlog health trend up.

## What we learned

Teams do not need another report. They need the fix to sit next to the problem. Putting the AI action directly on the failing check made refinement feel like a single step.

## What's next for Refinery

Publish to the Atlassian Marketplace, import a Definition of Ready from Confluence, sprint-planning gates (warn when a not-ready issue enters a sprint), and Jira Service Management templates for incident tickets.
