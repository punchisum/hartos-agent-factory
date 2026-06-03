/**
 * Phase 7E Tests
 *
 * Validates that generated repos include:
 * - Real Trigger adapter with inject-testable TriggerOps factory
 * - trigger-local helper with TriggerOps interface and mock
 * - All three Trigger steps: verify_project, register_task, verify_task
 * - manual_required for real task registration (no CLI automation yet)
 * - Correct gate requirements
 * - No real secrets in templates
 * - Phase 1-7D behavior preserved
 * - This completes the Phase 7 provider adapter series (7A–7E).
 */

import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { scaffold } from "../scripts/create-agent-project.js";
import type { AgentConfig } from "../scripts/generate-agent-yaml.js";

const root = process.cwd();
const fixtureConfig = JSON.parse(
  await readFile(path.join(root, "tests", "fixtures", "agent-config.json"), "utf8")
) as AgentConfig;

const phase7EFiles = [
  "src/provisioning/trigger-local.ts",
  "src/provisioning/adapters/trigger.ts",
  "tests/trigger-adapter.test.ts",
];

const secretPatterns = [
  /sk-[A-Za-z0-9_-]{20,}/,
  /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/,
  /gh[pousr]_[A-Za-z0-9_]{20,}/,
  /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/,
];

async function walk(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...await walk(fullPath));
    else files.push(fullPath);
  }
  return files;
}

let tempDir: string;

before(async () => {
  tempDir = await mkdtemp(path.join(tmpdir(), "hartos-phase7e-test-"));
  await scaffold(tempDir, ["agent-factory", "verification-loop"], fixtureConfig);
});

after(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

// ─── Phase 7E files exist ─────────────────────────────────────────────────────

describe("Phase 7E files generated", () => {
  for (const file of phase7EFiles) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

// ─── Trigger adapter is real ─────────────────────────────────────────────────

describe("Trigger adapter is a real implementation", () => {
  test("trigger.ts exports TriggerAdapter", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/trigger.ts"),
      "utf8"
    );
    assert.ok(content.includes("export class TriggerAdapter"));
  });

  test("trigger.ts implements async apply()", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/trigger.ts"),
      "utf8"
    );
    assert.ok(content.includes("async apply("), "Trigger adapter must have apply()");
  });

  test("trigger.ts plans all three Phase 7E steps", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/trigger.ts"),
      "utf8"
    );
    assert.ok(content.includes("verify_project"), "Must include verify_project step");
    assert.ok(content.includes("register_task"), "Must include register_task step");
    assert.ok(content.includes("verify_task"), "Must include verify_task step");
  });

  test("trigger.ts checks ALLOW_TRIGGER_TASK_REGISTER gate", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/trigger.ts"),
      "utf8"
    );
    assert.ok(content.includes("ALLOW_TRIGGER_TASK_REGISTER"));
  });

  test("trigger.ts checks ALLOW_TRIGGER_DEPLOY gate alternative", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/trigger.ts"),
      "utf8"
    );
    assert.ok(content.includes("ALLOW_TRIGGER_DEPLOY"));
  });

  test("trigger.ts returns manual_required for real task registration", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/trigger.ts"),
      "utf8"
    );
    assert.ok(content.includes("manual_required"), "Must return manual_required for CLI-based registration");
  });

  test("trigger.ts never logs TRIGGER_SECRET_KEY", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/trigger.ts"),
      "utf8"
    );
    assert.ok(!content.includes("console.log(key)"), "Must not log key");
    assert.ok(!content.includes("console.log(context.env"), "Must not log env object");
  });

  test("trigger.ts accepts injectable TriggerOps factory", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/trigger.ts"),
      "utf8"
    );
    assert.ok(content.includes("triggerOpsFactory"), "Must accept injectable factory");
  });

  test("trigger.ts supports TRIGGER_EXPECTED_TASKS env var", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/trigger.ts"),
      "utf8"
    );
    assert.ok(content.includes("TRIGGER_EXPECTED_TASKS"));
  });
});

// ─── trigger-local helper ────────────────────────────────────────────────────

describe("trigger-local helper", () => {
  test("trigger-local.ts exports TriggerOps interface", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/trigger-local.ts"),
      "utf8"
    );
    assert.ok(content.includes("TriggerOps"));
  });

  test("trigger-local.ts exports defaultTriggerOpsFactory", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/trigger-local.ts"),
      "utf8"
    );
    assert.ok(content.includes("defaultTriggerOpsFactory"));
  });

  test("trigger-local.ts exports createMockTriggerOps", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/trigger-local.ts"),
      "utf8"
    );
    assert.ok(content.includes("createMockTriggerOps"));
  });

  test("trigger-local.ts exports parseExpectedTasks", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/trigger-local.ts"),
      "utf8"
    );
    assert.ok(content.includes("parseExpectedTasks"));
  });

  test("trigger-local.ts real registerTasks returns manual_required", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/trigger-local.ts"),
      "utf8"
    );
    assert.ok(content.includes("manual"), "Real registerTasks must indicate manual action");
  });
});

// ─── Env examples include Phase 7E vars ──────────────────────────────────────

describe("env examples include Phase 7E vars", () => {
  test(".env.example includes TRIGGER_PROJECT_ID", async () => {
    const content = await readFile(path.join(tempDir, ".env.example"), "utf8");
    assert.ok(content.includes("TRIGGER_PROJECT_ID="));
  });

  test(".env.example includes TRIGGER_EXPECTED_TASKS", async () => {
    const content = await readFile(path.join(tempDir, ".env.example"), "utf8");
    assert.ok(content.includes("TRIGGER_EXPECTED_TASKS="));
  });

  test(".env.example includes ALLOW_TRIGGER_TASK_REGISTER=false", async () => {
    const content = await readFile(path.join(tempDir, ".env.example"), "utf8");
    assert.ok(content.includes("ALLOW_TRIGGER_TASK_REGISTER=false"));
  });

  test(".env.staging.example includes Phase 7E Trigger vars", async () => {
    const content = await readFile(path.join(tempDir, ".env.staging.example"), "utf8");
    assert.ok(content.includes("TRIGGER_PROJECT_ID="));
    assert.ok(content.includes("TRIGGER_EXPECTED_TASKS="));
  });
});

// ─── Package.json includes 7E test file ──────────────────────────────────────

describe("package.json includes Phase 7E test file", () => {
  test("test script includes trigger-adapter.test.js", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    assert.ok(content.includes("trigger-adapter.test.js"));
  });

  test("provision scripts still present", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    const pkg = JSON.parse(content) as { scripts: Record<string, string> };
    assert.ok(pkg.scripts["provision:plan"]);
    assert.ok(pkg.scripts["provision:auto"]);
    assert.ok(pkg.scripts["provision:verify"]);
  });
});

// ─── No secrets in generated Phase 7E files ──────────────────────────────────

describe("No real secrets in generated Phase 7E files", () => {
  test("generated files contain no secret-looking values", async () => {
    const files = await walk(tempDir);
    const ignorePatterns = [".git", "node_modules", "dist"];
    const textExtensions = [".ts", ".js", ".json", ".md", ".toml", ".example", ".sql", ".yaml"];
    const secretFiles: string[] = [];

    for (const file of files) {
      if (ignorePatterns.some((p) => file.includes(p))) continue;
      if (!textExtensions.some((ext) => file.endsWith(ext))) continue;
      const content = await readFile(file, "utf8");
      for (const pattern of secretPatterns) {
        if (pattern.test(content)) {
          secretFiles.push(path.relative(tempDir, file));
          break;
        }
      }
    }
    assert.deepEqual(secretFiles, [], `Secret-looking values in: ${secretFiles.join(", ")}`);
  });
});

// ─── All Phase 7 adapters present (regression) ───────────────────────────────

describe("All Phase 7A-7E adapters present (full Phase 7 regression)", () => {
  const allPhase7Files = [
    "src/provisioning/git-local.ts",
    "src/provisioning/adapters/github.ts",
    "src/provisioning/adapters/openai.ts",
    "src/provisioning/cloudflare-local.ts",
    "src/provisioning/adapters/cloudflare.ts",
    "src/provisioning/telegram-local.ts",
    "src/provisioning/adapters/telegram.ts",
    "src/provisioning/supabase-local.ts",
    "src/provisioning/adapters/supabase.ts",
    "src/provisioning/trigger-local.ts",
    "src/provisioning/adapters/trigger.ts",
  ];

  for (const file of allPhase7Files) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});
