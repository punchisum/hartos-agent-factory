# HartOS Agent Factory v2

Production-grade agent manufacturing system for building HartOS agents with Supabase, Cloudflare Workers, Trigger.dev, Telegram, and OpenAI.

This repo does not implement a specific agent. It provides production contracts, state-machine templates, skills, SOPs, and bootstrap scripts that force every new agent through a proven architecture before any code is written.

---

## Purpose

The factory was upgraded from a scaffold generator (v1) to a production-contract system (v2) after painful lessons from Ops Agent v2 production debugging.

**v1 generated:** folder structure, skills, env templates.  
**v2 generates:** production contracts that prevent entire classes of production bugs.

---

## Lessons from Ops Agent v2

Eight production lessons are now baked into every v2 template:

1. **Workflow green ≠ product green.** A feature is done only when the final state is proven — not when Trigger completes or Telegram sends a message.
2. **State machines must exist before implementation.** Every command must have a defined final state (DB rows, tokens, mutations, audit proof).
3. **Supabase constraints must match TypeScript unions.** Adding a status to TypeScript without updating the CHECK constraint → Postgres 23514.
4. **Internal UUIDs and external IDs must be separated.** Inserting a ClickUp/Telegram ID into a UUID column → Postgres 22P02.
5. **Idempotency keys must never depend on LLM text.** `safeText()` truncating LLM keys → duplicate key → Postgres 21000.
6. **OCR/document extraction must prove capability honestly.** No LLM analysis if extraction yielded less than the useful-text threshold.
7. **Observability/debug proof is mandatory.** Every workflow must emit a debug event with trace_id, runtime, route, stage, outcome, failure_code, and safe metadata.
8. **Human approval before external mutation is mandatory.** ClickUp mutations, client-facing output, and financial actions require explicit approval tokens.

---

## Reference Architecture

```
Interface layer:   Telegram / Web / Mobile / Dashboard
                          ↓
Gateway layer:     Cloudflare Worker
                   (auth, dedup, session staging, fast reply, enqueue)
                          ↓
Workflow layer:    Trigger.dev
                   (LLM, document analysis, digest, jobs, approved mutations)
                          ↓
Source of truth:   Supabase
                   (canonical state, tokens, audit, debug events)
                          ↓ (auxiliary only)
Dashboards:        ClickUp / Notion / Sheets / Airtable
```

See `templates/runtime-ownership.md` for the full ownership table and rules.

---

## Phase 1: What's Included

Phase 1 upgrades the factory with production contracts. Every generated agent must pass through:

| Contract | Template |
|----------|----------|
| Agent manifest | `templates/agent.yaml.template` |
| Runtime ownership | `templates/runtime-ownership.md` |
| Identifier contract (UUID vs external ID) | `templates/identifier-contract.ts` |
| Supabase schema contract (enum/check parity) | `templates/supabase-schema-contract.sql` |
| Idempotency key contract (no LLM keys) | `templates/idempotency-key.ts` |
| Approval/callback token contract | `templates/approval-token.sql` |
| Observability/debug contract | `templates/observability-debug.ts` |
| File extraction/OCR contract | `templates/file-extraction-ocr.ts` |
| Deployment/smoke test plan | `templates/deployment-smoke.md` |

### State Machine Templates

| Workflow | Template |
|----------|----------|
| Report approval | `templates/state-machines/report-approval.md` |
| Digest/proposal | `templates/state-machines/digest-proposal.md` |
| Bulk upload | `templates/state-machines/bulk-upload.md` |
| Callback token | `templates/state-machines/callback-token.md` |
| File extraction/OCR | `templates/state-machines/file-extraction-ocr.md` |
| External sync | `templates/state-machines/external-sync.md` |
| Scheduled briefing | `templates/state-machines/scheduled-briefing.md` |

---

## Create a New Agent

### Step 1: Fill the agent manifest

Copy and fill `templates/agent.yaml.template`. Every section is required before writing code:

- Name, owner, environments
- Interfaces and commands (with `final_state` for each command)
- Source of truth and external tools
- Identifier contract (which columns are uuid vs text)
- Risky mutations and approval requirements
- Callback token contract
- Idempotency key contract
- Scheduled jobs
- File handling and OCR policy
- Observability policy
- Deployment target and rollback strategy

### Step 2: Choose state machine templates

For each workflow in your agent, copy the matching state-machine template from `templates/state-machines/` and fill in the agent-specific states, transitions, and final-state proof.

### Step 3: Scaffold the project

```bash
npm install
npm run create-agent -- ../my-new-agent --skills agent-factory,system-architect,supabase-rpc-builder,trigger-job-builder,telegram-command-builder,verification-loop,security-review,handover-writer,credential-manager
```

This creates a target repo with AGENTS.md, skills, docs, source folders, Supabase migrations, templates, `.env.example`, and README.

### Step 4: Copy Phase 1 contracts into the target repo

Copy the relevant v2 templates into your target repo:
- `identifier-contract.ts` → `src/lib/`
- `idempotency-key.ts` → `src/lib/`
- `observability-debug.ts` → `src/lib/`
- `file-extraction-ocr.ts` → `src/lib/` (if file handling enabled)
- `supabase-schema-contract.sql` → `supabase/migrations/`
- `approval-token.sql` → `supabase/migrations/`
- `deployment-smoke.md` → `docs/`

### Step 5: Design Supabase schema

Use `templates/supabase-schema-contract.sql` as the base. For every TypeScript status union:
1. Write the TypeScript type first
2. Write the CHECK constraint to match exactly
3. Write and run the smoke test (insert all valid statuses)

### Step 6: Verify

```bash
npm run typecheck
npm run validate
npm test
```

---

## Verify the Factory Itself

```bash
npm run typecheck
npm run validate
npm test
```

`npm run validate` checks:
- All 10 required skills have SKILL.md with valid frontmatter
- All v1 + Phase 1 templates exist
- All 7 state-machine templates exist and include a Final State Proof section
- Content checks: agent.yaml has all contract sections, identifier-contract forbids external IDs in UUID columns, idempotency-key forbids LLM keys, observability includes required fields, etc.
- .gitignore covers .env.local
- Secret scan across all non-git files

`npm test` runs the Phase 1 test suite (Node.js built-in test runner).

---

## Sync Skills Into an Existing Repo

```bash
npm run sync-skills -- ../existing-agent --skills verification-loop,security-review,handover-writer
```

---

## Credential Safety

Real secrets never belong in chat, docs, commits, logs, or handovers. Use `.env.example` for placeholder names only.

```bash
npm run setup-credentials
```

---

## Current Runtime-Ready Scaffold

Generated agents now include Phase 1-4 output:

- Filled `agent.yaml` from config or questionnaire.
- Phase 1 contracts and state-machine templates.
- Runtime skeleton for Cloudflare Worker, Telegram, Trigger.dev boundaries, Supabase, debug events, and action tokens.
- Generated repo `package.json`, `tsconfig.json`, tests, local smoke scripts, and verification scripts.
- Phase 4 provider wiring boundaries and runbooks for Supabase, Telegram, Trigger.dev, and Cloudflare.

Provider resources are not created automatically. Real secrets stay outside the repo.

Config-driven generation:

```bash
npm run create-agent -- ../my-new-agent --config=tests/fixtures/agent-config.json --skills=agent-factory,verification-loop
```

Interactive generation:

```bash
npm run create-agent -- ../my-new-agent
```

Inside the generated repo:

```bash
npm install
npm run typecheck
npm test
npm run verify
npm run smoke:local
npm run check:env
```

Live provider checks are opt-in and gated. Mutation smoke requires `ALLOW_LIVE_SMOKE_MUTATION=true`; Telegram test sends require `ALLOW_TELEGRAM_TEST_SEND=true`.

---

## Historical Phase 2 Notes

The original Phase 2 plan was to add code generation, not just contracts. That scope has since been completed and extended through Phase 4:

- Cloudflare Worker gateway pack (auth, dedup, session staging, callback intake)
- Trigger.dev workflow pack (LLM, retries, file processing, digest)
- Telegram parser/router pack
- ClickUp/auxiliary dashboard pack
- LLM provider pack (OpenAI with prompt caching)
- Full test scaffold (integration tests per state machine)
- Automated deployment runbook generation
- Questionnaire-driven agent generation (answers → full agent scaffold)
