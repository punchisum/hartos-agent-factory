# HartOS Agent Factory Instructions

Use this repository to build reusable agent foundations, not one-off agents.

## Working Rules

- Inspect relevant files before editing.
- Prefer small, reversible changes.
- Preserve working behavior unless the task explicitly changes it.
- Never hardcode secrets, tokens, keys, webhook signing secrets, or credentials.
- Never print or commit secret values.
- Use Supabase as the source of truth for durable agent state.
- Use Trigger.dev for scheduled work, retries, and background execution.
- Use Telegram as the lightweight interface when applicable.
- Use ClickUp only as a visual task layer, never as the source of truth.
- Run verification before saying work is done.
- Write a handover after major build, debug, or deploy sessions.
- If a task repeats multiple times, suggest creating a reusable skill or script.

## Build Flow

Move through intake, architecture, data model, jobs, interface, security, verification, and handover. Keep MVP scope strict and call out what should remain manual.
