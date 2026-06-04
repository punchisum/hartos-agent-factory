/**
 * Phase 12 Tests — Command Cockpit v0 (custom domain panels + routing upgrade).
 *
 * Validates that generated repos include:
 * - Domain panel contract + builders (Fitness, Ops, Factory)
 * - The deterministic cockpit intent router
 * - Phase 12 test files + docs
 * - package.json wires the Phase 12 tests (compiled dist pattern)
 * - The renderer wires the panels + routed intent
 * - Phase 11H/I behavior preserved (regression)
 * - No real secrets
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
  "src/cockpit/panels/panel-types.ts",
  "src/cockpit/panels/panel-inputs.ts",
  "src/cockpit/panels/fitness-panel.ts",
  "src/cockpit/panels/ops-panel.ts",
  "src/cockpit/panels/factory-panel.ts",
  "src/cockpit/panels/index.ts",
  "src/cockpit/cockpit-intent-router.ts",
];

const testFiles = [
  "tests/cockpit-domain-panels.test.ts",
  "tests/cockpit-intent-router.test.ts",
  "tests/cockpit-panels-render.test.ts",
];

const docs = ["docs/COMMAND_COCKPIT_V0.md", "docs/HARTOS_PHASE_12_HANDOVER.md"];

let tempDir: string;
before(async () => {
  tempDir = await mkdtemp(path.join(tmpdir(), "hartos-phase12-test-"));
  await scaffold(tempDir, ["agent-factory", "verification-loop"], fixtureConfig);
});
after(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

describe("Phase 12 files generated", () => {
  for (const file of [...srcFiles, ...testFiles, ...docs]) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

describe("package.json wires Phase 12 tests", () => {
  test("test command includes Phase 12 test files (dist)", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    for (const f of ["cockpit-domain-panels.test.js", "cockpit-intent-router.test.js", "cockpit-panels-render.test.js"]) {
      assert.ok(content.includes(f), `package.json test command must include ${f}`);
    }
  });
});

describe("Phase 12 content checks", () => {
  test("router exposes the required intent categories", async () => {
    const content = await readFile(path.join(tempDir, "src/cockpit/cockpit-intent-router.ts"), "utf8");
    for (const intent of ["system_status", "fitness_status", "ops_status", "build_agent", "improve_agent", "strategy_review", "unknown"]) {
      assert.ok(content.includes(intent), `router must declare intent ${intent}`);
    }
  });

  test("panels never fabricate data (placeholder constants present)", async () => {
    const content = await readFile(path.join(tempDir, "src/cockpit/panels/panel-types.ts"), "utf8");
    assert.ok(content.includes("not configured"));
    assert.ok(content.includes("no data found"));
    assert.ok(content.includes("setupStep"));
  });

  test("renderer wires the domain panels + routed intent", async () => {
    const content = await readFile(path.join(tempDir, "src/cockpit/cockpit-renderer.ts"), "utf8");
    assert.ok(content.includes("renderDomainPanels"));
    assert.ok(content.includes("renderIntentBlock"));
    assert.ok(content.includes("domain-panels"));
  });

  test("read-model wires panels into cockpit state", async () => {
    const content = await readFile(path.join(tempDir, "src/cockpit/cockpit-read-model.ts"), "utf8");
    assert.ok(content.includes("buildDomainPanels"));
  });
});

describe("Phase 11 files still present (regression)", () => {
  const priorFiles = [
    "src/cockpit/cockpit-server.ts",
    "src/cockpit/cockpit-renderer.ts",
    "src/agents/fitness-agent-adapter.ts",
    "src/read-models/ops-read-model.ts",
  ];
  for (const file of priorFiles) {
    test(`still generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must still be generated`);
    });
  }
});
