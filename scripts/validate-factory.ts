import { readdir, readFile, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const root = process.cwd();

const requiredSkills = [
  "agent-factory",
  "system-architect",
  "supabase-rpc-builder",
  "trigger-job-builder",
  "telegram-command-builder",
  "verification-loop",
  "security-review",
  "handover-writer",
  "incident-repair",
  "credential-manager"
];

const requiredTemplates = [
  // v1 templates
  "agent-intake.md",
  "agent-architecture.md",
  "handover-template.md",
  "supabase-migration-template.sql",
  "trigger-job-template.ts",
  "telegram-command-template.ts",
  "env.example.template",
  "target-repo-AGENTS.md",
  // Phase 1 v2 templates
  "agent.yaml.template",
  "runtime-ownership.md",
  "identifier-contract.ts",
  "supabase-schema-contract.sql",
  "idempotency-key.ts",
  "approval-token.sql",
  "observability-debug.ts",
  "file-extraction-ocr.ts",
  "deployment-smoke.md",
];

const requiredStateMachines = [
  "report-approval.md",
  "digest-proposal.md",
  "bulk-upload.md",
  "callback-token.md",
  "file-extraction-ocr.md",
  "external-sync.md",
  "scheduled-briefing.md",
];

const requiredRuntimeTemplates = [
  // Phase 3: runtime skeleton
  "src/index.ts",
  "src/runtime/cloudflare-worker.ts",
  "src/runtime/http-server.ts",
  "src/runtime/env.ts",
  "src/runtime/provider-status.ts",
  "src/telegram/parser.ts",
  "src/telegram/router.ts",
  "src/telegram/webhook.ts",
  "src/telegram/sender.ts",
  "src/telegram/register-webhook.ts",
  "src/trigger/jobs.ts",
  "src/trigger/tasks/example-command.ts",
  "src/trigger/enqueue.ts",
  "src/supabase/client.ts",
  "src/supabase/live-client.ts",
  "src/supabase/migrations.ts",
  "src/lib/debug.ts",
  "src/lib/action-tokens.ts",
  "src/lib/idempotency.ts",
  "src/lib/identifiers.ts",
  "src/shared/types.ts",
  "scripts/check-env.ts",
  "scripts/smoke-local.ts",
  "scripts/smoke-live.ts",
  "scripts/smoke-supabase.ts",
  "scripts/verify-generated.ts",
  "scripts/register-telegram-webhook.ts",
  "scripts/verify-telegram.ts",
  "scripts/verify-cloudflare-deploy.ts",
  "scripts/verify-trigger.ts",
  "scripts/apply-supabase-migrations.md",
  "scripts/provider-status.ts",
  "tests/runtime.test.ts",
  "tests/telegram-router.test.ts",
  "tests/action-tokens.test.ts",
  "tests/debug-events.test.ts",
  "tests/provider-status.test.ts",
  "tests/env.test.ts",
  "tests/telegram-sender.test.ts",
  "tests/supabase-live-client.test.ts",
  "tests/live-smoke-script.test.ts",
  "supabase/migrations/000001_core.sql",
  "supabase/migrations/000002_debug_events.sql",
  "supabase/migrations/000003_action_tokens.sql",
  "docs/RUNTIME.md",
  "docs/DEPLOYMENT.md",
  "docs/HANDOVER.md",
  "docs/PROVIDER_SETUP.md",
  "docs/SUPABASE_RUNBOOK.md",
  "docs/TELEGRAM_RUNBOOK.md",
  "docs/TRIGGER_RUNBOOK.md",
  "docs/CLOUDFLARE_RUNBOOK.md",
  "docs/LIVE_SMOKE.md",
  "generated-package.json.template",
  "generated-tsconfig.json.template",
  "wrangler.toml.example",
  // Phase 5: staging/production deployment
  "src/supabase/migration-runner.ts",
  "src/runtime/deployment-report.ts",
  "scripts/plan-supabase-migrations.ts",
  "scripts/apply-supabase-migrations.ts",
  "scripts/deploy-cloudflare.ts",
  "scripts/run-staging-smoke.ts",
  "scripts/run-production-smoke.ts",
  "scripts/promote.ts",
  "scripts/release-report.ts",
  "scripts/rollback-plan.ts",
  "scripts/check-deployment-readiness.ts",
  "tests/migration-runner.test.ts",
  "tests/deployment-readiness.test.ts",
  "tests/release-report.test.ts",
  "tests/promotion-workflow.test.ts",
  "tests/rollback-plan.test.ts",
  "docs/STAGING_DEPLOYMENT.md",
  "docs/PRODUCTION_PROMOTION.md",
  "docs/ROLLBACK.md",
  "docs/RELEASE_CHECKLIST.md",
  ".env.staging.example",
  ".env.production.example",
  // Phase 6: provisioning engine
  "src/provisioning/types.ts",
  "src/provisioning/gates.ts",
  "src/provisioning/plan.ts",
  "src/provisioning/engine.ts",
  "src/provisioning/ledger.ts",
  "src/provisioning/report.ts",
  "src/provisioning/rollback.ts",
  "src/provisioning/status-matrix.ts",
  "src/provisioning/adapters/mock.ts",
  "src/provisioning/adapters/github.ts",
  "src/provisioning/adapters/supabase.ts",
  "src/provisioning/adapters/cloudflare.ts",
  "src/provisioning/adapters/trigger.ts",
  "src/provisioning/adapters/telegram.ts",
  "src/provisioning/adapters/openai.ts",
  "scripts/provision-plan.ts",
  "scripts/provision-auto.ts",
  "scripts/provision-verify.ts",
  "scripts/provision-rollback-plan.ts",
  "tests/provisioning-plan.test.ts",
  "tests/provisioning-gates.test.ts",
  "tests/provisioning-engine.test.ts",
  "tests/provisioning-ledger.test.ts",
  "tests/provisioning-report.test.ts",
  "tests/provider-adapters.test.ts",
  "docs/PROVISIONING.md",
  "docs/FULL_AUTO_MODE.md",
  "docs/PROVIDER_ADAPTERS.md",
  // Phase 7A: real GitHub and OpenAI adapters
  "src/provisioning/git-local.ts",
  "tests/github-adapter.test.ts",
  "tests/openai-adapter.test.ts",
  // Phase 7B: real Cloudflare adapter
  "src/provisioning/cloudflare-local.ts",
  "tests/cloudflare-adapter.test.ts",
  // Phase 7C: real Telegram adapter
  "src/provisioning/telegram-local.ts",
  "tests/telegram-adapter.test.ts",
  // Phase 7D: real Supabase adapter
  "src/provisioning/supabase-local.ts",
  "tests/supabase-adapter.test.ts",
  // Phase 7E: real Trigger adapter
  "src/provisioning/trigger-local.ts",
  "tests/trigger-adapter.test.ts",
  // Phase 8: staging launch orchestration
  "src/launch/types.ts",
  "src/launch/readiness.ts",
  "src/launch/orchestrator.ts",
  "src/launch/staging-launch.ts",
  "src/launch/report.ts",
  "scripts/launch-staging.ts",
  "scripts/launch-plan.ts",
  "scripts/launch-verify.ts",
  "scripts/launch-report.ts",
  "tests/staging-launch.test.ts",
  "tests/launch-orchestrator.test.ts",
  "tests/launch-report.test.ts",
  "tests/launch-readiness.test.ts",
  "docs/STAGING_LAUNCH.md",
  "docs/LAUNCH_REPORTS.md",
  // Phase 9: production promotion and release control
  "src/launch/production-launch.ts",
  "src/launch/promotion.ts",
  "src/launch/production-readiness.ts",
  "src/launch/release-compare.ts",
  "src/launch/observability-check.ts",
  "src/launch/rollback-execution.ts",
  "scripts/promote-production.ts",
  "scripts/launch-production.ts",
  "scripts/production-check.ts",
  "scripts/production-smoke.ts",
  "scripts/release-compare.ts",
  "scripts/observability-check.ts",
  "tests/production-promotion.test.ts",
  "tests/production-readiness.test.ts",
  "tests/production-launch.test.ts",
  "tests/release-compare.test.ts",
  "tests/observability-check.test.ts",
  "tests/rollback-execution.test.ts",
  "docs/PRODUCTION_RELEASE_CONTROL.md",
  "docs/OBSERVABILITY_CHECKS.md",
  "docs/RELEASE_COMPARISON.md",
  "docs/PHASE9_INDUSTRIAL_FACTORY.md",
  "docs/PRODUCTION_PROMOTION.md",
  ".github/workflows/staging-checks.yml.example",
  // Phase 10: bootstrap provisioning
  "src/bootstrap/types.ts",
  "src/bootstrap/bootstrap-check.ts",
  "src/bootstrap/bootstrap-plan.ts",
  "src/bootstrap/bootstrap-engine.ts",
  "src/bootstrap/bootstrap-report.ts",
  "src/bootstrap/provider-scope-check.ts",
  "src/bootstrap/secret-destinations.ts",
  "scripts/bootstrap-check.ts",
  "scripts/bootstrap-plan.ts",
  "scripts/bootstrap-auto.ts",
  "scripts/bootstrap-verify.ts",
  "tests/bootstrap-check.test.ts",
  "tests/bootstrap-plan.test.ts",
  "tests/bootstrap-engine.test.ts",
  "tests/bootstrap-report.test.ts",
  "tests/secret-destinations.test.ts",
  "docs/BOOTSTRAP_PROVISIONING.md",
  "docs/CREDENTIAL_AUTOMATION.md",
  "docs/SECRET_DESTINATIONS.md",
  "docs/PHASE10_BOOTSTRAP.md",
  // Phase 11A: Beezulbub capability absorption engine
  "src/beezulbub/types.ts",
  "src/beezulbub/scout.ts",
  "src/beezulbub/digest.ts",
  "src/beezulbub/score.ts",
  "src/beezulbub/poison-filter.ts",
  "src/beezulbub/license-check.ts",
  "src/beezulbub/capability-extractor.ts",
  "src/beezulbub/adaptation-plan.ts",
  "src/beezulbub/report.ts",
  "src/beezulbub/registry.ts",
  "scripts/beezulbub-scout.ts",
  "scripts/beezulbub-digest.ts",
  "scripts/beezulbub-score.ts",
  "scripts/beezulbub-report.ts",
  "tests/beezulbub-scout.test.ts",
  "tests/beezulbub-digest.test.ts",
  "tests/beezulbub-score.test.ts",
  "tests/beezulbub-poison-filter.test.ts",
  "tests/beezulbub-report.test.ts",
  "tests/fixtures/beezulbub/clean-dashboard/package.json",
  "tests/fixtures/beezulbub/risky-repo/package.json",
  "tests/fixtures/beezulbub/candidates.json",
  "docs/BEEZULBUB.md",
  "docs/OPEN_SOURCE_CANNIBALISATION.md",
  "docs/CAPABILITY_SCORING.md",
  "docs/POISON_FILTER.md",
  // Phase 11B: Beezulbub live scout + batch
  "src/beezulbub/github-search.ts",
  "src/beezulbub/batch-digest.ts",
  "src/beezulbub/candidate-compare.ts",
  "src/beezulbub/live-scout.ts",
  "src/beezulbub/manual-clone.ts",
  "scripts/beezulbub-batch.ts",
  "scripts/beezulbub-compare.ts",
  "tests/beezulbub-live-scout.test.ts",
  "tests/beezulbub-batch.test.ts",
  "tests/beezulbub-compare.test.ts",
  "tests/beezulbub-manual-clone.test.ts",
  "tests/fixtures/beezulbub/batch-repos.json",
  "docs/BEEZULBUB_LIVE_SCOUT.md",
  "docs/BEEZULBUB_BATCH_DIGEST.md",
  "docs/BEEZULBUB_GITHUB_SEARCH.md",
  // Phase 11C: Pack skeleton generation
  "src/beezulbub/pack-types.ts",
  "src/beezulbub/pack-plan.ts",
  "src/beezulbub/pack-generator.ts",
  "src/beezulbub/pack-registry.ts",
  "src/beezulbub/pack-safety.ts",
  "src/beezulbub/pack-report.ts",
  "scripts/beezulbub-pack-plan.ts",
  "scripts/beezulbub-pack-generate.ts",
  "scripts/beezulbub-pack-list.ts",
  "tests/beezulbub-pack-plan.test.ts",
  "tests/beezulbub-pack-generator.test.ts",
  "tests/beezulbub-pack-registry.test.ts",
  "tests/beezulbub-pack-safety.test.ts",
  "docs/BEEZULBUB_PACKS.md",
  "docs/ADAPTIVE_PACK_SKELETONS.md",
  "docs/PACK_MANIFEST_CONTRACT.md",
  // Phase 11D: Pack Governance + Capability Registry
  "src/beezulbub/pack-lifecycle.ts",
  "src/beezulbub/capability-registry.ts",
  "src/beezulbub/provenance-ledger.ts",
  "src/beezulbub/pack-verifier.ts",
  "src/beezulbub/pack-promotion.ts",
  "src/beezulbub/pack-conflicts.ts",
  "src/beezulbub/cto-contracts.ts",
  "scripts/beezulbub-capability-list.ts",
  "scripts/beezulbub-pack-verify.ts",
  "scripts/beezulbub-pack-promote.ts",
  "scripts/beezulbub-pack-conflicts.ts",
  "tests/beezulbub-capability-registry.test.ts",
  "tests/beezulbub-provenance-ledger.test.ts",
  "tests/beezulbub-pack-conflicts.test.ts",
  "tests/beezulbub-pack-verifier.test.ts",
  "tests/beezulbub-pack-promotion.test.ts",
  "docs/CAPABILITY_REGISTRY.md",
  "docs/PACK_LIFECYCLE.md",
  "docs/PACK_VERIFICATION.md",
  "docs/CTO_PACK_CONTRACT.md",
  // Phase 11E: Pack Implementation Engine
  "src/beezulbub/pack-implementation-types.ts",
  "src/beezulbub/pack-implementation-templates.ts",
  "src/beezulbub/pack-implementation-engine.ts",
  "src/beezulbub/pack-implementation-report.ts",
  "scripts/beezulbub-pack-implement.ts",
  "tests/beezulbub-pack-implementation-templates.test.ts",
  "tests/beezulbub-pack-implementation-engine.test.ts",
  "docs/PACK_IMPLEMENTATION_ENGINE.md",
  // Phase 11F: Orchestrator + CTO MVP
  "src/hartos/orchestrator-types.ts",
  "src/hartos/request-classifier.ts",
  "src/hartos/strategy-review.ts",
  "src/hartos/cto-review.ts",
  "src/hartos/capability-gap.ts",
  "src/hartos/build-plan.ts",
  "src/hartos/handover.ts",
  "src/hartos/orchestrator-report.ts",
  "src/hartos/orchestrator.ts",
  "scripts/hartos-orchestrate.ts",
  "scripts/hartos-strategy-review.ts",
  "scripts/hartos-cto-review.ts",
  "scripts/hartos-build-plan.ts",
  "scripts/hartos-handover.ts",
  "tests/hartos-request-classifier.test.ts",
  "tests/hartos-strategy-review.test.ts",
  "tests/hartos-cto-review.test.ts",
  "tests/hartos-capability-gap.test.ts",
  "tests/hartos-build-plan.test.ts",
  "tests/hartos-orchestrator.test.ts",
  "tests/hartos-handover.test.ts",
  "docs/HARTOS_ORCHESTRATOR.md",
  "docs/HARTOS_CTO_MVP.md",
  "docs/HARTOS_STRATEGY_REVIEW.md",
  "docs/HARTOS_BUILD_PLAN_CONTRACT.md",
  "docs/HARTOS_PHASE_11F_HANDOVER.md",
  // Phase 11G: Command Center Data Contract
  "src/command-center/command-center-types.ts",
  "src/command-center/card-registry.ts",
  "src/command-center/data-contract.ts",
  "src/command-center/read-model.ts",
  "src/command-center/action-contract.ts",
  "src/command-center/approval-contract.ts",
  "src/command-center/cockpit-plan.ts",
  "src/command-center/command-center-report.ts",
  "src/command-center/command-center.ts",
  "scripts/command-center-contract.ts",
  "scripts/command-center-cards.ts",
  "scripts/command-center-plan.ts",
  "tests/command-center-card-registry.test.ts",
  "tests/command-center-data-contract.test.ts",
  "tests/command-center-read-model.test.ts",
  "tests/command-center-action-contract.test.ts",
  "tests/command-center-approval-contract.test.ts",
  "tests/command-center-cockpit-plan.test.ts",
  "docs/COMMAND_CENTER_DATA_CONTRACT.md",
  "docs/COMMAND_CENTER_CARD_REGISTRY.md",
  "docs/COMMAND_CENTER_ACTION_CONTRACT.md",
  "docs/COMMAND_CENTER_COCKPIT_PLAN.md",
  "docs/HARTOS_PHASE_11G_HANDOVER.md",
  // Phase 11H: Local Visible Cockpit
  "src/cockpit/cockpit-types.ts",
  "src/cockpit/cockpit-state.ts",
  "src/cockpit/cockpit-read-model.ts",
  "src/cockpit/cockpit-renderer.ts",
  "src/cockpit/cockpit-server.ts",
  "src/cockpit/cockpit-orchestrator-bridge.ts",
  "src/cockpit/cockpit-report.ts",
  "src/cockpit/cockpit.ts",
  "scripts/cockpit-web.ts",
  "scripts/cockpit-snapshot.ts",
  "scripts/cockpit-ask.ts",
  "tests/cockpit-read-model.test.ts",
  "tests/cockpit-renderer.test.ts",
  "tests/cockpit-server.test.ts",
  "tests/cockpit-orchestrator-bridge.test.ts",
  "tests/cockpit-report.test.ts",
  "docs/LOCAL_VISIBLE_COCKPIT.md",
  "docs/COCKPIT_ORCHESTRATOR_MESSAGE_BOX.md",
  "docs/COCKPIT_SECURITY_BOUNDARIES.md",
  "docs/HARTOS_PHASE_11H_HANDOVER.md",
  // Phase 11I: LLM Gateway + read-only real integrations
  "src/llm/llm-types.ts",
  "src/llm/llm-gateway.ts",
  "src/llm/prompt-contracts.ts",
  "src/llm/output-validator.ts",
  "src/llm/redaction.ts",
  "src/llm/usage-log.ts",
  "src/llm/index.ts",
  "src/llm/providers/openai-provider.ts",
  "src/llm/providers/deterministic-provider.ts",
  "src/agents/agent-types.ts",
  "src/agents/agent-registry.ts",
  "src/agents/agent-read-model.ts",
  "src/agents/ops-agent-adapter.ts",
  "src/agents/fitness-agent-adapter.ts",
  "src/agents/agent-report.ts",
  "src/agents/index.ts",
  "src/read-models/read-model-types.ts",
  "src/read-models/read-model-registry.ts",
  "src/read-models/supabase-read-client.ts",
  "src/read-models/ops-read-model.ts",
  "src/read-models/fitness-read-model.ts",
  "src/read-models/read-model-report.ts",
  "src/read-models/index.ts",
  "scripts/llm-status.ts",
  "scripts/llm-test.ts",
  "scripts/agents-status.ts",
  "scripts/read-models-status.ts",
  "tests/llm-gateway.test.ts",
  "tests/llm-output-validator.test.ts",
  "tests/llm-redaction.test.ts",
  "tests/llm-provider-selection.test.ts",
  "tests/llm-usage-log.test.ts",
  "tests/agent-registry.test.ts",
  "tests/agent-read-model.test.ts",
  "tests/ops-agent-adapter.test.ts",
  "tests/fitness-agent-adapter.test.ts",
  "tests/agent-report.test.ts",
  "tests/read-model-registry.test.ts",
  "tests/supabase-read-client.test.ts",
  "tests/ops-read-model.test.ts",
  "tests/fitness-read-model.test.ts",
  "tests/read-model-report.test.ts",
  "tests/cockpit-agent-integration.test.ts",
  "agent-integrations.example.json",
  "read-models.example.json",
  "docs/LLM_GATEWAY.md",
  "docs/LLM_PROVIDER_BOUNDARY.md",
  "docs/AGENT_INTEGRATION_READ_MODEL.md",
  "docs/OPS_FITNESS_AGENT_ADAPTERS.md",
  "docs/READ_MODEL_INTEGRATION.md",
  "docs/SUPABASE_READ_ONLY_BOUNDARY.md",
  "docs/HARTOS_PHASE_11I_HANDOVER.md",
  // Phase 11J: Cloudflare hosted read-only cockpit + Factory deployment bridge
  "src/runtime/cloudflare-cockpit-types.ts",
  "src/runtime/cloudflare-cockpit-worker.ts",
  "src/runtime/cloudflare-env.ts",
  "src/runtime/cloudflare-response.ts",
  "src/runtime/cloudflare-security.ts",
  "src/runtime/cloudflare-deploy-bridge.ts",
  "scripts/cockpit-cloudflare-check.ts",
  "scripts/cockpit-cloudflare-dry-run.ts",
  "scripts/cockpit-cloudflare-deploy-plan.ts",
  "scripts/cockpit-cloudflare-deploy.ts",
  "tests/cloudflare-cockpit-worker.test.ts",
  "tests/cloudflare-cockpit-security.test.ts",
  "tests/cloudflare-cockpit-routes.test.ts",
  "tests/cloudflare-cockpit-env.test.ts",
  "tests/cloudflare-cockpit-deploy-bridge.test.ts",
  "tests/cloudflare-cockpit-reports.test.ts",
  ".dev.vars.example",
  "docs/CLOUDFLARE_HOSTED_COCKPIT.md",
  "docs/CLOUDFLARE_COCKPIT_SECURITY.md",
  "docs/CLOUDFLARE_ACCESS_SETUP.md",
  "docs/CLOUDFLARE_FACTORY_DEPLOYMENT_BRIDGE.md",
  "docs/HARTOS_PHASE_11J_HANDOVER.md",
  // Phase 17B: dry-run agent-creation planner (backported from Command Center 17A)
  "src/cockpit/agent-planner/agent-planner.ts",
  "src/cockpit/agent-planner/index.ts",
  "tests/cockpit-agent-planner.test.ts",
];

interface ContentCheck {
  file: string;
  required: string[];
  description: string;
}

const requiredContentChecks: ContentCheck[] = [
  {
    file: "templates/agent.yaml.template",
    required: ["identifier_contract:", "approval_requirements:", "observability:", "ocr_policy:", "callback_token_contract:", "idempotency_contract:", "rollback:"],
    description: "agent.yaml.template must have all Phase 1 contract sections",
  },
  {
    file: "templates/identifier-contract.ts",
    required: ["external IDs NEVER enter UUID", "requireUuid", "buildIdentifiers", "validateRowIdentifiers"],
    description: "identifier-contract.ts must enforce external ID separation",
  },
  {
    file: "templates/idempotency-key.ts",
    required: ["LLM", "makeIdempotencyKey", "detectBatchDuplicates", "assertNoBatchDuplicates"],
    description: "idempotency-key.ts must forbid LLM-generated keys",
  },
  {
    file: "templates/observability-debug.ts",
    required: ["trace_id", "failure_code", "REDACTED", "sanitizeMetadata", "emitDebugEvent"],
    description: "observability-debug.ts must include required debug fields and sanitization",
  },
  {
    file: "templates/file-extraction-ocr.ts",
    required: ["degraded", "MIN_USEFUL_CHARS", "ocrAttempted", "analysisEligible", "downloadProof"],
    description: "file-extraction-ocr.ts must include OCR and degraded-proof fields",
  },
  {
    file: "templates/approval-token.sql",
    required: ["tok", "consumed_at", "telegram_chat_id", "telegram_user_id", "action_tokens", "64"],
    description: "approval-token.sql must include token safety constraints",
  },
  {
    file: "templates/supabase-schema-contract.sql",
    required: ["CHECK", "TypeScript", "smoke test", "debug_events", "trace_id"],
    description: "supabase-schema-contract.sql must include check constraint parity and smoke test",
  },
  {
    file: "templates/runtime/src/telegram/router.ts",
    required: ["tok:", "callback_token_validation", "generatedCommandNames", "trigger.enqueue"],
    description: "Telegram router must enforce auth, callback token routing, and generated command enqueue",
  },
  {
    file: "templates/runtime/src/telegram/parser.ts",
    required: ["TELEGRAM_ALLOWED_USER_IDS", "TELEGRAM_ALLOWED_CHAT_IDS", "isAuthorizedTelegramUpdate"],
    description: "Telegram parser must normalize updates and enforce env allowlists",
  },
  {
    file: "templates/runtime/src/lib/action-tokens.ts",
    required: ["64 bytes", "consumedAt", "runApprovedAction", "markConsumed"],
    description: "Action token runtime must preserve Telegram callback limits and consume only after success",
  },
  {
    file: "templates/runtime/src/lib/debug.ts",
    required: ["sanitizeMetadata", "REDACTED", "ENABLE_DEBUG_EVENTS"],
    description: "Debug runtime must sanitize metadata and be env-gated",
  },
  {
    file: "templates/runtime/supabase/migrations/000003_action_tokens.sql",
    required: ["telegram_chat_id text", "telegram_user_id text", "char_length(tok) <= 20", "consumed_at"],
    description: "Action token migration must keep Telegram IDs as text and token short",
  },
  {
    file: "templates/env.example.template",
    required: ["SUPABASE_URL=", "TELEGRAM_WEBHOOK_URL=", "TRIGGER_SECRET_KEY=", "CLOUDFLARE_WORKER_URL=", "ALLOW_LIVE_SMOKE_MUTATION=false", "ALLOW_TELEGRAM_TEST_SEND=false"],
    description: ".env.example must include Phase 4 provider placeholders and smoke gates",
  },
  {
    file: "templates/runtime/scripts/smoke-live.ts",
    required: ["ALLOW_LIVE_SMOKE_MUTATION", "verifyCoreTables", "sendOptionalTestMessage"],
    description: "Live smoke must verify providers and gate live mutations",
  },
  {
    file: "templates/runtime/src/telegram/sender.ts",
    required: ["ALLOW_TELEGRAM_TEST_SEND", "TEST_TELEGRAM_CHAT_ID", "getMe", "sendMessage"],
    description: "Telegram sender must support safe getMe and gated test sends",
  },
  {
    file: "templates/runtime/src/runtime/env.ts",
    required: ["requireEnv", "optionalEnv", "redact", "checkProviderStatus", "present", "missing"],
    description: "Runtime env helper must check providers and avoid raw secret output",
  },
  // Phase 5 content checks
  {
    file: "templates/runtime/src/supabase/migration-runner.ts",
    required: ["planMigrations", "markApplied", "validateMigrationFiles", "FILENAME_PATTERN", "formatMigrationReport"],
    description: "Migration runner must validate filenames, detect duplicates, track ledger, and format reports",
  },
  {
    file: "templates/runtime/src/runtime/deployment-report.ts",
    required: ["buildDeploymentReport", "formatDeploymentReport", "assertNoSecrets", "writeDeploymentReport"],
    description: "Deployment report must build, format, check for secrets, and write reports",
  },
  {
    file: "templates/runtime/scripts/apply-supabase-migrations.ts",
    required: ["ALLOW_SUPABASE_MIGRATION_APPLY", "CONFIRM_PRODUCTION_DEPLOY", "production", "--mark-applied"],
    description: "Migration apply script must enforce both apply gate and production gate",
  },
  {
    file: "templates/runtime/scripts/deploy-cloudflare.ts",
    required: ["ALLOW_CLOUDFLARE_DEPLOY", "CONFIRM_PRODUCTION_DEPLOY", "wrangler", "/health"],
    description: "Cloudflare deploy script must enforce gates and verify health after deploy",
  },
  {
    file: "templates/runtime/scripts/register-telegram-webhook.ts",
    required: ["ALLOW_TELEGRAM_WEBHOOK_REGISTER", "CONFIRM_PRODUCTION_DEPLOY", "registerTelegramWebhook"],
    description: "Telegram webhook script must enforce both webhook gate and production gate",
  },
  {
    file: "templates/runtime/scripts/promote.ts",
    required: ["CONFIRM_PRODUCTION_DEPLOY", "ALLOW_CLOUDFLARE_DEPLOY", "ALLOW_SUPABASE_MIGRATION_APPLY", "ALLOW_TELEGRAM_WEBHOOK_REGISTER"],
    description: "Promote script must check all four deployment gates",
  },
  {
    file: "templates/runtime/scripts/check-deployment-readiness.ts",
    required: ["ReadinessCheck", "ReadinessReport", "planMigrations", "checkProviderStatus"],
    description: "Deployment readiness check must cover providers, gates, and migration plan",
  },
  {
    file: "templates/env.example.template",
    required: [
      "SUPABASE_URL=", "TELEGRAM_WEBHOOK_URL=", "TRIGGER_SECRET_KEY=", "CLOUDFLARE_WORKER_URL=",
      "ALLOW_LIVE_SMOKE_MUTATION=false", "ALLOW_TELEGRAM_TEST_SEND=false",
      "ALLOW_SUPABASE_MIGRATION_APPLY=false", "ALLOW_CLOUDFLARE_DEPLOY=false",
      "ALLOW_TELEGRAM_WEBHOOK_REGISTER=false", "CONFIRM_PRODUCTION_DEPLOY=false",
    ],
    description: ".env.example must include all Phase 4 + Phase 5 placeholders and gates (all false by default)",
  },
  {
    file: "templates/runtime/.env.staging.example",
    required: ["APP_ENV=staging", "STAGING_CLOUDFLARE_WORKER_URL=", "ALLOW_CLOUDFLARE_DEPLOY=false"],
    description: ".env.staging.example must have staging profile and deployment gates",
  },
  {
    file: "templates/runtime/.env.production.example",
    required: ["APP_ENV=production", "PRODUCTION_CLOUDFLARE_WORKER_URL=", "CONFIRM_PRODUCTION_DEPLOY=false"],
    description: ".env.production.example must have production profile and all gates false",
  },
  // Phase 6 content checks
  {
    file: "templates/runtime/src/provisioning/types.ts",
    required: ["ProviderAdapter", "ProvisionStep", "ProvisionPlan", "ProvisionLedger", "ProvisionContext", "not_implemented", "gate_missing"],
    description: "provisioning types must define all core interfaces and status values",
  },
  {
    file: "templates/runtime/src/provisioning/gates.ts",
    required: ["ALLOW_AUTO_PROVISION", "CONFIRM_STAGING_PROVISION", "CONFIRM_PRODUCTION_DEPLOY", "checkStepGate", "checkAllAutoGates"],
    description: "gates module must enforce all Phase 6 gates",
  },
  {
    file: "templates/runtime/src/provisioning/engine.ts",
    required: ["not_implemented", "gate_missing", "runProvisionEngine", "checkStepGate"],
    description: "engine must handle not_implemented and gate_missing correctly",
  },
  {
    file: "templates/runtime/src/provisioning/report.ts",
    required: ["assertNoSecrets", "formatProvisionPlan", "formatProvisionResult", "writeReport"],
    description: "report module must include secret assertion and format functions",
  },
  {
    file: "templates/runtime/src/provisioning/adapters/mock.ts",
    required: ["MockAdapter", "no real provider", "apply"],
    description: "mock adapter must explicitly state it doesn't call real providers",
  },
  {
    file: "templates/runtime/scripts/provision-auto.ts",
    required: ["ALLOW_AUTO_PROVISION", "CONFIRM_STAGING_PROVISION", "CONFIRM_PRODUCTION_DEPLOY", "not_implemented", "Phase 7"],
    description: "provision-auto must check all gates and explain Phase 7 scope",
  },
  {
    file: "templates/env.example.template",
    required: [
      "ALLOW_AUTO_PROVISION=false", "CONFIRM_STAGING_PROVISION=false",
      "ALLOW_SUPABASE_PROVISION=false", "ALLOW_CLOUDFLARE_PROVISION=false",
      "ALLOW_TELEGRAM_PROVISION=false", "CONFIRM_PRODUCTION_DEPLOY=false",
    ],
    description: ".env.example must include all Phase 6 provisioning gates set to false",
  },
  // Phase 7A content checks
  {
    file: "templates/runtime/src/provisioning/adapters/github.ts",
    required: ["GitHubAdapter", "ALLOW_GITHUB_PROVISION", "ALLOW_GITHUB_PUSH", "already_exists", "created", "GITHUB_TOKEN"],
    description: "GitHub adapter must implement real apply(), check gates, and handle already_exists",
  },
  {
    file: "templates/runtime/src/provisioning/adapters/github.ts",
    required: ["GITHUB_TOKEN", "never"],
    description: "GitHub adapter must never log the token (safety comment)",
  },
  {
    file: "templates/runtime/src/provisioning/adapters/openai.ts",
    required: ["OpenAIAdapter", "ALLOW_OPENAI_VERIFY", "OPENAI_MODEL", "verify_model"],
    description: "OpenAI adapter must implement real verification with gate check",
  },
  {
    file: "templates/runtime/src/provisioning/git-local.ts",
    required: ["GitLocalOps", "realGitOps", "createMockGitOps", "spawnSync"],
    description: "git-local must export injectable interface and mock factory",
  },
  {
    file: "templates/env.example.template",
    required: ["GITHUB_TOKEN=", "GITHUB_OWNER=", "GITHUB_REPO_NAME=", "ALLOW_GITHUB_PUSH=false", "OPENAI_MODEL="],
    description: ".env.example must include Phase 7A GitHub and OpenAI env vars",
  },
  // Phase 7B content checks
  {
    file: "templates/runtime/src/provisioning/adapters/cloudflare.ts",
    required: ["CloudflareAdapter", "ALLOW_CLOUDFLARE_DEPLOY", "ALLOW_CLOUDFLARE_SECRET_UPLOAD", "manual_required", "verify_health"],
    description: "Cloudflare adapter must implement real apply(), check gates, and handle manual_required for secrets",
  },
  {
    file: "templates/runtime/src/provisioning/adapters/cloudflare.ts",
    required: ["CLOUDFLARE_API_TOKEN", "never"],
    description: "Cloudflare adapter must never log the API token (safety comment)",
  },
  {
    file: "templates/runtime/src/provisioning/cloudflare-local.ts",
    required: ["CloudflareOps", "realCloudflareOps", "createMockCloudflareOps", "spawnSync"],
    description: "cloudflare-local must export injectable interface and mock factory",
  },
  {
    file: "templates/env.example.template",
    required: ["CLOUDFLARE_API_TOKEN=", "CLOUDFLARE_ACCOUNT_ID=", "CLOUDFLARE_WORKER_NAME=", "ALLOW_CLOUDFLARE_SECRET_UPLOAD=false"],
    description: ".env.example must include Phase 7B Cloudflare provisioning env vars",
  },
  // Phase 7C content checks
  {
    file: "templates/runtime/src/provisioning/adapters/telegram.ts",
    required: ["TelegramAdapter", "ALLOW_TELEGRAM_WEBHOOK_REGISTER", "ALLOW_TELEGRAM_TEST_SEND", "verify_bot", "verify_webhook", "test_send"],
    description: "Telegram adapter must implement all Phase 7C steps with gate checks",
  },
  {
    file: "templates/runtime/src/provisioning/adapters/telegram.ts",
    required: ["TELEGRAM_BOT_TOKEN", "NEVER", "never"],
    description: "Telegram adapter must never log the bot token (safety comment)",
  },
  {
    file: "templates/runtime/src/provisioning/telegram-local.ts",
    required: ["TelegramOps", "defaultTelegramOpsFactory", "createMockTelegramOps", "getMe", "setWebhook", "getWebhookInfo", "sendMessage"],
    description: "telegram-local must export interface, factory, and mock",
  },
  {
    file: "templates/runtime/src/provisioning/telegram-local.ts",
    required: ["NEVER log", "token", "sanitize"],
    description: "telegram-local must sanitize output and never log the token URL",
  },
  // Phase 7D content checks
  {
    file: "templates/runtime/src/provisioning/adapters/supabase.ts",
    required: ["SupabaseAdapter", "ALLOW_SUPABASE_PROJECT_CREATE", "ALLOW_SUPABASE_MIGRATION_APPLY", "manual_required", "verify_tables"],
    description: "Supabase adapter must implement real apply() with gate checks and manual_required",
  },
  {
    file: "templates/runtime/src/provisioning/adapters/supabase.ts",
    required: ["SUPABASE_SERVICE_ROLE_KEY", "NEVER", "never"],
    description: "Supabase adapter must never log the service role key (safety comment)",
  },
  {
    file: "templates/runtime/src/provisioning/supabase-local.ts",
    required: ["SupabaseOps", "defaultSupabaseOpsFactory", "createMockSupabaseOps", "tableExists", "applyMigrations", "createProject"],
    description: "supabase-local must export interface, factory, and mock",
  },
  {
    file: "templates/env.example.template",
    required: ["SUPABASE_ACCESS_TOKEN=", "SUPABASE_PROJECT_REF=", "SUPABASE_ORG_ID=", "ALLOW_SUPABASE_PROJECT_CREATE=false"],
    description: ".env.example must include Phase 7D Supabase provisioning env vars",
  },
  // Phase 7E content checks
  {
    file: "templates/runtime/src/provisioning/adapters/trigger.ts",
    required: ["TriggerAdapter", "ALLOW_TRIGGER_TASK_REGISTER", "ALLOW_TRIGGER_DEPLOY", "manual_required", "verify_project", "verify_task"],
    description: "Trigger adapter must implement real apply() with gate checks and manual_required",
  },
  {
    file: "templates/runtime/src/provisioning/adapters/trigger.ts",
    required: ["TRIGGER_SECRET_KEY", "NEVER", "never"],
    description: "Trigger adapter must never log the secret key (safety comment)",
  },
  {
    file: "templates/runtime/src/provisioning/trigger-local.ts",
    required: ["TriggerOps", "defaultTriggerOpsFactory", "createMockTriggerOps", "verifyProject", "listTasks", "registerTasks", "parseExpectedTasks"],
    description: "trigger-local must export interface, factory, mock, and task name parser",
  },
  {
    file: "templates/env.example.template",
    required: ["TRIGGER_PROJECT_ID=", "TRIGGER_API_URL=", "TRIGGER_EXPECTED_TASKS=", "ALLOW_TRIGGER_TASK_REGISTER=false"],
    description: ".env.example must include Phase 7E Trigger.dev provisioning env vars",
  },
  // Phase 8 content checks
  {
    file: "templates/runtime/src/launch/types.ts",
    required: ["LaunchStatus", "LaunchReport", "LaunchStep", "StagingLaunchOptions", "success", "partial", "blocked_missing_gate", "blocked_manual_required", "failed"],
    description: "launch types must define all launch statuses and report shapes",
  },
  {
    file: "templates/runtime/src/launch/orchestrator.ts",
    required: ["runStagingLaunch", "ALLOW_AUTO_PROVISION", "CONFIRM_STAGING_PROVISION", "manual_required", "gate_missing", "staging"],
    description: "orchestrator must respect gates and handle manual_required",
  },
  {
    file: "templates/runtime/src/launch/report.ts",
    required: ["formatLaunchReport", "writeLaunchReport", "assertNoSecretsInReport", "deriveLaunchStatus"],
    description: "launch report must include secret safety check and status derivation",
  },
  {
    file: "templates/runtime/scripts/launch-staging.ts",
    required: ["runStagingLaunch", "__AGENT_NAME__", "launch-reports"],
    description: "launch:staging script must use orchestrator and write to launch-reports",
  },
  // Phase 9 content checks
  {
    file: "templates/runtime/src/launch/types.ts",
    required: ["blocked_no_staging_proof", "blocked_staging_not_green", "StagingProof", "ProductionLaunchOptions", "ObservabilityResult"],
    description: "launch types must include Phase 9 production statuses and types",
  },
  {
    file: "templates/runtime/src/launch/promotion.ts",
    required: ["ALLOW_PRODUCTION_PROMOTION", "CONFIRM_PRODUCTION_DEPLOY", "readLatestStagingProof", "checkProductionPromotionGates"],
    description: "promotion module must enforce production gates and staging proof",
  },
  {
    file: "templates/runtime/src/launch/observability-check.ts",
    required: ["checkObservability", "debug_events", "SUPABASE_SERVICE_ROLE_KEY", "NEVER"],
    description: "observability check must use debug_events and never log service role key",
  },
  {
    file: "templates/runtime/scripts/promote-production.ts",
    required: ["runProductionLaunch", "__AGENT_NAME__", "ALLOW_PRODUCTION_PROMOTION"],
    description: "promote:production script must require production gates",
  },
  {
    file: "templates/runtime/.github/workflows/staging-checks.yml.example",
    required: ["npm install", "npm run typecheck", "npm test", "npm run launch:plan", "No real secrets"],
    description: "CI template must run safe checks and not include real secrets",
  },
  // Phase 10 content checks
  {
    file: "templates/runtime/src/bootstrap/types.ts",
    required: ["BootstrapStatus", "BootstrapStep", "BootstrapPlan", "BootstrapResult", "manual_required", "gate_missing"],
    description: "bootstrap types must define all core bootstrap types and statuses",
  },
  {
    file: "templates/runtime/src/bootstrap/bootstrap-engine.ts",
    required: ["ALLOW_BOOTSTRAP_PROVISION", "CONFIRM_BOOTSTRAP_PROVISION", "runBootstrapEngine", "gate_missing"],
    description: "bootstrap engine must enforce both bootstrap gates",
  },
  {
    file: "templates/runtime/src/bootstrap/secret-destinations.ts",
    required: ["SECRET_DESTINATIONS", "formatSecretDestinations", "getMissingSecrets", "wrangler secret put"],
    description: "secret destinations must include wrangler commands for Cloudflare secrets",
  },
  {
    file: "templates/runtime/scripts/bootstrap-auto.ts",
    required: ["ALLOW_BOOTSTRAP_PROVISION", "CONFIRM_BOOTSTRAP_PROVISION", "runBootstrapEngine"],
    description: "bootstrap:auto script must check both bootstrap gates",
  },
  {
    file: "templates/env.example.template",
    required: ["ALLOW_BOOTSTRAP_PROVISION=false", "CONFIRM_BOOTSTRAP_PROVISION=false", "ALLOW_LAUNCH_NOTIFICATIONS=false"],
    description: ".env.example must include Phase 10 bootstrap gates set to false",
  },
  // Phase 11A content checks
  {
    file: "templates/runtime/src/beezulbub/types.ts",
    required: ["BeezulbubVerdict", "BeezulbubScore", "RepoDigest", "PoisonFlag", "ExtractableCapability", "DEVOUR", "REJECT_LICENSE"],
    description: "Beezulbub types must define all verdicts, score shape, and digest structure",
  },
  {
    file: "templates/runtime/src/beezulbub/poison-filter.ts",
    required: ["checkFilePaths", "checkCodeContent", "committed_env", "hardcoded_password", "critical"],
    description: "Poison filter must detect .env committed, hardcoded creds, and classify severity",
  },
  {
    file: "templates/runtime/src/beezulbub/license-check.ts",
    required: ["checkLicense", "SAFE_LICENSES", "RISKY_LICENSES", "canDevour", "AGPL"],
    description: "License check must classify MIT/Apache as safe and GPL/AGPL as risky",
  },
  {
    file: "templates/runtime/src/beezulbub/report.ts",
    required: ["formatDigestReport", "writeDigestReport", "assertNoSecretsInBeezulbubReport"],
    description: "Beezulbub report must include secret safety check",
  },
  {
    file: "templates/runtime/scripts/beezulbub-digest.ts",
    required: ["manual_required", "http", "clone", "__AGENT_NAME__"],
    description: "beezulbub:digest must return manual_required for URLs and document clone step",
  },
  // Phase 11B content checks
  {
    file: "templates/runtime/src/beezulbub/github-search.ts",
    required: ["searchGitHub", "BEEZULBUB_ALLOW_NETWORK", "Authorization", "NEVER"],
    description: "GitHub search must require network gate and never log the Authorization header",
  },
  {
    file: "templates/runtime/src/beezulbub/manual-clone.ts",
    required: ["isGitUrl", "generateCloneCommand", "external-repos", "BEEZULBUB_ALLOW_CLONE"],
    description: "Manual clone must detect git URLs and generate safe clone commands",
  },
  {
    file: "templates/runtime/src/beezulbub/batch-digest.ts",
    required: ["runBatchDigest", "loadBatchConfig", "formatBatchReport", "ranking", "topCandidate"],
    description: "Batch digest must process multiple repos and produce ranking",
  },
  {
    file: "templates/runtime/src/beezulbub/candidate-compare.ts",
    required: ["compareFromReports", "formatComparisonReport", "topCandidate", "cleanestLicense"],
    description: "Compare must read reports and identify best candidates by multiple dimensions",
  },
  {
    file: "templates/env.example.template",
    required: ["BEEZULBUB_ALLOW_NETWORK=false", "BEEZULBUB_ALLOW_CLONE=false", "BEEZULBUB_MAX_CANDIDATES="],
    description: ".env.example must include Phase 11B Beezulbub network/clone gates",
  },
  // Phase 11C content checks
  {
    file: "templates/runtime/src/beezulbub/pack-types.ts",
    required: ["PackManifest", "PackGenerateOptions", "PackGenerateResult", "PackPlanResult", "PackStatus", "skeleton"],
    description: "Pack types must define all manifest/generation/plan shapes and skeleton status",
  },
  {
    file: "templates/runtime/src/beezulbub/pack-generator.ts",
    required: ["generatePack", "blocked_missing_approval", "blocked_bad_verdict", "blocked_existing_pack", "approve-devour", "BEEZULBUB_ALLOW_PACK_GENERATE"],
    description: "Pack generator must enforce both approval flag and env gate, and handle all block states",
  },
  {
    file: "templates/runtime/src/beezulbub/pack-safety.ts",
    required: ["scanPackContent", "redactSecrets", "formatSafetyIssues", "forbidden_file", ".env"],
    description: "Pack safety scanner must detect secrets and forbidden files like .env",
  },
  {
    file: "templates/env.example.template",
    required: ["BEEZULBUB_ALLOW_PACK_GENERATE=false", "BEEZULBUB_PACK_OUTPUT_DIR=packs"],
    description: ".env.example must include Phase 11C pack generation gates",
  },
  // Phase 11D content checks
  {
    file: "templates/runtime/src/beezulbub/pack-lifecycle.ts",
    required: ["PACK_STATUS_ORDER", "canPromoteTo", "isValidPackStatus", "isUsablePackStatus", "CapabilityStatus"],
    description: "Pack lifecycle must define status order, transition guard, and capability status type",
  },
  {
    file: "templates/runtime/src/beezulbub/capability-registry.ts",
    required: ["loadRegistry", "saveRegistry", "registerPackGenerated", "updateCapabilityStatus", "formatCapabilityList"],
    description: "Capability registry must export all CRUD and format functions",
  },
  {
    file: "templates/runtime/src/beezulbub/provenance-ledger.ts",
    required: ["loadLedger", "saveLedger", "recordProvenance", "hasProvenance", "thirdPartyCodeCopied"],
    description: "Provenance ledger must track third-party code status and record entries",
  },
  {
    file: "templates/runtime/src/beezulbub/pack-verifier.ts",
    required: ["verifyPack", "formatVerifyReport", "PackVerifyResult", "VerificationCheck", "nextAction"],
    description: "Pack verifier must run structured checks and format results",
  },
  {
    file: "templates/runtime/src/beezulbub/pack-promotion.ts",
    required: ["promotepack", "blocked_missing_approval", "blocked_bad_verdict", "blocked_verification_failed", "BEEZULBUB_ALLOW_PACK_PROMOTE"],
    description: "Pack promotion must gate on env + CLI and verify before promoting",
  },
  {
    file: "templates/runtime/src/beezulbub/pack-conflicts.ts",
    required: ["detectConflicts", "formatConflictReport", "ConflictReport", "duplicate_capability_id"],
    description: "Pack conflict detector must identify duplicate capabilities and commands",
  },
  {
    file: "templates/runtime/src/beezulbub/cto-contracts.ts",
    required: ["CTO_READABLE_INPUTS", "CTO_REQUESTABLE_OUTPUTS", "CTO_FORBIDDEN_ASSUMPTIONS", "formatCtoSummary"],
    description: "CTO contracts must define readable/requestable boundaries and forbidden assumptions",
  },
  {
    file: "templates/env.example.template",
    required: ["BEEZULBUB_ALLOW_PACK_PROMOTE=false", "BEEZULBUB_CAPABILITY_REGISTRY_PATH=", "BEEZULBUB_PROVENANCE_LEDGER_PATH="],
    description: ".env.example must include Phase 11D governance gates",
  },
  // Phase 11E content checks
  {
    file: "templates/runtime/src/beezulbub/pack-implementation-engine.ts",
    required: ["implementPack", "blocked_missing_approval", "blocked_bad_status", "blocked_bad_verdict", "BEEZULBUB_ALLOW_PACK_IMPLEMENT"],
    description: "Pack implementation engine must gate on env + CLI and check status/verdict",
  },
  {
    file: "templates/runtime/src/beezulbub/pack-implementation-templates.ts",
    required: ["getImplementationFiles", "HARTOS_HEADER", "HartOS-native scaffold", "Third-party source code was not copied"],
    description: "Implementation templates must include HartOS doctrine markers in all generated stubs",
  },
  {
    file: "templates/env.example.template",
    required: ["BEEZULBUB_ALLOW_PACK_IMPLEMENT=false"],
    description: ".env.example must include Phase 11E implementation gate",
  },
  // Phase 11F content checks
  {
    file: "templates/runtime/src/hartos/orchestrator-types.ts",
    required: ["RequestClassification", "StrategyVerdict", "TechnicalVerdict", "BuildPlanResult", "HandoverResult", "OrchestratorResult"],
    description: "Orchestrator types must define all core request/strategy/CTO/build-plan/handover shapes",
  },
  {
    file: "templates/runtime/src/hartos/request-classifier.ts",
    required: ["classifyRequest", "new_agent_build", "strategy_review", "debug_request", "detectBuildTarget", "requiredCapabilitiesFor"],
    description: "Request classifier must define classifications and build-target/capability helpers",
  },
  {
    file: "templates/runtime/src/hartos/strategy-review.ts",
    required: ["reviewStrategy", "BUILD_NOW", "DO_NOT_BUILD", "NEEDS_MORE_EVIDENCE", "cosplay", "foundation"],
    description: "Strategy review must define verdicts and guard against infrastructure cosplay / foundation-first",
  },
  {
    file: "templates/runtime/src/hartos/cto-review.ts",
    required: ["reviewCto", "detectCapabilityGaps", "provenance", "skeleton", "implementation_draft", "humanApprovalsRequired"],
    description: "CTO review must read capabilities, require provenance, and respect pack lifecycle",
  },
  {
    file: "templates/runtime/src/hartos/capability-gap.ts",
    required: ["detectCapabilityGaps", "planning_only", "pack_skeleton_created", "implementation_draft", "loadRegistry", "hasProvenance"],
    description: "Capability gap must map lifecycle statuses to usability and read registry/ledger",
  },
  {
    file: "templates/runtime/src/hartos/build-plan.ts",
    required: ["generateBuildPlan", "phaseBreakdown", "doNotBuild", "approvalGates", "nextPromptSkeleton"],
    description: "Build plan must produce sequence, approval gates, do-not-build list, and next prompt skeleton",
  },
  {
    file: "templates/runtime/src/hartos/orchestrator.ts",
    required: ["runOrchestrator", "No mutation", "classifyRequest", "reviewCto", "generateBuildPlan"],
    description: "Orchestrator must run the full flow and document no-mutation safety",
  },
  {
    file: "templates/runtime/src/hartos/orchestrator-report.ts",
    required: ["assertNoSecretsInReport", "formatOrchestratorReport", "formatHandoverReport", "writeReport", "writeSidecar"],
    description: "Report module must assert no secrets and format/write all report kinds",
  },
  {
    file: "templates/runtime/src/hartos/handover.ts",
    required: ["generateHandover", "degrades safely", "orchestrator-"],
    description: "Handover must read latest orchestrator sidecar and degrade safely",
  },
  // Phase 11G content checks — Command Center data contract
  {
    file: "templates/runtime/src/command-center/command-center-types.ts",
    required: ["CardDefinition", "CardGroup", "ActionState", "ApprovalCategory", "ApprovalReason", "CardReadModel", "DataContract", "CockpitPlan"],
    description: "Command Center types must define card/action/approval/read-model/contract/plan shapes",
  },
  {
    file: "templates/runtime/src/command-center/action-contract.ts",
    required: ["ACTION_STATES", "execute_provider_mutation", "forbidden", "promote_pack", "deploy_agent", "assertNoDangerousReadOnly", "MUTATION_ACTIONS"],
    description: "Action contract: provider mutation forbidden, mutations gated, dangerous actions never read_only",
  },
  {
    file: "templates/runtime/src/command-center/approval-contract.ts",
    required: ["APPROVAL_CATEGORIES", "APPROVAL_REASONS", "admin_approval", "provider_mutation", "pack_promotion", "assertNoDangerousWithoutApproval"],
    description: "Approval contract must define categories/reasons and gate dangerous actions",
  },
  {
    file: "templates/runtime/src/command-center/card-registry.ts",
    required: ["CARD_REGISTRY", "orchestrator", "factory", "beezulbub", "human_control", "execute_provider_mutation"],
    description: "Card registry must define all groups and block provider mutation",
  },
  {
    file: "templates/runtime/src/command-center/data-contract.ts",
    required: ["ALLOWED_SOURCE_ROOTS", "buildDataContract", "isAllowedSource", "command-center-reports"],
    description: "Data contract must define local source roots (incl. command-center-reports) and assemble safely",
  },
  {
    file: "templates/runtime/src/command-center/read-model.ts",
    required: ["classifyPackUsability", "skeleton", "implementation_draft", "not_usable", "degrades safely", "hasProvenance"],
    description: "Read model must degrade safely and never treat skeleton/draft packs as usable",
  },
  {
    file: "templates/runtime/src/command-center/command-center.ts",
    required: ["read/control surface", "NO mutation", "Orchestrator = brain", "buildCommandCenterSnapshot"],
    description: "Command Center entry must document brain/surface rule and no mutation",
  },
  {
    file: "templates/runtime/src/command-center/command-center-report.ts",
    required: ["assertNoSecretsInReport", "command-center-reports", "formatDataContractReport", "formatCardRegistryReport", "formatCockpitPlanReport", "writeReport"],
    description: "Report module must assert no secrets, format all reports, write to command-center-reports",
  },
  {
    file: "templates/runtime/docs/COMMAND_CENTER_DATA_CONTRACT.md",
    required: ["Orchestrator is the brain", "read/control surface", "does not build UI", "command-center-reports"],
    description: "Data contract doc must state the brain/surface rule and no-UI/no-mutation boundaries",
  },
  {
    file: "templates/runtime/docs/COMMAND_CENTER_ACTION_CONTRACT.md",
    required: ["execute_provider_mutation", "forbidden", "Dangerous actions are never", "admin_approval"],
    description: "Action contract doc must document forbidden provider mutation and gated dangerous actions",
  },
  {
    file: "templates/runtime/generated-package.json.template",
    required: [
      "command-center:contract",
      "command-center:cards",
      "command-center:plan",
      "command-center-card-registry.test.js",
      "beezulbub-pack-conflicts.test.js",
      "beezulbub-pack-implementation-engine.test.js",
    ],
    description: "Generated package.json must wire command-center scripts/tests and the 11F.1 11D/11E coverage patch",
  },
  // Phase 11H content checks — Local Visible Cockpit
  {
    file: "templates/runtime/src/cockpit/cockpit-types.ts",
    required: ["CockpitMessageInput", "CockpitOrchestratorResponse", "CockpitState", "CockpitCardView", "CockpitActionView"],
    description: "Cockpit types must define message/response/state/card/action shapes",
  },
  {
    file: "templates/runtime/src/cockpit/cockpit-state.ts",
    required: ["validateRequest", "looksLikeSecret", "MAX_REQUEST_LENGTH", "non-empty"],
    description: "Cockpit must validate request input and reject secret-looking content",
  },
  {
    file: "templates/runtime/src/cockpit/cockpit-server.ts",
    required: ["/api/orchestrator/message", "/api/state", "/api/reports", "/api/threads", "routeRequest", "No provider"],
    description: "Cockpit server must expose local routes incl. POST /api/orchestrator/message with no provider mutation",
  },
  {
    file: "templates/runtime/src/cockpit/cockpit-renderer.ts",
    required: ["Ask HartOS", "disabled", "FORBIDDEN", "never executes"],
    description: "Cockpit renderer must include Ask HartOS and render dangerous actions as disabled/blocked",
  },
  {
    file: "templates/runtime/src/cockpit/cockpit-orchestrator-bridge.ts",
    required: ["validateRequest", "runOrchestrator", "no provider/Supabase/pack mutation", "writeThreadFile"],
    description: "Cockpit bridge must validate input, call local Orchestrator, and write local threads",
  },
  {
    file: "templates/runtime/src/cockpit/cockpit-report.ts",
    required: ["assertNoSecretsInReport", "cockpit-reports", "cockpit-threads"],
    description: "Cockpit report module must assert no secrets and use cockpit-reports/cockpit-threads",
  },
  {
    file: "templates/runtime/docs/LOCAL_VISIBLE_COCKPIT.md",
    required: ["Local Visible Cockpit", "Ask HartOS", "cockpit-reports"],
    description: "Cockpit doc must describe the Local Visible Cockpit, Ask HartOS, and cockpit-reports",
  },
  {
    file: "templates/runtime/docs/COCKPIT_SECURITY_BOUNDARIES.md",
    required: ["No provider mutation", "No Supabase mutation", "No pack mutation", "disabled", "cockpit-threads"],
    description: "Cockpit security doc must state no provider/Supabase/pack mutation and disabled dangerous actions",
  },
  {
    file: "templates/runtime/docs/COCKPIT_ORCHESTRATOR_MESSAGE_BOX.md",
    required: ["POST /api/orchestrator/message", "Ask HartOS"],
    description: "Cockpit message-box doc must document the POST route and Ask HartOS",
  },
  {
    file: "templates/runtime/generated-package.json.template",
    required: ["cockpit:web", "cockpit:snapshot", "cockpit:ask", "cockpit-read-model.test.js", "cockpit-server.test.js"],
    description: "Generated package.json must wire cockpit scripts and cockpit test files",
  },
  // Phase 11I content checks — LLM Gateway + read-only integrations
  {
    file: "templates/runtime/src/llm/llm-gateway.ts",
    required: ["LlmGateway", "selectProviderMode", "HARTOS_LLM_ENABLE_NETWORK", "deterministic", "fallback"],
    description: "LLM Gateway must select providers, gate network via HARTOS_LLM_ENABLE_NETWORK, and fall back to deterministic",
  },
  {
    file: "templates/runtime/src/llm/providers/openai-provider.ts",
    required: ["networkEnabled", "HARTOS_LLM_ENABLE_NETWORK", "api.openai.com", "never log"],
    description: "OpenAI calls must be confined to the provider, gated by the network flag, and never log the key",
  },
  {
    file: "templates/runtime/src/llm/redaction.ts",
    required: ["redact", "REDACTED", "containsSecret", "SECRET_PATTERNS"],
    description: "Redaction must detect and redact secret-like strings",
  },
  {
    file: "templates/runtime/src/cockpit/cockpit-orchestrator-bridge.ts",
    required: ["LlmGateway", "never mutates"],
    description: "Cockpit bridge must use the governed LLM Gateway (no direct OpenAI calls)",
  },
  {
    file: "templates/runtime/src/agents/agent-registry.ts",
    required: ["agent-integrations.local.json", "READ", "never mutate"],
    description: "Agent registry must read agent-integrations.local.json and stay read-only",
  },
  {
    file: "templates/runtime/src/agents/ops-agent-adapter.ts",
    required: ["READ-ONLY", "ClickUp", "Telegram", "mutate_supabase"],
    description: "Ops adapter must be read-only and never call ClickUp / Telegram / mutate Supabase",
  },
  {
    file: "templates/runtime/src/agents/fitness-agent-adapter.ts",
    required: ["READ-ONLY", "Apple Health", "Google Drive", "mutate_apple_health"],
    description: "Fitness adapter must be read-only and never call Apple Health / Google Drive",
  },
  {
    file: "templates/runtime/src/read-models/supabase-read-client.ts",
    required: ["NO mutation methods", "insert/update/delete/upsert", "allowlisted", "assertTableAllowed"],
    description: "Supabase read client must expose no mutation methods and only allowlisted tables/RPCs",
  },
  {
    file: "templates/runtime/src/read-models/read-model-registry.ts",
    required: ["read-models.local.json", "DISABLED by default", "resolveAvailability"],
    description: "Read-model registry must read read-models.local.json and be disabled by default",
  },
  {
    file: "templates/runtime/src/read-models/read-model-types.ts",
    required: ["FORBIDDEN_OPERATIONS", "allowedTables", "forbiddenOperations", "supabase_readonly"],
    description: "Read-model types must define forbidden operations, allowed tables, and the read-only mode",
  },
  {
    file: "templates/runtime/read-models.example.json",
    required: ["allowedTables", "forbiddenOperations", "supabase_readonly", "\"enabled\": false"],
    description: "Read-models example must list allowed tables, forbidden operations, and be disabled by default",
  },
  {
    file: "templates/runtime/agent-integrations.example.json",
    required: ["\"type\": \"ops\"", "\"type\": \"fitness\"", "local_files"],
    description: "Agent integrations example must define ops + fitness local-file read models",
  },
  {
    file: "scripts/create-agent-project.ts",
    required: ["agent-integrations.local.json", "read-models.local.json", "llm-reports/", "agent-integration-reports/", "read-model-reports/"],
    description: "Generated .gitignore must ignore local integration configs and report dirs",
  },
  {
    file: "templates/runtime/generated-package.json.template",
    required: ["llm:status", "llm:test", "agents:status", "read-models:status", "llm-gateway.test.js", "supabase-read-client.test.js"],
    description: "Generated package.json must wire Phase 11I scripts and test files",
  },
  // Phase 11J content checks — Cloudflare hosted cockpit + Factory deploy bridge
  {
    file: "templates/runtime/src/runtime/cloudflare-cockpit-worker.ts",
    required: ["handleCockpitRequest", "GET /health", "POST /api/orchestrator/message", "THIN adapter", "read-only"],
    description: "Hosted cockpit Worker must be a thin, read-only adapter exposing the safe routes",
  },
  {
    file: "templates/runtime/src/runtime/cloudflare-security.ts",
    required: ["ACTION_EXECUTION", "MUTATION_ENDPOINTS", "ALLOWED_METHODS", "Cloudflare Access", "default-denied"],
    description: "Hosted cockpit security must disable actions, expose no mutation endpoints, and recommend Cloudflare Access",
  },
  {
    file: "templates/runtime/src/runtime/cloudflare-env.ts",
    required: ["summarizeEnvPresence", "PRESENCE", "NEVER"],
    description: "Hosted cockpit env handling must report presence only and never expose values",
  },
  {
    file: "templates/runtime/src/runtime/cloudflare-deploy-bridge.ts",
    required: ["checkAutoProvisionGate", "blocked_missing_gate", "ALLOW_CLOUDFLARE_COCKPIT_DEPLOY", "CONFIRM_CLOUDFLARE_DEPLOY", "Factory"],
    description: "Deploy bridge must reuse the Factory auto-provision gate and block by default",
  },
  {
    file: "templates/runtime/.dev.vars.example",
    required: ["ALLOW_CLOUDFLARE_COCKPIT_DEPLOY", "CONFIRM_CLOUDFLARE_DEPLOY", "GITIGNORED"],
    description: ".dev.vars.example must carry the cockpit deploy gates and a gitignore note (no secrets)",
  },
  {
    file: "templates/runtime/docs/CLOUDFLARE_HOSTED_COCKPIT.md",
    required: ["read-only", "Cloudflare Access", "Factory", "blocked by default", "Local cockpit remains"],
    description: "Hosted cockpit doc must state read-only, Cloudflare Access, Factory gates, blocked-by-default, local cockpit preserved",
  },
  {
    file: "templates/runtime/docs/CLOUDFLARE_COCKPIT_SECURITY.md",
    required: ["server-side", "No action execution", "No secrets are exposed to frontend", "No mutation"],
    description: "Hosted cockpit security doc must state server-side secrets, no action execution, no frontend secrets",
  },
  {
    file: "templates/runtime/docs/CLOUDFLARE_FACTORY_DEPLOYMENT_BRIDGE.md",
    required: ["gated", "blocked_missing_gate", "Factory", "ALLOW_CLOUDFLARE_COCKPIT_DEPLOY"],
    description: "Deployment bridge doc must document gated deploy via Factory patterns (not a separate path)",
  },
  {
    file: "scripts/create-agent-project.ts",
    required: ["cloudflare-cockpit-reports/", ".wrangler/", ".dev.vars"],
    description: "Generated .gitignore must ignore cloudflare cockpit reports, .wrangler, and .dev.vars",
  },
  {
    file: "templates/runtime/generated-package.json.template",
    required: ["cockpit:cloudflare:check", "cockpit:cloudflare:dry-run", "cockpit:cloudflare:deploy-plan", "cockpit:cloudflare:deploy", "cloudflare-cockpit-worker.test.js"],
    description: "Generated package.json must wire Phase 11J Cloudflare cockpit scripts and test files",
  },
];

const stateMachineFinalStateCheck = "final state proof";

const ignoredDirs = new Set([".git", "node_modules", "dist"]);
const secretPatterns = [
  /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/,
  /sk-[A-Za-z0-9_-]{20,}/,
  /xox[baprs]-[A-Za-z0-9-]{20,}/,
  /gh[pousr]_[A-Za-z0-9_]{20,}/,
  /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/
];

function fail(message: string): never {
  console.error(`FAIL: ${message}`);
  process.exit(1);
}

async function walk(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    if (ignoredDirs.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...await walk(fullPath));
    } else {
      files.push(fullPath);
    }
  }

  return files;
}

async function main() {
  // ─── Skills ──────────────────────────────────────────────────────────────
  for (const skill of requiredSkills) {
    const skillDir = path.join(root, "skills", skill);
    const skillFile = path.join(skillDir, "SKILL.md");
    if (!existsSync(skillDir)) fail(`Missing skill folder: ${skill}`);
    if (!existsSync(skillFile)) fail(`Missing SKILL.md for: ${skill}`);

    const body = await readFile(skillFile, "utf8");
    if (!/^---\n[\s\S]*?\n---/.test(body)) fail(`Missing frontmatter: ${skill}`);
    if (!new RegExp(`name:\\s*${skill}`).test(body)) fail(`Missing name frontmatter: ${skill}`);
    if (!/description:\s*.+/.test(body)) fail(`Missing description frontmatter: ${skill}`);
  }

  // ─── v1 + Phase 1 templates ──────────────────────────────────────────────
  for (const template of requiredTemplates) {
    if (!existsSync(path.join(root, "templates", template))) {
      fail(`Missing Phase 1 template: ${template}`);
    }
  }

  // ─── State machine templates ─────────────────────────────────────────────
  for (const sm of requiredStateMachines) {
    const smPath = path.join(root, "templates", "state-machines", sm);
    if (!existsSync(smPath)) {
      fail(`Missing state-machine template: state-machines/${sm}`);
    }
    const body = await readFile(smPath, "utf8");
    if (!body.toLowerCase().includes(stateMachineFinalStateCheck)) {
      fail(`State-machine template state-machines/${sm} is missing "final_state_proof" section`);
    }
  }

  // Phase 3 runtime scaffold pack
  for (const template of requiredRuntimeTemplates) {
    if (!existsSync(path.join(root, "templates", "runtime", template))) {
      fail(`Missing Phase 3 runtime template: runtime/${template}`);
    }
  }

  // ─── Content checks ───────────────────────────────────────────────────────
  for (const check of requiredContentChecks) {
    const filePath = path.join(root, check.file);
    if (!existsSync(filePath)) {
      fail(`Missing file for content check: ${check.file}`);
    }
    const body = await readFile(filePath, "utf8");
    for (const required of check.required) {
      if (!body.includes(required)) {
        fail(`${check.file} is missing required content: "${required}"\n  ${check.description}`);
      }
    }
  }

  // ─── .gitignore ───────────────────────────────────────────────────────────
  const gitignorePath = path.join(root, ".gitignore");
  if (!existsSync(gitignorePath)) fail("Missing .gitignore");
  const gitignore = await readFile(gitignorePath, "utf8");
  if (!gitignore.split(/\r?\n/).includes(".env.local")) fail(".env.local is not gitignored");

  // ─── Secret scan ─────────────────────────────────────────────────────────
  const files = await walk(root);
  for (const file of files) {
    const info = await stat(file);
    if (info.size > 1024 * 1024) continue;
    const content = await readFile(file, "utf8");
    for (const pattern of secretPatterns) {
      if (pattern.test(content)) {
        fail(`Secret-looking value found in ${path.relative(root, file)}`);
      }
    }
  }

  // ─── Summary ─────────────────────────────────────────────────────────────
  console.log("Factory validation passed.");
  console.log(`Skills: ${requiredSkills.length}`);
  console.log(`Templates: ${requiredTemplates.length} (v1 + Phase 1)`);
  console.log(`State machines: ${requiredStateMachines.length}`);
  console.log(`Runtime templates: ${requiredRuntimeTemplates.length} (Phase 3–11C)`);
  console.log(`Content checks: ${requiredContentChecks.length}`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
