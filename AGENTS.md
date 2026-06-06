> **HartOS Doctrine (binding).** The factory and everything it generates are governed by the **HartOS Shared Doctrine v1** — the constitution for every HartOS agent (canonical: `hartos-command-center/docs/HARTOS_SHARED_DOCTRINE.md`; the factory ships a mirror at `templates/runtime/docs/DOCTRINE.md` into every generated agent). Five overriding clauses: (1) Supabase = facts, Obsidian = meaning, LLM = reasoning; (2) deterministic verdicts before LLM explanation; (3) propose, do not act — the human-approval floor is permanent; (4) honest staleness always (unknown is not failure; fake confidence is); (5) depth before breadth.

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
