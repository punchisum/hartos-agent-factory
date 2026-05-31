---
name: supabase-rpc-builder
description: Build and review Supabase tables, migrations, RPCs, RLS, storage policies, and generated types. Use for database-backed HartOS agent state, schema changes, and RPC design.
---

# Supabase RPC Builder

Use Supabase as the durable source of truth.

## Rules

- Never guess schema or RPC args.
- Inspect existing migrations and generated types before editing.
- Prefer idempotent writes.
- Include migration notes.
- Check RLS and permission implications.
- Keep writes auditable.
- Avoid storing secrets in tables unless explicitly required and encrypted by an approved mechanism.

## Checklist

- Tables and columns match the workflow.
- Primary keys and unique constraints support idempotency.
- RPC arguments are explicit and typed.
- RLS policies match user and service roles.
- Migration can run once safely.
- Generated types are updated when the project uses them.
