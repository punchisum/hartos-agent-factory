/**
 * Phase 13 + 14A Tests — live read-only data foundation + safe action proposals.
 *
 * Validates that generated repos include:
 * - the read-only source layer + freshness model + secret guard
 * - the action proposal layer (proposal/gates/simulator/generator)
 * - Phase 13/14A test files + docs
 * - package.json wires the new tests
 * - safety invariants are present (no execution; service-role rejected)
 * - Phase 12 behavior preserved (regression)
 */

import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { scaffold } from "../scripts/create-agent-project.js";
import type { AgentConfig } from "../scripts/generate-agent-yaml.js";

const root = process.cwd();
const fixtureConfig = JSON.parse(
  await readFile(path.join(root, "tests", "fixtures", "agent-config.json"), "utf8")
) as AgentConfig;

const srcFiles = [
  "src/cockpit/sources/source-types.ts",
  "src/cockpit/sources/freshness.ts",
  "src/cockpit/sources/secret-guard.ts",
  "src/cockpit/sources/local-report-source.ts",
  "src/cockpit/sources/handover-source.ts",
  "src/cockpit/sources/supabase-source.ts",
  "src/cockpit/sources/layered.ts",
  "src/cockpit/sources/fitness-source.ts",
  "src/cockpit/sources/ops-source.ts",
  "src/cockpit/sources/factory-source.ts",
  "src/cockpit/sources/index.ts",
  "src/cockpit/proposals/proposal-types.ts",
  "src/cockpit/proposals/gates.ts",
  "src/cockpit/proposals/proposal-simulator.ts",
  "src/cockpit/proposals/proposal-generator.ts",
  "src/cockpit/proposals/index.ts",
];

const testFiles = ["tests/cockpit-sources.test.ts", "tests/cockpit-proposals.test.ts"];
const docs = ["docs/COCKPIT_LIVE_DATA_PHASE13.md", "docs/COCKPIT_ACTION_PROPOSALS_PHASE14A.md", "docs/HARTOS_PHASE_13_14A_HANDOVER.md"];

let tempDir: string;
before(async () => {
  tempDir = await mkdtemp(path.join(tmpdir(), "hartos-phase13-14a-test-"));
  await scaffold(tempDir, ["agent-factory", "verification-loop"], fixtureConfig);
});
after(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

describe("Phase 13/14A files generated", () => {
  for (const file of [...srcFiles, ...testFiles, ...docs]) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

describe("package.json wires Phase 13/14A tests", () => {
  test("test command includes the new test files (dist)", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    for (const f of ["cockpit-sources.test.js", "cockpit-proposals.test.js"]) {
      assert.ok(content.includes(f), `package.json test command must include ${f}`);
    }
  });
});

describe("Phase 13 safety invariants", () => {
  test("source layer has no mutation methods", async () => {
    for (const f of ["fitness-source.ts", "ops-source.ts", "layered.ts"]) {
      const content = await readFile(path.join(tempDir, "src/cockpit/sources", f), "utf8");
      assert.ok(!/\b(insert|update|upsert|delete)\s*\(/.test(content), `${f} must not define mutation methods`);
    }
  });
  test("service-role keys are rejected at the read boundary", async () => {
    const guard = await readFile(path.join(tempDir, "src/cockpit/sources/secret-guard.ts"), "utf8");
    assert.ok(guard.includes("service_role"));
    const report = await readFile(path.join(tempDir, "src/read-models/read-model-report.ts"), "utf8");
    assert.ok(report.includes("isServiceRoleKey"));
  });
  test("freshness model exposes fresh/stale/unknown", async () => {
    const content = await readFile(path.join(tempDir, "src/cockpit/sources/freshness.ts"), "utf8");
    for (const v of ["fresh", "stale", "unknown"]) assert.ok(content.includes(v));
  });
});

describe("Phase 14A safety invariants", () => {
  test("execution fails closed and is unsupported", async () => {
    const gates = await readFile(path.join(tempDir, "src/cockpit/proposals/gates.ts"), "utf8");
    assert.ok(gates.includes("ActionExecutionDisabledError"));
    assert.ok(gates.includes("ALLOW_COCKPIT_ACTION_EXECUTION"));
    assert.ok(/executionAllowed[\s\S]*return false/.test(gates), "executionAllowed must return false");
  });
  test("proposals are non-executable by contract", async () => {
    const types = await readFile(path.join(tempDir, "src/cockpit/proposals/proposal-types.ts"), "utf8");
    assert.ok(types.includes("executable: false"));
  });
  test("renderer surfaces a non-executable proposals section", async () => {
    const content = await readFile(path.join(tempDir, "src/cockpit/cockpit-renderer.ts"), "utf8");
    assert.ok(content.includes("action-proposals"));
    assert.ok(content.includes("NON-EXECUTABLE"));
  });
});

describe("Phase 12 behavior preserved (regression)", () => {
  const priorFiles = [
    "src/cockpit/panels/fitness-panel.ts",
    "src/cockpit/cockpit-intent-router.ts",
    "docs/COMMAND_COCKPIT_V0.md",
  ];
  for (const file of priorFiles) {
    test(`still generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must still be generated`);
    });
  }
});
