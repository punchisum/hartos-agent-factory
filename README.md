# HartOS Agent Factory

Reusable operating system for building HartOS agents with Codex/OpenAI, Supabase, Trigger.dev, Telegram, and GitHub.

This repo does not implement a specific agent. It provides the core skills, templates, SOPs, credential safety flow, and bootstrap scripts needed to create future agents such as Ops Agent v2.

## Use the Factory

1. Start with `templates/agent-intake.md`.
2. Turn the intake into `templates/agent-architecture.md`.
3. Design Supabase as the source of truth.
4. Add Trigger.dev jobs for background execution.
5. Add Telegram commands for the user interface.
6. Run security review and verification.
7. Write a handover.

## Create a New Agent Project

```bash
npm install
npm run create-agent -- ../ops-agent-v2 --skills agent-factory,system-architect,supabase-rpc-builder,trigger-job-builder,telegram-command-builder,verification-loop,security-review,handover-writer,credential-manager
```

The script creates a target repo scaffold with `AGENTS.md`, selected skills, docs, source folders, Supabase migrations, templates, `.env.example`, `.gitignore`, and `README.md`.

## Sync Skills Into an Existing Repo

```bash
npm run sync-skills -- ../existing-agent --skills verification-loop,security-review,handover-writer
```

## Credential Safety

Real secrets never belong in chat, docs, commits, logs, or handovers. Use `.env.example` for placeholder names only. Use:

```bash
npm run setup-credentials
```

The setup script prompts locally and writes `.env.local`, which is ignored by git. For production, set values inside platform dashboards such as Supabase, Trigger.dev, Vercel, and Telegram BotFather.

## Recommended First Target

Use this factory to build Ops Agent v2 first. See `docs/OPS_AGENT_V2_BUILD_PLAN.md` for the future outline.

## Verify

```bash
npm run typecheck
npm run validate
```
