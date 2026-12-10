# Codegeist 2026 submission kit: Refinery

Copy these into the Devpost form. Check the official rules page for the final required fields before submitting.

**Deadline:** Dec 22, 2026, 12:00 PT. Submit at least a day early.

## Category

Primary: **Apps for Software Teams**.
Bonus awards to tick if offered: **Best Agents / Rovo** (Refinery Coach; eligibility is having the `rovo:agent` module, which the app has. The Coach is untested end to end because Rovo is not active on the demo site), **Runs on Atlassian / Forge LLM** if listed, **Marketplace-published app** (only if you publish before the deadline).

## Tagline (one line)

Refinery turns your Definition of Ready into a live score on every Jira issue, and AI fixes the gaps in one click.

## Inspiration

Every team we have worked with has a Definition of Ready somewhere in Confluence, and almost nobody checks it. Sprint planning then stalls on the same questions: what does done mean, how do we test it, is it too big? We wanted the Definition of Ready to be alive inside Jira: measured on every ticket, visible to the whole team, and fixable without another meeting.

## What it does

- Scores every Jira issue from 0 to 100 against 10 readiness checks, and explains every point with how to fix it.
- One-click AI refinement with Forge LLM: acceptance criteria in Given/When/Then, a restructured description, a split into vertical slices that creates real sub-tasks, and clarifying questions posted as a comment. Everything is previewed and editable before it is written.
- A backlog health dashboard: health index weighted to the top of the backlog, sprint-ready story points, a daily trend, where readiness is lost, readiness by owner and a ranked "Refine next" list.
- A configurable Definition of Ready per project, with required checks as hard gates and a live impact preview.
- Refinery Coach, a Rovo agent that reads real scores, plans refinement sessions and, with approval, writes fixes back to Jira.

## How we built it

Atlassian Forge with Custom UI (Preact, Atlassian design tokens, light and dark themes), Forge resolvers, Forge KVS, a scheduled trigger for daily snapshots, Forge LLM for writing, and a Rovo agent with four actions. The scoring engine is pure JavaScript shared by the backend, the Rovo actions and the UI, so scores are identical everywhere and the settings page can preview the impact of a change instantly. It has no external services, so it is eligible for Runs on Atlassian.

## Challenges

- Story point fields differ between company-managed and team-managed projects, so Refinery discovers them at runtime.
- Turning AI output into clean Atlassian Document Format, safely appended to existing descriptions.
- Keeping scores explainable: every check reports what it found and what to do, instead of a black-box AI grade.

## Accomplishments

Readiness scoring that is instant and free, with AI used only where it adds value. A full product loop: measure, fix in one click, and watch backlog health trend up.

## What we learned

Teams do not need another report. They need the fix to sit next to the problem. Putting the AI action directly on the failing check made refinement feel like a single step.

## What's next

Publish to the Atlassian Marketplace, add Confluence Definition of Ready import, sprint-planning gates (warn when a not-ready issue enters a sprint), and Jira Service Management templates for incident tickets.

## Demo video script (under 3 minutes)

1. **0:00–0:15 Problem.** Show a messy backlog. "Sprint planning stalls on unclear tickets."
2. **0:15–0:45 Issue panel.** Open a vague story. Show the score, the explained gaps and the required-check blocker.
3. **0:45–1:15 AI fix.** Click *Draft acceptance criteria*, edit one line, apply, and show the score jump to Sprint-ready.
4. **1:15–1:35 Split.** On a 21-point story, *Suggest a split*, untick one slice, create sub-tasks.
5. **1:35–2:15 Dashboard.** Health index, ready story points, trend, Refine next. Click through to an issue.
6. **2:15–2:45 Definition of Ready.** Toggle a required check and show the live impact preview.
7. **2:45–2:55 Refinery Coach.** Briefly mention the Rovo agent and its four actions (issue readiness, backlog health, update description, create sub-tasks). Rovo is not active on the demo site (it needs an org admin on a verified company domain), so no live chat footage.
8. **2:55–3:00** Logo and tagline: "Refinery. Every ticket, sprint-ready."

## Links to provide

- Public source repository (Codeberg): https://codeberg.org/nwabu001/refinery
- Demo video (YouTube, public, 1:38): https://youtu.be/XQjQRSkFVtQ
- Installation link (public, Jira): https://developer.atlassian.com/console/install/43ecd543-c777-413d-b051-c0ea64c9decb?signature=AYABeDzkzCa7ZMtU4Ygi3dFt1OcAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB5tAoKXR7lS1BaLU7NxWs4gAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDEis4bfirsdO5u07yQIBEIA7FPMUbDA9qXdPtGJAfQjgIJSEHy%2BpYg2s4FWEvpSPpFeLc0K8yojX5zZWp6hatShJMaDgNTEhF08ic1gAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgGe8Mm1vDb%2BI6RqKMF5ZjQnAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM8Z%2BU%2FBemQ6dxSTxLAgEQgDtQ7miCYY%2BB5W6aQfO%2BWhs5FUcL3tNwSPXYoNZCx2IulIZGKlIY78vDhQ3rLmWApMR0Sp6mJ2yhY1BOMwAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEATKslLA5BihAmZeKanS8WcYAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAxyg4UEYC3umQfQSmECARCAO1MMBT%2BDjSGv9V%2F2uFom8H%2BXhWmcBimQchiNIwWWqWkDvfIWbvnwYfFfLBqsPdQBZfGh2n46QWc8Bn8pAgAAAAAMAAAQAAAAAAAAAAAAAAAAAJdfye%2F3yGw9y59fa1g1MG7%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJ2lMJBp70pY1OEb39RzdobkmU%2B3q%2FpeiKiW09X%2FN339Si8Klspr8zFvfGBQxwomImmWGfkxAzqi2VOUijouIyF%2FJ8%3D&product=jira
- Live site with the Helios Mobile sample backlog: https://refineryapp.atlassian.net (private: invite judges as users if the form asks for site access)
- Privacy policy: https://codeberg.org/nwabu001/refinery/src/branch/main/PRIVACY.md
- Terms of service: https://codeberg.org/nwabu001/refinery/src/branch/main/TERMS.md
- Interactive preview URL (sample data)
- Testing instructions for judges: see "For judges" at the top of README.md (fresh-site tested Dec 8, 2026; includes Load sample backlog)
