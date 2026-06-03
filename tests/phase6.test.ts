/**
 * Phase 6 Tests
 *
 * Validates that generated repos include the Phase 6 provisioning engine:
 * all engine files, adapters, scripts, tests, docs, and gate safety.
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

const phase6EngineFiles = [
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
];

const phase6Scripts = [
  "scripts/provision-plan.ts",
  "scripts/provision-auto.ts",
  "scripts/provision-verify.ts",
  "scripts/provision-rollback-plan.ts",
];

const phase6Tests = [
  "tests/provisioning-plan.test.ts",
  "tests/provisioning-gates.test.ts",
  "tests/provisioning-engine.test.ts",
  "tests/provisioning-ledger.test.ts",
  "tests/provisioning-report.test.ts",
  "tests/provider-adapters.test.ts",
];

const phase6Docs = [
  "docs/PROVISIONING.md",
  "docs/FULL_AUTO_MODE.md",
  "docs/PROVIDER_ADAPTERS.md",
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
  tempDir = await mkdtemp(path.join(tmpdir(), "hartos-phase6-test-"));
  await scaffold(tempDir, ["agent-factory", "verification-loop"], fixtureConfig);
});

after(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

// ─── Engine files ─────────────────────────────────────────────────────────────

describe("Phase 6 provisioning engine files generated", () => {
  for (const file of phase6EngineFiles) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

// ─── Scripts ─────────────────────────────────────────────────────────────────

describe("Phase 6 provisioning scripts generated", () => {
  for (const file of phase6Scripts) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

// ─── Tests ───────────────────────────────────────────────────────────────────

describe("Phase 6 provisioning test files generated", () => {
  for (const file of phase6Tests) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

// ─── Docs ────────────────────────────────────────────────────────────────────

describe("Phase 6 provisioning docs generated", () => {
  for (const file of phase6Docs) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

// ─── Package.json Phase 6 scripts ─────────────────────────────────────────────

describe("package.json includes Phase 6 provision scripts", () => {
  const provisionScripts = [
    "provision:plan",
    "provision:auto",
    "provision:verify",
    "provision:rollback-plan",
  ];

  test("package.json contains all Phase 6 provision scripts", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    const pkg = JSON.parse(content) as { scripts: Record<string, string> };
    for (const script of provisionScripts) {
      assert.ok(pkg.scripts[script], `package.json must include "${script}" script`);
    }
  });

  test("existing Phase 5 scripts are preserved", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    const pkg = JSON.parse(content) as { scripts: Record<string, string> };
    const preserved = ["migrations:plan", "migrations:apply", "deploy:staging", "rollback:plan", "deployment:check"];
    for (const script of preserved) {
      assert.ok(pkg.scripts[script], `Phase 5 script "${script}" must still exist`);
    }
  });
});

// ─── provision:plan is never mutating ────────────────────────────────────────

describe("provision:plan script is non-mutating", () => {
  test("provision-plan.ts does not call apply()", async () => {
    const content = await readFile(path.join(tempDir, "scripts/provision-plan.ts"), "utf8");
    assert.ok(!content.includes(".apply("), "provision-plan must never call apply()");
  });

  test("provision-plan.ts imports only plan/report modules", async () => {
    const content = await readFile(path.join(tempDir, "scripts/provision-plan.ts"), "utf8");
    assert.ok(content.includes("buildProvisionPlan"), "must import buildProvisionPlan");
    assert.ok(content.includes("formatProvisionPlan"), "must import formatProvisionPlan");
  });
});

// ─── provision:auto requires global gates ────────────────────────────────────

describe("provision:auto requires all required gates", () => {
  test("provision-auto.ts checks ALLOW_AUTO_PROVISION", async () => {
    const content = await readFile(path.join(tempDir, "scripts/provision-auto.ts"), "utf8");
    assert.ok(content.includes("ALLOW_AUTO_PROVISION"), "must check ALLOW_AUTO_PROVISION");
  });

  test("provision-auto.ts checks CONFIRM_STAGING_PROVISION", async () => {
    const content = await readFile(path.join(tempDir, "scripts/provision-auto.ts"), "utf8");
    assert.ok(content.includes("CONFIRM_STAGING_PROVISION"), "must check CONFIRM_STAGING_PROVISION");
  });

  test("provision-auto.ts checks CONFIRM_PRODUCTION_DEPLOY for production", async () => {
    const content = await readFile(path.join(tempDir, "scripts/provision-auto.ts"), "utf8");
    assert.ok(content.includes("CONFIRM_PRODUCTION_DEPLOY"), "must check CONFIRM_PRODUCTION_DEPLOY");
  });

  test("provision-auto.ts notes Phase 7 scope for not_implemented", async () => {
    const content = await readFile(path.join(tempDir, "scripts/provision-auto.ts"), "utf8");
    assert.ok(content.includes("Phase 7") || content.includes("not_implemented"), "must explain Phase 7 scope");
  });
});

// ─── Phase 6 stub adapters have no apply() ───────────────────────────────────
// All six real provider adapters now have apply() — Phases 7A through 7E.
// GitHub (7A), OpenAI (7A), Cloudflare (7B), Telegram (7C), Supabase (7D), Trigger (7E).
// There are no remaining Phase 6 stubs.

describe("All Phase 6 stubs now have apply() (Phases 7A-7E complete)", () => {
  const phase6StubAdapters: string[] = []; // Empty — all adapters implemented

  for (const adapter of phase6StubAdapters) {
    test(`${path.basename(adapter)} has no apply() method`, async () => {
      const content = await readFile(path.join(tempDir, adapter), "utf8");
      assert.ok(
        !content.includes("async apply("),
        `${adapter} must NOT implement apply()`
      );
    });

    test(`${path.basename(adapter)} references Phase 7 for apply()`, async () => {
      const content = await readFile(path.join(tempDir, adapter), "utf8");
      assert.ok(
        content.includes("Phase 7"),
        `${adapter} must reference Phase 7 for real apply() implementation`
      );
    });
  }
});

// ─── Mock adapter has apply() ─────────────────────────────────────────────────

describe("mock adapter has safe apply()", () => {
  test("mock.ts implements apply()", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/mock.ts"),
      "utf8"
    );
    assert.ok(content.includes("async apply("), "MockAdapter must implement apply()");
  });

  test("mock.ts states it does not call real providers", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/mock.ts"),
      "utf8"
    );
    assert.ok(
      content.includes("no real") || content.includes("Never calls"),
      "MockAdapter must explicitly state it does not call real providers"
    );
  });
});

// ─── Engine gate behavior ─────────────────────────────────────────────────────

describe("engine.ts handles gates correctly", () => {
  test("engine.ts checks step gate before apply", async () => {
    const content = await readFile(path.join(tempDir, "src/provisioning/engine.ts"), "utf8");
    assert.ok(content.includes("checkStepGate"), "engine must check step gate");
    assert.ok(content.includes("gate_missing"), "engine must handle gate_missing");
  });

  test("engine.ts handles not_implemented gracefully", async () => {
    const content = await readFile(path.join(tempDir, "src/provisioning/engine.ts"), "utf8");
    assert.ok(content.includes("not_implemented"), "engine must handle not_implemented");
  });
});

// ─── Report has assertNoSecrets ───────────────────────────────────────────────

describe("report.ts has secret safety check", () => {
  test("report.ts exports assertNoSecrets", async () => {
    const content = await readFile(path.join(tempDir, "src/provisioning/report.ts"), "utf8");
    assert.ok(content.includes("export function assertNoSecrets"), "must export assertNoSecrets");
  });
});

// ─── No secrets in generated Phase 6 files ───────────────────────────────────

describe("No real secrets in generated Phase 6 files", () => {
  test("generated Phase 6 files contain no secret-looking values", async () => {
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
    assert.deepEqual(secretFiles, [], `Secret-looking values found in: ${secretFiles.join(", ")}`);
  });
});
