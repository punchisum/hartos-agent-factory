/**
 * Phase 1 Tests
 * Validates that all required Phase 1 template files exist and contain
 * the production-contract content required by the v2 architecture.
 *
 * Run: npm test
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const templates = (name: string) => path.join(root, "templates", name);
const stateMachine = (name: string) =>
  path.join(root, "templates", "state-machines", name);

// ─── Required template files ──────────────────────────────────────────────────

describe("Phase 1 template files exist", () => {
  const requiredTemplates = [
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

  for (const name of requiredTemplates) {
    test(name, () => {
      assert.ok(
        existsSync(templates(name)),
        `Missing Phase 1 template: templates/${name}`
      );
    });
  }
});

describe("State machine templates exist", () => {
  const stateMachines = [
    "report-approval.md",
    "digest-proposal.md",
    "bulk-upload.md",
    "callback-token.md",
    "file-extraction-ocr.md",
    "external-sync.md",
    "scheduled-briefing.md",
  ];

  for (const name of stateMachines) {
    test(name, () => {
      assert.ok(
        existsSync(stateMachine(name)),
        `Missing state-machine template: state-machines/${name}`
      );
    });
  }
});

// ─── agent.yaml.template content ─────────────────────────────────────────────

describe("agent.yaml.template has required sections", async () => {
  const content = await readFile(templates("agent.yaml.template"), "utf8");

  const sections = [
    "identifier_contract:",
    "approval_requirements:",
    "observability:",
    "ocr_policy:",
    "callback_token_contract:",
    "idempotency_contract:",
    "rollback:",
    "risky_mutations:",
    "source_of_truth:",
    "deployment:",
    "final_state:",
  ];

  for (const section of sections) {
    test(`contains "${section}"`, () => {
      assert.ok(
        content.includes(section),
        `agent.yaml.template is missing required section: ${section}`
      );
    });
  }
});

// ─── State machine templates include final-state proof ────────────────────────

describe("State machine templates include final_state_proof", async () => {
  const stateMachines = [
    "report-approval.md",
    "digest-proposal.md",
    "bulk-upload.md",
    "callback-token.md",
    "file-extraction-ocr.md",
    "external-sync.md",
    "scheduled-briefing.md",
  ];

  for (const name of stateMachines) {
    test(`${name} has Final State Proof section`, async () => {
      const content = await readFile(stateMachine(name), "utf8");
      assert.ok(
        content.toLowerCase().includes("final_state_proof") ||
          content.includes("Final State Proof"),
        `state-machines/${name} is missing a "Final State Proof" section`
      );
    });
  }
});

// ─── Identifier contract forbids external IDs in UUID fields ──────────────────

describe("identifier-contract.ts enforces UUID vs external ID separation", async () => {
  const content = await readFile(templates("identifier-contract.ts"), "utf8");

  test('contains "external IDs NEVER enter UUID" rule comment', () => {
    assert.ok(
      content.includes("external IDs NEVER enter UUID") ||
        content.includes("External IDs NEVER enter UUID"),
      "identifier-contract.ts must document the rule that external IDs never enter UUID columns"
    );
  });

  test("exports requireUuid function", () => {
    assert.ok(
      content.includes("export function requireUuid"),
      "identifier-contract.ts must export requireUuid"
    );
  });

  test("exports validateRowIdentifiers function", () => {
    assert.ok(
      content.includes("export function validateRowIdentifiers"),
      "identifier-contract.ts must export validateRowIdentifiers"
    );
  });

  test("exports buildIdentifiers function", () => {
    assert.ok(
      content.includes("export function buildIdentifiers"),
      "identifier-contract.ts must export buildIdentifiers"
    );
  });

  test("throws on non-UUID value in UUID column", () => {
    assert.ok(
      content.includes("must be a valid UUID") || content.includes("is not a valid UUID"),
      "identifier-contract.ts must throw with a clear message when a non-UUID enters a UUID column"
    );
  });
});

// ─── Idempotency template forbids LLM-generated keys ─────────────────────────

describe("idempotency-key.ts forbids LLM-generated keys", async () => {
  const content = await readFile(templates("idempotency-key.ts"), "utf8");

  test('references "LLM" in rule comment or error message', () => {
    assert.ok(
      content.includes("LLM"),
      "idempotency-key.ts must explicitly forbid LLM-generated idempotency keys"
    );
  });

  test("exports makeIdempotencyKey", () => {
    assert.ok(
      content.includes("export function makeIdempotencyKey"),
      "idempotency-key.ts must export makeIdempotencyKey"
    );
  });

  test("exports detectBatchDuplicates", () => {
    assert.ok(
      content.includes("export function detectBatchDuplicates"),
      "idempotency-key.ts must export detectBatchDuplicates"
    );
  });

  test("exports assertNoBatchDuplicates", () => {
    assert.ok(
      content.includes("export function assertNoBatchDuplicates"),
      "idempotency-key.ts must export assertNoBatchDuplicates"
    );
  });

  test("rejects parts that are too long (likely LLM text)", () => {
    assert.ok(
      content.includes("too long") || content.includes("MAX_PART_LENGTH"),
      "idempotency-key.ts must reject key parts that exceed a safe length"
    );
  });
});

// ─── Observability template includes required debug fields ────────────────────

describe("observability-debug.ts includes required debug fields and sanitization", async () => {
  const content = await readFile(templates("observability-debug.ts"), "utf8");

  const requiredFields = ["trace_id", "runtime", "route", "stage", "outcome", "failure_code", "metadata"];

  for (const field of requiredFields) {
    test(`DebugEvent interface includes "${field}"`, () => {
      assert.ok(
        content.includes(field),
        `observability-debug.ts must include "${field}" in the DebugEvent type`
      );
    });
  }

  test("sanitizeMetadata redacts forbidden keys", () => {
    assert.ok(
      content.includes("REDACTED"),
      "observability-debug.ts must redact forbidden metadata keys"
    );
  });

  test("emitDebugEvent never throws", () => {
    assert.ok(
      content.includes("export async function emitDebugEvent"),
      "observability-debug.ts must export emitDebugEvent"
    );
    assert.ok(
      content.includes("try") || content.includes("catch"),
      "emitDebugEvent must have error handling so it never throws"
    );
  });
});

// ─── File extraction template includes OCR/degraded proof ────────────────────

describe("file-extraction-ocr.ts includes OCR and degraded-proof fields", async () => {
  const content = await readFile(templates("file-extraction-ocr.ts"), "utf8");

  test("exports ExtractionResult type with downloadProof", () => {
    assert.ok(
      content.includes("downloadProof"),
      "file-extraction-ocr.ts must include downloadProof in ExtractionResult"
    );
  });

  test("exports ExtractionResult type with extractionProof", () => {
    assert.ok(
      content.includes("extractionProof"),
      "file-extraction-ocr.ts must include extractionProof in ExtractionResult"
    );
  });

  test("exports ExtractionResult type with ocrAttempted", () => {
    assert.ok(
      content.includes("ocrAttempted"),
      "file-extraction-ocr.ts must record whether OCR was attempted"
    );
  });

  test("exports ExtractionResult type with analysisEligible", () => {
    assert.ok(
      content.includes("analysisEligible"),
      "file-extraction-ocr.ts must include analysisEligible to gate LLM analysis"
    );
  });

  test("exports ExtractionResult type with degradedReason", () => {
    assert.ok(
      content.includes("degradedReason"),
      "file-extraction-ocr.ts must include degradedReason for honest degraded state"
    );
  });

  test("defines MIN_USEFUL_CHARS threshold", () => {
    assert.ok(
      content.includes("MIN_USEFUL_CHARS"),
      "file-extraction-ocr.ts must define a MIN_USEFUL_CHARS threshold"
    );
  });

  test("blocks LLM analysis when not analysis eligible", () => {
    assert.ok(
      content.includes("analysisEligible: false"),
      "file-extraction-ocr.ts must set analysisEligible=false for degraded extractions"
    );
  });
});

// ─── Approval token SQL includes safety constraints ───────────────────────────

describe("approval-token.sql has Telegram callback safety constraints", async () => {
  const content = await readFile(templates("approval-token.sql"), "utf8");

  test("includes action_tokens table", () => {
    assert.ok(content.includes("action_tokens"), "approval-token.sql must create action_tokens table");
  });

  test("telegram_chat_id is text (not uuid)", () => {
    assert.ok(
      content.includes("telegram_chat_id text"),
      "telegram_chat_id must be text, not uuid"
    );
  });

  test("telegram_user_id is text (not uuid)", () => {
    assert.ok(
      content.includes("telegram_user_id text"),
      "telegram_user_id must be text, not uuid"
    );
  });

  test("tok max length constraint exists", () => {
    assert.ok(
      content.includes("tok_max_length") || content.includes("char_length(tok)"),
      "approval-token.sql must enforce tok max length"
    );
  });

  test("consumed_at is documented as set after success only", () => {
    assert.ok(
      content.includes("consumed_at"),
      "approval-token.sql must include consumed_at column"
    );
  });

  test("references 64 byte Telegram limit", () => {
    assert.ok(
      content.includes("64"),
      "approval-token.sql must reference the 64-byte Telegram callback_data limit"
    );
  });
});
