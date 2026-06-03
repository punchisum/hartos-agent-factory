/**
 * Phase 9 Tests
 *
 * Validates that generated repos include:
 * - Production promotion source files
 * - Production launch scripts (promote:production, production:check, etc.)
 * - Release comparison, observability check, rollback execution
 * - CI/CD workflow template (.github/workflows/staging-checks.yml.example)
 * - No real secrets in templates
 * - Phase 1-8 behavior preserved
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

const phase9SrcFiles = [
  "src/launch/production-launch.ts",
  "src/launch/promotion.ts",
  "src/launch/production-readiness.ts",
  "src/launch/release-compare.ts",
  "src/launch/observability-check.ts",
  "src/launch/rollback-execution.ts",
];

const phase9Scripts = [
  "scripts/promote-production.ts",
  "scripts/launch-production.ts",
  "scripts/production-check.ts",
  "scripts/production-smoke.ts",
  "scripts/release-compare.ts",
  "scripts/observability-check.ts",
];

const phase9Tests = [
  "tests/production-promotion.test.ts",
  "tests/production-readiness.test.ts",
  "tests/production-launch.test.ts",
  "tests/release-compare.test.ts",
  "tests/observability-check.test.ts",
  "tests/rollback-execution.test.ts",
];

const phase9Docs = [
  "docs/PRODUCTION_RELEASE_CONTROL.md",
  "docs/PRODUCTION_PROMOTION.md",
  "docs/OBSERVABILITY_CHECKS.md",
  "docs/RELEASE_COMPARISON.md",
  "docs/PHASE9_INDUSTRIAL_FACTORY.md",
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
  tempDir = await mkdtemp(path.join(tmpdir(), "hartos-phase9-test-"));
  await scaffold(tempDir, ["agent-factory", "verification-loop"], fixtureConfig);
});

after(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

describe("Phase 9 source files generated", () => {
  for (const file of phase9SrcFiles) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

describe("Phase 9 scripts generated", () => {
  for (const file of phase9Scripts) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

describe("Phase 9 tests generated", () => {
  for (const file of phase9Tests) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

describe("Phase 9 docs generated", () => {
  for (const file of phase9Docs) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

describe("CI workflow template generated", () => {
  test("generates .github/workflows/staging-checks.yml.example", () => {
    assert.ok(
      existsSync(path.join(tempDir, ".github", "workflows", "staging-checks.yml.example")),
      "CI workflow template must be generated"
    );
  });

  test("CI template runs safe checks only", async () => {
    const content = await readFile(
      path.join(tempDir, ".github", "workflows", "staging-checks.yml.example"),
      "utf8"
    );
    assert.ok(content.includes("npm run typecheck"));
    assert.ok(content.includes("npm test"));
    assert.ok(content.includes("npm run launch:plan"));
    // Must not include real deployment in default CI
    assert.ok(
      !content.includes("promote:production"),
      "CI template must not run production promotion by default"
    );
  });

  test("CI template contains no real secrets", async () => {
    const content = await readFile(
      path.join(tempDir, ".github", "workflows", "staging-checks.yml.example"),
      "utf8"
    );
    for (const pattern of secretPatterns) {
      assert.ok(!pattern.test(content), "CI template must not contain secret-like values");
    }
  });
});

describe("package.json includes Phase 9 scripts", () => {
  const phase9ScriptNames = [
    "promote:production",
    "launch:production",
    "production:check",
    "production:smoke",
    "release:compare",
    "observability:check",
  ];

  test("all Phase 9 scripts present in package.json", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    const pkg = JSON.parse(content) as { scripts: Record<string, string> };
    for (const script of phase9ScriptNames) {
      assert.ok(pkg.scripts[script], `package.json must include "${script}" script`);
    }
  });

  test("test script includes Phase 9 test files", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    assert.ok(content.includes("production-promotion.test.js"));
    assert.ok(content.includes("observability-check.test.js"));
    assert.ok(content.includes("release-compare.test.js"));
  });

  test("Phase 8 scripts still present", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    const pkg = JSON.parse(content) as { scripts: Record<string, string> };
    const phase8Scripts = ["launch:staging", "launch:plan", "launch:verify", "launch:report"];
    for (const script of phase8Scripts) {
      assert.ok(pkg.scripts[script], `Phase 8 script "${script}" must still exist`);
    }
  });
});

describe("promote:production blocks without gates and staging proof", () => {
  test("promotion script references ALLOW_PRODUCTION_PROMOTION gate", async () => {
    const content = await readFile(path.join(tempDir, "scripts/promote-production.ts"), "utf8");
    assert.ok(content.includes("ALLOW_PRODUCTION_PROMOTION") || content.includes("runProductionLaunch"));
  });

  test("promotion gate checks are in promotion.ts", async () => {
    const content = await readFile(path.join(tempDir, "src/launch/promotion.ts"), "utf8");
    assert.ok(content.includes("ALLOW_PRODUCTION_PROMOTION"));
    assert.ok(content.includes("CONFIRM_PRODUCTION_DEPLOY"));
    assert.ok(content.includes("readLatestStagingProof"));
    assert.ok(content.includes("blocked_staging_not_green") || content.includes("staging"));
  });
});

describe("observability check is safe", () => {
  test("observability check references debug_events", async () => {
    const content = await readFile(path.join(tempDir, "src/launch/observability-check.ts"), "utf8");
    assert.ok(content.includes("debug_events"));
  });

  test("observability check never logs service role key", async () => {
    const content = await readFile(path.join(tempDir, "src/launch/observability-check.ts"), "utf8");
    assert.ok(!content.includes("console.log(serviceKey)"), "Must not log service role key");
  });
});

describe("No secrets in generated Phase 9 files", () => {
  test("generated files contain no secret-looking values", async () => {
    const files = await walk(tempDir);
    const ignorePatterns = [".git", "node_modules", "dist"];
    const textExtensions = [".ts", ".js", ".json", ".md", ".toml", ".example", ".sql", ".yaml", ".yml"];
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

describe("Phase 8 files still present (regression)", () => {
  const phase8Files = [
    "src/launch/types.ts",
    "src/launch/orchestrator.ts",
    "src/launch/staging-launch.ts",
    "src/launch/report.ts",
    "scripts/launch-staging.ts",
    "tests/staging-launch.test.ts",
  ];

  for (const file of phase8Files) {
    test(`still generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must still be generated`);
    });
  }
});
