# HartOS Agent Factory v2 — Phase 8 Prompt

Repo: `C:\Users\Hart Pun\Documents\GitHub\hartos-agent-factory`

## Current Status

Phases 1–7E are complete.

Phase 7 completed real provider adapters for:
- GitHub
- OpenAI
- Cloudflare
- Telegram
- Supabase
- Trigger.dev

Latest completed phase:
- Phase 7E added the real Trigger.dev adapter.
- Factory validation passed: typecheck, validate, npm test 397/397
- Generated test-agent-v7e passed: typecheck, tests 368/368, verify, smoke:local, provision:plan, provision:verify, gated provision:auto safe exit

Now implement Phase 8 only.

## Phase 8 Goal

Phase 8 = one-command staging launch orchestration.

Generated agents should support: `npm run launch:staging`

This orchestrates existing provider adapters in the correct order and produces a staging launch report.

Do not build Phase 9 production promotion automation yet.
Do not force automation for steps currently marked `manual_required`.
Do not weaken any existing gates.

## Scope

Add a staging launch orchestration layer that runs:
1. Environment/readiness check
2. Provision plan
3. GitHub provisioning
4. OpenAI verification
5. Supabase verification/migration path
6. Cloudflare deploy/health path
7. Telegram webhook registration/verification path
8. Trigger.dev project/task verification path
9. Staging smoke
10. Staging launch report
11. Rollback plan

Main command: `npm run launch:staging`

Optional: `npm run launch:plan`, `npm run launch:verify`, `npm run launch:report`

## Important Rules

`launch:staging` must respect existing gates. If gates are missing: skip safely, print missing gates, continue where appropriate, do not crash, do not fake success.

If a step returns `manual_required`: record it clearly, include exact next action, do not mark as successful, allow launch result to be `blocked_manual_required` or `partial`.

Production is out of scope.

## Launch Order

1. check env
2. build provision plan
3. run provision verify
4. run provision auto for staging
5. run deployment check
6. run staging smoke
7. generate launch report
8. generate rollback plan

Provider dependency order: GitHub → OpenAI → Supabase → Cloudflare → Telegram → Trigger.dev → Smoke → Report

## Generated Repo Output Requirements

Add runtime files:
- `src/launch/types.ts`
- `src/launch/staging-launch.ts`
- `src/launch/orchestrator.ts`
- `src/launch/report.ts`
- `src/launch/readiness.ts`

Add scripts:
- `scripts/launch-staging.ts`
- `scripts/launch-plan.ts`
- `scripts/launch-verify.ts`
- `scripts/launch-report.ts`

Add tests:
- `tests/staging-launch.test.ts`
- `tests/launch-orchestrator.test.ts`
- `tests/launch-report.test.ts`
- `tests/launch-readiness.test.ts`

Add docs:
- `docs/STAGING_LAUNCH.md`
- `docs/LAUNCH_REPORTS.md`

Update generated package.json scripts:
```json
{
  "launch:staging": "npm run build && node dist/scripts/launch-staging.js",
  "launch:plan": "npm run build && node dist/scripts/launch-plan.js",
  "launch:verify": "npm run build && node dist/scripts/launch-verify.js",
  "launch:report": "npm run build && node dist/scripts/launch-report.js"
}
```

## Launch Report

Write reports to `launch-reports/` directory.

Report must include: environment, launch status, provider results, missing gates, manual_required steps, smoke result, rollback plan path, next action, safe summary.

Allowed launch statuses: `success`, `partial`, `blocked_missing_gate`, `blocked_manual_required`, `failed`

No secrets in reports.

## Tests Required

Generated repo tests must cover:
1. Launch plan builds correct provider order
2. Missing global gate blocks mutation
3. Missing provider gate skips provider step safely
4. `manual_required` creates blocked/partial launch report
5. Successful mocked launch returns `success`
6. Failed provider step returns `failed`
7. Rollback plan path is included
8. Report contains no secrets
9. Production is not touched
10. Staging smoke can run without real secrets and degrade safely

Factory-level: Add `tests/phase8.test.ts`, update validate-factory.ts, update generated package test command, update README and docs/HANDOVER.md.

## Validation

Run: `npm run typecheck`, `npm run validate`, `npm test`

Then scaffold smoke:
```bash
npm run create-agent -- ../test-agent-v8 --config=tests/fixtures/agent-config.json --skills=agent-factory,verification-loop
```

Inside generated `test-agent-v8`:
```bash
npm install
npm run typecheck
npm test
npm run verify
npm run smoke:local
npm run check:env
npm run deployment:check
npm run provision:plan
npm run provision:verify
npm run provision:rollback-plan
npm run launch:plan
npm run launch:verify
npm run launch:report
npm run launch:staging
```

Expected without gates/secrets: no real provider mutation, launch exits safely, missing gates/manual_required reported clearly, launch report generated, rollback plan generated, no secrets printed.

Delete `../test-agent-v8` after smoke.

## Do Not

- Build Phase 9 production promotion
- Auto-promote to production
- Bypass existing provider gates
- Fake success for manual_required steps
- Call real provider APIs in tests
- Print secrets
- Remove existing tests

## Phase 8 is complete only when

- Factory typecheck passes
- Factory validate passes
- Factory tests pass
- Generated repo tests pass
- `launch:plan` works without secrets
- `launch:verify` works without secrets
- `launch:staging` exits safely without gates/secrets
- Launch report is generated
- Rollback plan is generated
- No real providers are mutated in tests
- No secrets are generated or printed
