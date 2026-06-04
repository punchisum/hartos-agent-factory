/**
 * Phase 17B Tests — Agent-Creation Planner backported into the Factory templates.
 *
 * Validates that a generated agent inherits the Phase 17A dry-run agent-creation
 * planning flow: the pure planner module, the intent-router + proposal wiring for
 * the `agent_creation_plan` action type, the planner test, and that the generated
 * test command runs it. The capability is PLAN-ONLY — no scaffold/provider/deploy
 * execution. No deploy, no network, no secrets, no placeholder leaks.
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

const plannerFiles = [
  "src/cockpit/agent-planner/agent-planner.ts",
  "src/cockpit/agent-planner/index.ts",
  "tests/cockpit-agent-planner.test.ts",
];

const secretPatterns = [
  /sk-[A-Za-z0-9_-]{20,}/,
  /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/,
  /gh[pousr]_[A-Za-z0-9_]{20,}/,
  /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/,
];

let tempDir: string;

before(async () => {
  tempDir = await mkdtemp(path.join(tmpdir(), "hartos-phase17b-test-"));
  await scaffold(tempDir, ["agent-factory", "verification-loop"], fixtureConfig);
});

after(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

describe("Phase 17B planner files generated", () => {
  for (const file of plannerFiles) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

describe("Phase 17B intent-router + proposal wiring inherited", () => {
  test("proposal types include the agent_creation_plan action type", async () => {
    const content = await readFile(path.join(tempDir, "src/cockpit/proposals/proposal-types.ts"), "utf8");
    assert.ok(content.includes('"agent_creation_plan"'), "agent_creation_plan action type must exist");
  });

  test("proposal generator emits a plan-only, non-executable agent_creation_plan", async () => {
    const content = await readFile(path.join(tempDir, "src/cockpit/proposals/proposal-generator.ts"), "utf8");
    assert.ok(content.includes("planAgentCreation"), "generator must use the planner");
    assert.ok(content.includes('actionType: "agent_creation_plan"'), "generator must emit agent_creation_plan");
    assert.ok(/NO repo is created|NO provider is called|NO code is written/i.test(content), "must state dry-run boundaries");
  });

  test("proposal simulator describes the dry-run plan without executing", async () => {
    const content = await readFile(path.join(tempDir, "src/cockpit/proposals/proposal-simulator.ts"), "utf8");
    assert.ok(content.includes('case "agent_creation_plan":'), "simulator must handle agent_creation_plan");
    assert.ok(/NOTHING is created/i.test(content), "simulator must say nothing is created");
  });

  test("intent router surfaces the plan summary for explicit creates", async () => {
    const content = await readFile(path.join(tempDir, "src/cockpit/cockpit-intent-router.ts"), "utf8");
    assert.ok(content.includes("planAgentCreation"), "router must import/use the planner");
    assert.ok(content.includes("clarifyingQuestion"), "router must ask the first missing requirement");
  });
});

describe("Phase 17B planner is plan-only (no execution / mutation path)", () => {
  test("planner has no filesystem / provider-call imports", async () => {
    const content = await readFile(path.join(tempDir, "src/cockpit/agent-planner/agent-planner.ts"), "utf8");
    assert.ok(!/from "node:fs|require\(['"]fs|child_process|node:child_process/.test(content), "planner must not touch fs/child_process");
    assert.ok(!/\bfetch\(|new XMLHttpRequest|axios/.test(content), "planner must not make network calls");
    // Provider gates are NAMED (so Hart sees what would block execution) but never invoked.
    assert.ok(content.includes("ALLOW_AUTO_PROVISION"), "global provisioning gate must be surfaced in the plan");
    assert.ok(content.includes("mutation: true"), "provider plan flags mutations for the approval surface");
  });

  test("generated test command runs the planner test", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    assert.ok(content.includes("cockpit-agent-planner.test.js"), "test command must include the planner test");
  });
});

describe("Phase 17B generated planner files contain no secrets or placeholder leaks", () => {
  test("planner source + test are secret-free and fully rendered", async () => {
    const offenders: string[] = [];
    for (const file of plannerFiles) {
      const content = await readFile(path.join(tempDir, file), "utf8");
      for (const pattern of secretPatterns) {
        if (pattern.test(content)) { offenders.push(`${file} (secret)`); break; }
      }
      if (content.includes("__AGENT_NAME__") || content.includes("__COMMANDS_JSON__")) {
        offenders.push(`${file} (unrendered placeholder)`);
      }
    }
    assert.deepEqual(offenders, []);
  });
});
