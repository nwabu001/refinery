<p align="center"><img src="static/app/public/logo.svg" width="72" height="72" alt="Refinery logo"></p>

<h1 align="center">Refinery</h1>
<p align="center"><b>Every ticket, sprint-ready.</b><br>AI backlog refinement for Jira, built on Atlassian Forge with Forge LLM and Rovo.</p>

---

## For judges: try it in 3 minutes

Tested end to end on a brand-new Jira Cloud site (Dec 8, 2026).

1. **Install** from the installation link on any Jira Cloud site. Nothing to configure: no API keys, no external services.
2. **Open any space**, then the **Refinery** tab in the space navigation.
3. **Few issues?** Click **Load sample backlog** at the top of the Overview. It adds 22 realistic issues, from sprint-ready to vague, all labelled `refinery-sample`. You can remove them in one click on the Definition of Ready tab.
4. **Overview:** health index, ready story points, where readiness is lost and a ranked *Refine next* list. The **Backlog** tab scores every issue.
5. **Issue panel:** open *Improve search*, click the **Apps** icon under the issue title and choose **Refinery · Readiness**. Then click **Draft acceptance criteria**. Forge LLM drafts Given/When/Then criteria in about 10 seconds, and nothing is written until you click **Append to description**. The score then jumps.
6. **Split:** on the 21-point *Referral program* story, click **Suggest a split**, then **Create sub-tasks** to create real sub-tasks. Running it twice skips duplicates.
7. **Definition of Ready tab:** change the threshold, weights or required checks. *Live impact* shows the effect before you save.

Refinery Coach (the Rovo agent) appears in Rovo Chat on sites where Rovo is enabled.

## The problem

Sprint planning stalls on unclear tickets. Teams spend hours in refinement meetings asking the same questions: *What does "done" mean? How do we test this? Is it too big? Who owns it?* Tickets with no acceptance criteria, vague wording ("make it fast", "etc") and hidden dependencies slip into sprints, then turn into rework, carry-over and missed commitments.

Most teams have a **Definition of Ready** on a Confluence page that nobody checks.

## What Refinery does

Refinery turns your Definition of Ready into a live, explainable score on every Jira issue, and uses AI to close the gaps in one click.

| | |
|---|---|
| **Readiness score on every issue** | A 0–100 score across 10 checks: clear summary, meaningful description, acceptance criteria (or reproduction steps for bugs), unambiguous language, estimate, right size, owner, context, declared dependencies and freshness. Every point is explained, with exactly how to fix it. |
| **One-click AI refinement** | Draft Given/When/Then acceptance criteria, restructure a description, split a story into vertical slices (creates real sub-tasks), or generate questions for the reporter (posted as a comment). Preview and edit before anything is written. |
| **Backlog health dashboard** | A project page with a health index weighted toward the top of the backlog, sprint-ready story points you can plan today, a daily trend, where readiness is lost, readiness by owner, and a ranked *Refine next* list. |
| **Your Definition of Ready, enforced** | Project admins toggle checks, mark them as required (hard gates), set the threshold, max story points and staleness. A live impact preview shows how many issues become ready before you save. |
| **Refinery Coach (Rovo agent)** | Ask "What should we refine before sprint planning?" or "Is PROJ-123 ready?" in Rovo Chat. The agent reads real scores and, with your approval, writes acceptance criteria or creates sub-tasks. |

## Why it is different

- **Deterministic first, AI second.** Scoring is instant, explainable and free: no AI call, no data leaves Atlassian. AI is used only where it adds value: writing.
- **Runs on Atlassian.** No external servers or egress. AI uses Forge LLM (Atlassian-hosted Claude models), storage uses Forge KVS. This keeps the app eligible for the *Runs on Atlassian* badge.
- **Works even without AI.** If Forge LLM is not available on a site, every assist falls back to a smart, ticket-aware template.
- **Respects permissions.** Reads and writes run as the current user (`asUser`); only project admins can change the Definition of Ready.
- **Native look and feel.** Built on Atlassian design tokens, follows Jira light and dark themes, keyboard accessible, responsive.

## Architecture

![Refinery architecture](docs/architecture.png)

```
manifest.yml
├── jira:issuePanel   refinery-panel      → Custom UI (Preact) · readiness + AI assists
├── jira:projectPage  refinery-dashboard  → Custom UI (Preact) · health dashboard + DoR editor
├── rovo:agent        refinery-coach      → prompts/coach.md + 4 actions
├── action            get-issue-readiness · get-backlog-health · update-issue-description · create-subtasks
├── llm               refinery-llm (claude, model picked at runtime via list())
└── scheduledTrigger  daily backlog health snapshot

src/
├── shared/score.js    readiness engine (shared by backend, Rovo actions and UI)
├── shared/adf.js      Atlassian Document Format ⇄ text/markdown
├── shared/assist.js   AI prompts + deterministic fallbacks
├── backend/jira.js    Jira REST (search/jql, story-point field discovery, bulk sub-tasks)
├── backend/ai.js      Forge LLM calls with validation and fallback
├── backend/store.js   Forge KVS: per-project DoR config + 90-day history
└── index.js           resolvers, Rovo action handlers, scheduled trigger
static/app/            Custom UI source (src/) and build output (build/)
```

## Try it

**[Install Refinery on your Jira Cloud site](https://developer.atlassian.com/console/install/43ecd543-c777-413d-b051-c0ea64c9decb?signature=AYABeDzkzCa7ZMtU4Ygi3dFt1OcAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB5tAoKXR7lS1BaLU7NxWs4gAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDEis4bfirsdO5u07yQIBEIA7FPMUbDA9qXdPtGJAfQjgIJSEHy%2BpYg2s4FWEvpSPpFeLc0K8yojX5zZWp6hatShJMaDgNTEhF08ic1gAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgGe8Mm1vDb%2BI6RqKMF5ZjQnAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM8Z%2BU%2FBemQ6dxSTxLAgEQgDtQ7miCYY%2BB5W6aQfO%2BWhs5FUcL3tNwSPXYoNZCx2IulIZGKlIY78vDhQ3rLmWApMR0Sp6mJ2yhY1BOMwAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEATKslLA5BihAmZeKanS8WcYAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAxyg4UEYC3umQfQSmECARCAO1MMBT%2BDjSGv9V%2F2uFom8H%2BXhWmcBimQchiNIwWWqWkDvfIWbvnwYfFfLBqsPdQBZfGh2n46QWc8Bn8pAgAAAAAMAAAQAAAAAAAAAAAAAAAAAJdfye%2F3yGw9y59fa1g1MG7%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJ2lMJBp70pY1OEb39RzdobkmU%2B3q%2FpeiKiW09X%2FN339Si8Klspr8zFvfGBQxwomImmWGfkxAzqi2VOUijouIyF%2FJ8%3D&product=jira)** (free, Runs on Atlassian). Open any issue and pick *Refinery · Readiness* from the app actions, or go to **Project → Refinery** for the dashboard.

- Interactive preview with sample data: `npm run build && node tools/serve.mjs`
- [Privacy policy](PRIVACY.md) · [Terms of service](TERMS.md)

## Install and run from source

Requirements: Node.js 22.23+, 24.22+ or 26.12+, an Atlassian Cloud developer site ([get one free](http://go.atlassian.com/cloud-dev)) with Rovo enabled, and the Forge CLI.

```bash
npm install -g @forge/cli
forge login                 # uses an Atlassian API token
npm install
npm run build               # builds the Custom UI into static/app/build
forge register              # replaces the placeholder app id in manifest.yml
forge deploy
forge install --site <your-site>.atlassian.net --product jira
```

Then open any Jira issue (Refinery panel: click the app icon under the issue title), or go to **Project → Apps → Refinery** for the dashboard. Rovo Chat lists **Refinery Coach** under agents.

### Local preview

`npm run build && node tools/serve.mjs` opens an interactive preview on http://localhost:4173 that runs the real scoring engine against a sample backlog. Add `?view=panel` for the issue panel.

### Tests

```bash
npm test
```

## Scopes

`read:jira-work`, `write:jira-work`, `read:jira-user`, `storage:app`. Plus the `llm` module for Forge LLM.

## Privacy

Refinery stores only per-project configuration and daily aggregate scores in Forge storage. Issue content is processed in memory and, for AI assists, sent only to Forge LLM inside Atlassian's platform.

## License

MIT
