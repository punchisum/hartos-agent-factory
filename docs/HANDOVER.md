# Handover: HartOS Agent Factory v2

## Current Status

Phases 1 through 5 are complete.

- Phase 1: production contracts, state machines, identifier/idempotency/observability/file-extraction templates, validation, and tests.
- Phase 2: config-driven and interactive target repo generation with filled `agent.yaml`.
- Phase 3: generated runtime skeleton — Cloudflare Worker, Telegram parser/router/webhook, Trigger skeleton jobs, Supabase migrations, debug_events, action_tokens, runtime tests, local smoke scripts.
- Phase 4: provider wiring boundaries — Supabase live REST/RPC, Telegram sender/webhook/verify, Trigger enqueue boundary, Cloudflare wrangler.toml.example, provider status/env checks, live smoke scaffolding.
- Phase 5: staging deployment and production promotion workflow — migration runner, gated deploy scripts, env profiles, deployment report, rollback plan, promotion orchestrator.

## What Generated Agents Now Include

### Contracts
- `agent.yaml` (filled from questionnaire)
- Runtime ownership map, deployment smoke, state machines
- TypeScript contract templates (identifier, idempotency, observability, file-extraction)
- SQL contract templates (schema-contract, approval-token)

### Runtime
- Cloudflare Worker gateway (auth, dedup, session, enqueue)
- Telegram parser/router/webhook/sender
- Trigger.dev enqueue boundary
- Supabase live REST client, migration runner
- Debug events, action tokens, idempotency libs
- Deployment report builder

### Deployment scripts (Phase 5)
- `scripts/plan-supabase-migrations.ts` — dry-run, no side effects
- `scripts/apply-supabase-migrations.ts` — gated: `ALLOW_SUPABASE_MIGRATION_APPLY=true`
- `scripts/deploy-cloudflare.ts` — gated: `ALLOW_CLOUDFLARE_DEPLOY=true`
- `scripts/register-telegram-webhook.ts` — gated: `ALLOW_TELEGRAM_WEBHOOK_REGISTER=true`
- `scripts/promote.ts` — orchestrates all steps with gates
- `scripts/run-staging-smoke.ts` / `run-production-smoke.ts`
- `scripts/release-report.ts` — deployment report to filesystem (no secrets)
- `scripts/rollback-plan.ts` — rollback runbook to filesystem
- `scripts/check-deployment-readiness.ts` — pre-deployment readiness check

### Env profiles
- `.env.staging.example` — staging env vars + gates all false
- `.env.production.example` — production env vars + all gates false
- `wrangler.toml.example` — staging/production environment blocks

### Package scripts in generated repo
Phase 3–4: `typecheck`, `test`, `verify`, `smoke:local`, `check:env`, `provider:status`, `smoke:live`, `smoke:supabase`, `verify:telegram`, `verify:cloudflare`, `verify:trigger`, `telegram:register-webhook`

Phase 5: `migrations:plan`, `migrations:apply`, `deploy:staging`, `deploy:production`, `promote:production`, `smoke:staging`, `smoke:production`, `release:report`, `rollback:plan`, `deployment:check`

### Tests in generated repo (Phase 5)
- `tests/migration-runner.test.ts` — filename validation, duplicate detection, ledger I/O, planning
- `tests/deployment-readiness.test.ts` — provider status, gate env vars, profile vars
- `tests/release-report.test.ts` — report building, formatting, secret assertion
- `tests/promotion-workflow.test.ts` — gate logic, profile detection
- `tests/rollback-plan.test.ts` — rollback plan structure, no secrets

### Docs in generated repo (Phase 5)
- `docs/STAGING_DEPLOYMENT.md`
- `docs/PRODUCTION_PROMOTION.md`
- `docs/ROLLBACK.md`
- `docs/RELEASE_CHECKLIST.md`

## Verification

Run in the factory repo:

```bash
npm run typecheck
npm run validate
npm test
```

Generate a smoke repo:

```bash
npm run create-agent -- ../test-agent-v5 --config=tests/fixtures/agent-config.json --skills=agent-factory,verification-loop
```

Inside the generated repo:

```bash
npm install
npm run typecheck
npm test
npm run verify
npm run smoke:local
npm run check:env
npm run deployment:check
npm run migrations:plan
npm run rollback:plan
npm run release:report
```

All of the above should work without any provider secrets (they fail safely and clearly).

Delete the smoke repo afterward: `rd /s /q ..\test-agent-v5`

## Phase 6 Candidates

1. Real Trigger.dev SDK task registration (`trigger.dev` v3 API).
2. Supabase migration application via Management API (project ref + management token).
3. Cloudflare deploy wrapper with explicit staging → production promotion approval in CI.
4. Telegram webhook registration hardening (staging/production bot separation).
5. Provider-specific integration tests against real staging resources.
6. Questionnaire: expand to cover more advanced config (multiple Trigger tasks, custom Supabase tables).
7. Incident repair skill: automated data repair script generation from debug_events.
