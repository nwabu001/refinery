# Refinery privacy policy

_Last updated: December 6, 2026_

Refinery is an Atlassian Forge app for Jira. It runs entirely on Atlassian's platform ("Runs on Atlassian"). It has no servers of its own and sends no data outside Atlassian.

## What Refinery reads

When you open an issue panel, the project dashboard or the Refinery Coach agent, Refinery reads the issues you can already see in Jira: summary, description, type, status, story points, assignee, labels, components, parent and links. It reads them as you (with your Jira permissions) and processes them in memory to calculate readiness scores.

## What Refinery stores

Refinery stores data only in Forge storage, inside your Atlassian site:

- each project's Definition of Ready settings (thresholds and which checks are on)
- a daily summary per project for up to 90 days: health index, number of issues and number of ready issues
- the list of project keys it has scored

It does not store issue content, names, email addresses or other personal data.

## AI features

The AI assists send the content of the issue you are refining to Forge LLM, Atlassian's hosted language models, to draft text. Nothing is sent to any third-party AI provider by Refinery itself. Drafts are shown to you, and nothing is written to Jira until you choose to apply it.

## Writing to Jira

Refinery changes an issue only when you click an apply button, or approve an action in Refinery Coach. It writes as you, so the change appears in the issue history under your name.

## Removing data

Uninstalling Refinery from your site deletes its Forge storage.

## Contact

Questions or requests: open an issue at https://codeberg.org/nwabu001/refinery/issues
