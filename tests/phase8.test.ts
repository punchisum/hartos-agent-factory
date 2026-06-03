/**
 * Phase 8 Tests
 *
 * Validates that generated repos include:
 * - Staging launch orchestration source files
 * - Launch scripts (launch:staging, launch:plan, launch:verify, launch:report)
 * - Launch test files
 * - Launch docs
 * - No real secrets in templates
 * - Phase 1-7E behavior preserved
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

const phase8SrcFiles = [
  "src/launch/types.ts",
  "src/launch/readiness.ts",
  "src/launch/orchestrator.ts",
  "src/launch/staging-launch.ts",
  "src/launch/report.ts",
];

const phase8Scripts = [
  "scripts/launch-staging.ts",
  "scripts/launch-plan.ts",
  "scripts/launch-verify.ts",
  "scripts/launch-report.ts",
];

const phase8Tests = [
  "tests/staging-launch.test.ts",
  "tests/launch-orchestrator.test.ts",
  "tests/launch-report.test.ts",
  "tests/launch-readiness.test.ts",
];

const phase8Docs = [
  "docs/STAGING_LAUNCH.md",
  "docs/LAUNCH_REPORTS.md",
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
  tempDir = await mkdtemp(path.join(tmpdir(), "hartos-phase8-test-"));
  await scaffold(tempDir, ["agent-factory", "verification-loop"], fixtureConfig);
});

after(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

// ─── Phase 8 source files exist ──────────────────────────────────────────────

describe("Phase 8 launch source files generated", () => {
  for (const file of phase8SrcFiles) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

// ─── Phase 8 scripts exist ───────────────────────────────────────────────────

describe("Phase 8 launch scripts generated", () => {
  for (const file of phase8Scripts) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

// ─── Phase 8 tests exist ────────────────────────────────────────────────────

describe("Phase 8 launch test files generated", () => {
  for (const file of phase8Tests) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

// ─── Phase 8 docs exist ─────────────────────────────────────────────────────

describe("Phase 8 launch docs generated", () => {
  for (const file of phase8Docs) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

// ─── Package.json launch scripts ─────────────────────────────────────────────

describe("package.json includes Phase 8 launch scripts", () => {
  test("includes launch:staging", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    const pkg = JSON.parse(content) as { scripts: Record<string, string> };
    assert.ok(pkg.scripts["launch:staging"], "launch:staging must be in package.json");
  });

  test("includes launch:plan", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    const pkg = JSON.parse(content) as { scripts: Record<string, string> };
    assert.ok(pkg.scripts["launch:plan"]);
  });

  test("includes launch:verify", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    const pkg = JSON.parse(content) as { scripts: Record<string, string> };
    assert.ok(pkg.scripts["launch:verify"]);
  });

  test("includes launch:report", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    const pkg = JSON.parse(content) as { scripts: Record<string, string> };
    assert.ok(pkg.scripts["launch:report"]);
  });

  test("test script includes Phase 8 test files", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    assert.ok(content.includes("staging-launch.test.js"));
    assert.ok(content.includes("launch-orchestrator.test.js"));
    assert.ok(content.includes("launch-report.test.js"));
    assert.ok(content.includes("launch-readiness.test.js"));
  });

  test("all Phase 5-7E scripts still present", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    const pkg = JSON.parse(content) as { scripts: Record<string, string> };
    const required = ["provision:plan", "provision:auto", "migrations:plan", "deployment:check", "smoke:local"];
    for (const script of required) {
      assert.ok(pkg.scripts[script], `${script} must still be in package.json`);
    }
  });
});

// ─── Orchestrator content ────────────────────────────────────────────────────

describe("Phase 8 orchestrator content", () => {
  test("orchestrator checks ALLOW_AUTO_PROVISION gate", async () => {
    const content = await readFile(path.join(tempDir, "src/launch/orchestrator.ts"), "utf8");
    assert.ok(content.includes("ALLOW_AUTO_PROVISION"));
  });

  test("orchestrator checks CONFIRM_STAGING_PROVISION gate", async () => {
    const content = await readFile(path.join(tempDir, "src/launch/orchestrator.ts"), "utf8");
    assert.ok(content.includes("CONFIRM_STAGING_PROVISION"));
  });

  test("orchestrator handles manual_required", async () => {
    const content = await readFile(path.join(tempDir, "src/launch/orchestrator.ts"), "utf8");
    assert.ok(content.includes("manual_required"));
  });

  test("orchestrator has provider order", async () => {
    const content = await readFile(path.join(tempDir, "src/launch/orchestrator.ts"), "utf8");
    // Should reference all providers
    for (const provider of ["github", "openai", "supabase", "cloudflare", "telegram", "trigger"]) {
      assert.ok(content.includes(`"${provider}"`), `Orchestrator must reference ${provider}`);
    }
  });

  test("launch:staging script references launch-reports directory", async () => {
    const content = await readFile(path.join(tempDir, "scripts/launch-staging.ts"), "utf8");
    assert.ok(content.includes("launch-reports"));
  });

  test("launch report includes assertNoSecretsInReport", async () => {
    const content = await readFile(path.join(tempDir, "src/launch/report.ts"), "utf8");
    assert.ok(content.includes("assertNoSecretsInReport"));
  });
});

// ─── No secrets in generated Phase 8 files ───────────────────────────────────

describe("No real secrets in generated Phase 8 files", () => {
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

// ─── Phase 7E regression ────────────────────────────────────────────────────

describe("Phase 7 adapters still present (regression)", () => {
  const allPhase7Files = [
    "src/provisioning/adapters/github.ts",
    "src/provisioning/adapters/cloudflare.ts",
    "src/provisioning/adapters/telegram.ts",
    "src/provisioning/adapters/supabase.ts",
    "src/provisioning/adapters/trigger.ts",
  ];

  for (const file of allPhase7Files) {
    test(`still generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must still be generated`);
    });
  }
});
