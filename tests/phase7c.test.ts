/**
 * Phase 7C Tests
 *
 * Validates that generated repos include:
 * - Real Telegram adapter with inject-testable TelegramOps factory
 * - telegram-local helper with TelegramOps interface and mock
 * - All four Telegram steps (verify_bot, register_webhook, verify_webhook, test_send)
 * - Correct gate requirements per step
 * - No real secrets in templates
 * - Phase 1-7B behavior preserved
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

const phase7CFiles = [
  "src/provisioning/telegram-local.ts",
  "src/provisioning/adapters/telegram.ts",
  "tests/telegram-adapter.test.ts",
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
  tempDir = await mkdtemp(path.join(tmpdir(), "hartos-phase7c-test-"));
  await scaffold(tempDir, ["agent-factory", "verification-loop"], fixtureConfig);
});

after(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

// ─── Phase 7C files exist ─────────────────────────────────────────────────────

describe("Phase 7C files generated", () => {
  for (const file of phase7CFiles) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

// ─── Telegram adapter is real ─────────────────────────────────────────────────

describe("Telegram adapter is a real implementation", () => {
  test("telegram.ts exports TelegramAdapter", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/telegram.ts"),
      "utf8"
    );
    assert.ok(content.includes("export class TelegramAdapter"));
  });

  test("telegram.ts implements async apply()", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/telegram.ts"),
      "utf8"
    );
    assert.ok(content.includes("async apply("), "Telegram adapter must have apply()");
  });

  test("telegram.ts plans all four Phase 7C steps", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/telegram.ts"),
      "utf8"
    );
    assert.ok(content.includes("verify_bot"), "Must include verify_bot step");
    assert.ok(content.includes("register_webhook"), "Must include register_webhook step");
    assert.ok(content.includes("verify_webhook"), "Must include verify_webhook step");
    assert.ok(content.includes("test_send"), "Must include test_send step");
  });

  test("telegram.ts checks ALLOW_TELEGRAM_WEBHOOK_REGISTER gate", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/telegram.ts"),
      "utf8"
    );
    assert.ok(content.includes("ALLOW_TELEGRAM_WEBHOOK_REGISTER"));
  });

  test("telegram.ts checks ALLOW_TELEGRAM_TEST_SEND gate", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/telegram.ts"),
      "utf8"
    );
    assert.ok(content.includes("ALLOW_TELEGRAM_TEST_SEND"));
  });

  test("telegram.ts never logs TELEGRAM_BOT_TOKEN value", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/telegram.ts"),
      "utf8"
    );
    assert.ok(!content.includes("console.log(token)"), "Must not log token directly");
    assert.ok(!content.includes("console.log(context.env"), "Must not log env object");
  });

  test("telegram.ts accepts injectable TelegramOps factory for testing", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/telegram.ts"),
      "utf8"
    );
    assert.ok(
      content.includes("telegramOpsFactory"),
      "Telegram adapter must accept injectable ops factory"
    );
  });

  test("telegram.ts degraded status for missing webhook secret", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/telegram.ts"),
      "utf8"
    );
    assert.ok(content.includes("degraded"), "Must handle degraded status for security issues");
  });

  test("telegram.ts production steps require productionGateRequired=true", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/telegram.ts"),
      "utf8"
    );
    assert.ok(content.includes("productionGateRequired"));
  });
});

// ─── telegram-local helper ───────────────────────────────────────────────────

describe("telegram-local helper", () => {
  test("telegram-local.ts exports TelegramOps interface", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/telegram-local.ts"),
      "utf8"
    );
    assert.ok(content.includes("TelegramOps"));
  });

  test("telegram-local.ts exports defaultTelegramOpsFactory", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/telegram-local.ts"),
      "utf8"
    );
    assert.ok(content.includes("defaultTelegramOpsFactory"));
  });

  test("telegram-local.ts exports createMockTelegramOps for testing", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/telegram-local.ts"),
      "utf8"
    );
    assert.ok(content.includes("createMockTelegramOps"));
  });

  test("telegram-local.ts includes getMe, setWebhook, getWebhookInfo, sendMessage", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/telegram-local.ts"),
      "utf8"
    );
    assert.ok(content.includes("getMe"));
    assert.ok(content.includes("setWebhook"));
    assert.ok(content.includes("getWebhookInfo"));
    assert.ok(content.includes("sendMessage"));
  });

  test("telegram-local.ts explicitly states token URL must not be logged", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/telegram-local.ts"),
      "utf8"
    );
    assert.ok(
      content.includes("NEVER") || content.includes("never"),
      "Must document that the API URL (containing token) must never be logged"
    );
  });

  test("telegram-local.ts sanitizes output", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/telegram-local.ts"),
      "utf8"
    );
    assert.ok(content.includes("sanitize"), "Must sanitize output to remove potential secrets");
  });
});

// ─── Package.json includes 7C test file ──────────────────────────────────────

describe("package.json includes Phase 7C test file", () => {
  test("test script includes telegram-adapter.test.js", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    assert.ok(content.includes("telegram-adapter.test.js"));
  });

  test("provision scripts still present", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    const pkg = JSON.parse(content) as { scripts: Record<string, string> };
    assert.ok(pkg.scripts["provision:plan"]);
    assert.ok(pkg.scripts["provision:auto"]);
    assert.ok(pkg.scripts["provision:verify"]);
  });
});

// ─── No secrets in generated Phase 7C files ──────────────────────────────────

describe("No real secrets in generated Phase 7C files", () => {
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

// ─── Phase 7A-7B files still present (regression) ────────────────────────────

describe("Phase 7A-7B files still present (regression)", () => {
  const phase7ABFiles = [
    "src/provisioning/git-local.ts",
    "src/provisioning/adapters/github.ts",
    "src/provisioning/cloudflare-local.ts",
    "src/provisioning/adapters/cloudflare.ts",
    "tests/github-adapter.test.ts",
    "tests/cloudflare-adapter.test.ts",
  ];

  for (const file of phase7ABFiles) {
    test(`still generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must still be generated`);
    });
  }
});
