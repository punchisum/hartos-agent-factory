---
name: credential-manager
description: Safely set up local and deployed HartOS agent credentials. Use for environment variables, .env.example files, .env.local setup, production dashboard guidance, and secret validation without exposing values.
---

# Credential Manager

Handle secrets locally and safely.

## Rules

- Never ask the user to paste secrets into chat.
- Never write real secrets into committed files.
- Never print secret values.
- Never include secrets in README, AGENTS.md, skills, docs, commits, logs, or handovers.
- Create `.env.example` only with placeholder variable names.
- Create `.env.local` locally and ensure it is gitignored.
- Use a setup script that prompts the user locally in terminal.
- For production, instruct the user to set secrets in Vercel, Trigger.dev, Supabase, Telegram, and other dashboards.
- Validation lists missing variable names only, never values.
