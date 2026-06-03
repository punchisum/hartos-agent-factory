# HartOS Agent Factory v2 — Phase 5 Prompt

You are continuing HartOS Agent Factory v2.

Repo:
`C:\Users\Hart Pun\Documents\GitHub\hartos-agent-factory`

Phase 1 complete:
- Production contracts/templates
- State machines
- Identifier/idempotency/observability/file extraction contracts
- Validation/tests

Phase 2 complete:
- Config-driven and interactive generation
- Filled `agent.yaml` generation
- Selected skills copied
- Phase 1 contracts copied into generated target repo

Phase 3 complete:
- Generated runtime skeleton:
  - Cloudflare Worker gateway
  - Telegram parser/router/webhook
  - Trigger skeleton jobs/tasks
  - Supabase base migrations
  - `debug_events`
  - `action_tokens`
  - runtime tests
  - local smoke scripts

Phase 4 complete:
- Provider wiring boundaries
- Supabase live REST/RPC boundary
- Supabase live smoke scaffolding
- Telegram sender/webhook registration/verify scripts
- Trigger enqueue/verify boundary
- Cloudflare `wrangler.toml.example` and deploy verify script
- Provider status/env checks
- Live smoke scaffolding
- Factory validation passed:
  - `npm run typecheck`
  - `npm run validate`
  - `npm test` with 153/153
- Generated repo smoke passed:
  - `npm install`
  - `npm run typecheck`
  - `npm test`
  - `npm run verify`
  - `npm run smoke:local`
  - `npm run check:env`

Now implement **Phase 5 only**.

---

## Phase 5 Goal

Phase 5 = **staging deployment and promotion workflow**.

Generated agents should support a safe path:

1. Configure local/staging/production env placeholders
2. Apply Supabase migrations only after explicit approval
3. Deploy Cloudflare Worker only by explicit command
4. Register Telegram webhook only by explicit command
5. Verify Trigger/provider readiness
6. Run staging live smoke tests
7. Promote staging → production only after smoke passes
8. Generate deployment report and rollback notes

Do **not** auto-create provider accounts/projects yet.

Do **not**:
- create GitHub repos
- create Supabase projects automatically
- create Telegram bots automatically
- auto-deploy production without explicit command
- add real secrets

---

## Phase 5 Scope

Add generated-agent support for:

1. Supabase migration application flow
2. Migration approval gate
3. Migration ledger / applied migration proof
4. Cloudflare deploy wrapper
5. Cloudflare health verification
6. Telegram webhook registration gate
7. Trigger readiness verification
8. Staging/prod environment profiles
9. Promotion workflow:
   - local → staging
   - staging → production
10. Live integration smoke against staging
11. Deployment report generation
12. Rollback runbook generation
13. Factory tests validating Phase 5 scaffold output

---

## Generated Agent Output Requirements

Generated repo should include all Phase 1–4 output plus Phase 5 deployment/promotion files.

### Add or update scripts

- `scripts/deploy-cloudflare.ts`
- `scripts/apply-supabase-migrations.ts`
- `scripts/plan-supabase-migrations.ts`
- `scripts/register-telegram-webhook.ts`
- `scripts/run-staging-smoke.ts`
- `scripts/run-production-smoke.ts`
- `scripts/promote.ts`
- `scripts/release-report.ts`
- `scripts/rollback-plan.ts`
- `scripts/check-deployment-readiness.ts`

### Runtime/config

- `src/runtime/env.ts` updated for env profile support:
  - local
  - staging
  - production
- `src/runtime/deployment-report.ts`
- `src/supabase/migration-runner.ts`
- `src/cloudflare/deploy.ts` or script boundary
- `src/telegram/webhook-registration.ts` if needed

### Docs

- `docs/STAGING_DEPLOYMENT.md`
- `docs/PRODUCTION_PROMOTION.md`
- `docs/ROLLBACK.md`
- `docs/RELEASE_CHECKLIST.md`
- `docs/HANDOVER.md` updated

### Root

- `wrangler.toml.example` updated with staging/production examples
- `.env.example` updated with profile placeholders
- `.env.staging.example`
- `.env.production.example`

### Tests

- `tests/deployment-readiness.test.ts`
- `tests/migration-runner.test.ts` mocked
- `tests/promotion-workflow.test.ts`
- `tests/release-report.test.ts`
- `tests/rollback-plan.test.ts`

---

## Important Design Rules

### Supabase migration flow

- Must have dry-run/plan mode.
- Must list pending migrations.
- Must not apply migrations unless:

```bash
ALLOW_SUPABASE_MIGRATION_APPLY=true
```

- Must print migration filenames, not secrets.
- Must fail if migration filenames are invalid.
- Must detect duplicate timestamps.
- Must generate a migration report.
- Must support staging and production profiles.
- Production migration should require:

```bash
CONFIRM_PRODUCTION_DEPLOY=true
```

### Cloudflare deploy

- Must not deploy by default.
- Deploy script must require:

```bash
ALLOW_CLOUDFLARE_DEPLOY=true
```

- Production deploy must also require:

```bash
CONFIRM_PRODUCTION_DEPLOY=true
```

- Must support staging/production environment argument.
- Must verify `/health` after deploy if URL configured.
- Must never print Cloudflare token/account secrets.

### Telegram webhook

- Must not register by default.
- Must require:

```bash
ALLOW_TELEGRAM_WEBHOOK_REGISTER=true
```

- Production webhook register must require:

```bash
CONFIRM_PRODUCTION_DEPLOY=true
```

- Must support staging/production webhook URLs.
- Must not print bot token or webhook secret.
- `verify:telegram` remains safe.

### Trigger

- If real Trigger SDK integration is not ready, do not fake it.
- Add explicit readiness check:
  - env present/missing
  - task names expected
  - docs for manual verification
- If adding actual Trigger registration is too broad, keep it as a clear Phase 6 gap.

### Promotion workflow

`npm run deploy:staging` should:

1. Check env
2. Plan migrations
3. Require migration gate for apply
4. Deploy Cloudflare only if deploy gate true
5. Register Telegram webhook only if webhook gate true
6. Run staging smoke
7. Generate release report

`npm run promote:production` should:

1. Require `CONFIRM_PRODUCTION_DEPLOY=true`
2. Require staging smoke report exists and passed
3. Plan production migrations
4. Require explicit gates for migrations/deploy/webhook
5. Run production smoke
6. Generate production release report

No command should silently mutate live infrastructure.

---

## Package Scripts In Generated Repo

Add scripts:

- `deploy:staging`
- `deploy:production`
- `promote:production`
- `migrations:plan`
- `migrations:apply`
- `smoke:staging`
- `smoke:production`
- `release:report`
- `rollback:plan`
- `deployment:check`

Existing scripts must still work:

- `typecheck`
- `test`
- `verify`
- `smoke:local`
- `check:env`
- `provider:status`
- `smoke:live`
- `smoke:supabase`
- `verify:telegram`
- `verify:cloudflare`
- `verify:trigger`
- `telegram:register-webhook`

---

## Factory Changes

Update `hartos-agent-factory` itself:

1. Add Phase 5 deployment templates under:
   - `templates/runtime/deployment/`
   - or `templates/deployment/`

2. Update `create-agent-project.ts`:
   - copy/render Phase 5 deployment files into target repo
   - preserve Phase 1/2/3/4 behavior
   - config-driven generation still works
   - interactive generation still works

3. Update `validate-factory.ts`:
   - verify Phase 5 deployment templates exist
   - verify generated package scripts templates exist
   - verify env examples exist

4. Add Phase 5 tests:
   - generated repo includes deployment scripts
   - generated repo includes staging/prod env examples
   - migration apply script is gated
   - Cloudflare deploy script is gated
   - Telegram webhook registration is gated
   - production promotion requires `CONFIRM_PRODUCTION_DEPLOY`
   - release report template exists
   - rollback plan template exists
   - no real secrets in generated files
   - existing Phase 1/2/3/4 tests still pass

5. Update README and `docs/HANDOVER.md`:
   - Phase 5 capability summary
   - exact generated repo commands
   - what still requires manual/provider setup
   - Phase 6 gaps

---

## Security Requirements

Absolutely do not:

- commit real secrets
- print env secret values
- create `.env` with real values
- store provider tokens in `agent.yaml`
- log Authorization headers
- log Telegram bot token
- log Supabase service role key
- include raw callback tokens in deployment reports

Generated scripts must print:

- present/missing
- redacted values only when safe
- never full secrets

Secret scan must still pass.

---

## Validation

Run in factory repo:

```bash
npm run typecheck
npm run validate
npm test
```

Then scaffold smoke:

```bash
npm run create-agent -- ../test-agent-v5 --config=tests/fixtures/agent-config.json --skills=agent-factory,verification-loop
```

Inside generated `test-agent-v5`:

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

Missing-env or missing-gate deployment scripts should exit safely and clearly.

Do not commit generated `test-agent-v5`.

Delete it after inspection.

---

## Do Not

Do not:

- auto-create Supabase project
- auto-create Telegram bot
- auto-create GitHub repo
- auto-deploy production
- install heavy dependencies unless justified
- touch Ops Agent v2
- remove existing tests
- weaken contract templates
- bypass approval gates for convenience

---

## Final Summary Required

When done, report:

1. Files changed
2. Deployment templates added
3. How generated repo changed
4. New package scripts in generated repo
5. Validation results
6. Scaffold smoke result
7. What works without secrets
8. What requires local/provider secrets
9. Remaining Phase 6 gaps

Phase 5 is complete only when:

- Factory typecheck passes
- Factory validate passes
- Factory tests pass
- Generated repo has staging/prod deployment scaffolding
- Generated repo local tests pass
- Generated repo deployment checks fail safely without gates/secrets
- No real secrets are generated or printed
