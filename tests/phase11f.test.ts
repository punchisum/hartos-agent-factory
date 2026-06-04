/**
 * Phase 11F Tests — HartOS Orchestrator + CTO MVP
 *
 * Validates that generated repos include:
 * - Orchestrator/CTO/strategy/gap/build-plan/handover source files
 * - hartos:* scripts
 * - hartos tests + docs
 * - hartos:* scripts in package.json + test files in test command
 * - No real secrets
 * - Phase 1–11E behavior preserved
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

const phase11FSrcFiles = [
  "src/hartos/orchestrator-types.ts",
  "src/hartos/request-classifier.ts",
  "src/hartos/strategy-review.ts",
  "src/hartos/cto-review.ts",
  "src/hartos/capability-gap.ts",
  "src/hartos/build-plan.ts",
  "src/hartos/handover.ts",
  "src/hartos/orchestrator-report.ts",
  "src/hartos/orchestrator.ts",
];

const phase11FScripts = [
  "scripts/hartos-orchestrate.ts",
  "scripts/hartos-strategy-review.ts",
  "scripts/hartos-cto-review.ts",
  "scripts/hartos-build-plan.ts",
  "scripts/hartos-handover.ts",
];

const phase11FTests = [
  "tests/hartos-request-classifier.test.ts",
  "tests/hartos-strategy-review.test.ts",
  "tests/hartos-cto-review.test.ts",
  "tests/hartos-capability-gap.test.ts",
  "tests/hartos-build-plan.test.ts",
  "tests/hartos-orchestrator.test.ts",
  "tests/hartos-handover.test.ts",
];

const phase11FDocs = [
  "docs/HARTOS_ORCHESTRATOR.md",
  "docs/HARTOS_CTO_MVP.md",
  "docs/HARTOS_STRATEGY_REVIEW.md",
  "docs/HARTOS_BUILD_PLAN_CONTRACT.md",
  "docs/HARTOS_PHASE_11F_HANDOVER.md",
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
  tempDir = await mkdtemp(path.join(tmpdir(), "hartos-phase11f-test-"));
  await scaffold(tempDir, ["agent-factory", "verification-loop"], fixtureConfig);
});

after(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

// ─── Source files ─────────────────────────────────────────────────────────────

describe("Phase 11F source files generated", () => {
  for (const file of phase11FSrcFiles) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

describe("Phase 11F scripts generated", () => {
  for (const file of phase11FScripts) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

describe("Phase 11F test files generated", () => {
  for (const file of phase11FTests) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

describe("Phase 11F docs generated", () => {
  for (const file of phase11FDocs) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

// ─── Package.json ─────────────────────────────────────────────────────────────

describe("package.json includes Phase 11F hartos scripts", () => {
  test("all hartos scripts present", async () => {
    const pkg = JSON.parse(await readFile(path.join(tempDir, "package.json"), "utf8")) as { scripts: Record<string, string> };
    for (const script of ["hartos:orchestrate", "hartos:strategy-review", "hartos:cto-review", "hartos:build-plan", "hartos:handover"]) {
      assert.ok(pkg.scripts[script], `"${script}" must be in package.json`);
    }
  });

  test("test command includes hartos test files", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    assert.ok(content.includes("hartos-request-classifier.test.js"));
    assert.ok(content.includes("hartos-orchestrator.test.js"));
    assert.ok(content.includes("hartos-handover.test.js"));
  });
});

// ─── Content checks ───────────────────────────────────────────────────────────

describe("Phase 11F content checks", () => {
  test("classifier defines all classifications", async () => {
    const content = await readFile(path.join(tempDir, "src/hartos/request-classifier.ts"), "utf8");
    assert.ok(content.includes("new_agent_build"));
    assert.ok(content.includes("strategy_review"));
    assert.ok(content.includes("debug_request"));
  });

  test("strategy review defines verdicts and protects against cosplay", async () => {
    const content = await readFile(path.join(tempDir, "src/hartos/strategy-review.ts"), "utf8");
    assert.ok(content.includes("BUILD_NOW"));
    assert.ok(content.includes("DO_NOT_BUILD"));
    assert.ok(content.includes("cosplay"));
  });

  test("CTO review reads registry/provenance and respects pack lifecycle", async () => {
    const content = await readFile(path.join(tempDir, "src/hartos/cto-review.ts"), "utf8");
    assert.ok(content.includes("loadRegistry") || content.includes("detectCapabilityGaps"));
    assert.ok(content.includes("provenance") || content.includes("Provenance"));
    assert.ok(content.includes("skeleton") || content.includes("implementation_draft"));
  });

  test("capability gap maps lifecycle statuses to usability", async () => {
    const content = await readFile(path.join(tempDir, "src/hartos/capability-gap.ts"), "utf8");
    assert.ok(content.includes("implementation_draft"));
    assert.ok(content.includes("pack_skeleton_created"));
    assert.ok(content.includes("planning_only"));
  });

  test("orchestrator does not mutate (recommends only)", async () => {
    const content = await readFile(path.join(tempDir, "src/hartos/orchestrator.ts"), "utf8");
    assert.ok(content.includes("NEVER execute") || content.includes("never execute") || content.includes("does NOT mutate") || content.includes("No mutation"));
  });

  test("build plan includes do-not-build and next prompt skeleton", async () => {
    const content = await readFile(path.join(tempDir, "src/hartos/build-plan.ts"), "utf8");
    assert.ok(content.includes("doNotBuild"));
    assert.ok(content.includes("nextPromptSkeleton"));
  });

  test("report module asserts no secrets", async () => {
    const content = await readFile(path.join(tempDir, "src/hartos/orchestrator-report.ts"), "utf8");
    assert.ok(content.includes("assertNoSecretsInReport"));
  });
});

// ─── No secrets ───────────────────────────────────────────────────────────────

describe("No real secrets in Phase 11F files", () => {
  test("generated hartos files contain no secret-looking values", async () => {
    const hartosDir = path.join(tempDir, "src", "hartos");
    const files = await walk(hartosDir);
    const secretFiles: string[] = [];
    for (const file of files) {
      const content = await readFile(file, "utf8");
      for (const pattern of secretPatterns) {
        if (pattern.test(content)) { secretFiles.push(path.relative(tempDir, file)); break; }
      }
    }
    assert.deepEqual(secretFiles, [], `Secret-looking values in: ${secretFiles.join(", ")}`);
  });
});

// ─── Phase 11E regression ─────────────────────────────────────────────────────

describe("Phase 11D/11E files still present (regression)", () => {
  const priorFiles = [
    "src/beezulbub/capability-registry.ts",
    "src/beezulbub/provenance-ledger.ts",
    "src/beezulbub/pack-verifier.ts",
    "src/beezulbub/pack-implementation-engine.ts",
    "scripts/beezulbub-pack-implement.ts",
  ];
  for (const file of priorFiles) {
    test(`still generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must still be generated`);
    });
  }
});
