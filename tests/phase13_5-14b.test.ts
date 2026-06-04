/**
 * Phase 13.5 + 14B Tests — real read-only data activation + local proposal queue.
 *
 * Validates generated repos include the diagnostics + queue modules, the
 * gitignore rule for cockpit-proposals/, the new tests + docs, package.json
 * wiring, safety invariants (no execution; service-role rejected), and that
 * Phase 13/14A behavior is preserved.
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
  "src/cockpit/sources/source-diagnostics.ts",
  "src/cockpit/proposals/proposal-queue.ts",
];
const testFiles = ["tests/cockpit-source-diagnostics.test.ts", "tests/cockpit-proposal-queue.test.ts"];
const docs = ["docs/COCKPIT_LIVE_DATA_PHASE13_5.md", "docs/COCKPIT_PROPOSAL_QUEUE_PHASE14B.md", "docs/HARTOS_PHASE_13_5_14B_HANDOVER.md"];

let tempDir: string;
before(async () => {
  tempDir = await mkdtemp(path.join(tmpdir(), "hartos-phase13_5-14b-test-"));
  await scaffold(tempDir, ["agent-factory", "verification-loop"], fixtureConfig);
});
after(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

describe("Phase 13.5/14B files generated", () => {
  for (const file of [...srcFiles, ...testFiles, ...docs]) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

describe("gitignore protects local queue + reports", () => {
  test(".gitignore includes cockpit-proposals/ and report dirs", async () => {
    const gi = await readFile(path.join(tempDir, ".gitignore"), "utf8");
    for (const entry of ["cockpit-proposals/", "cockpit-reports/", "cockpit-threads/"]) {
      assert.ok(gi.includes(entry), `.gitignore must include ${entry}`);
    }
  });
});

describe("package.json wires Phase 13.5/14B tests", () => {
  test("test command includes the new test files (dist)", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    for (const f of ["cockpit-source-diagnostics.test.js", "cockpit-proposal-queue.test.js"]) {
      assert.ok(content.includes(f), `package.json test command must include ${f}`);
    }
  });
});

describe("safety invariants", () => {
  test("queue has no execute path; execution still fails closed", async () => {
    const queue = await readFile(path.join(tempDir, "src/cockpit/proposals/proposal-queue.ts"), "utf8");
    assert.ok(!/\bexecute\s*\(/.test(queue.replace(/executeProposal/g, "")), "queue must not define an execute()");
    const gates = await readFile(path.join(tempDir, "src/cockpit/proposals/gates.ts"), "utf8");
    assert.ok(gates.includes("ActionExecutionDisabledError"));
  });
  test("diagnostics rejects service-role keys", async () => {
    const diag = await readFile(path.join(tempDir, "src/cockpit/sources/source-diagnostics.ts"), "utf8");
    assert.ok(diag.includes("isServiceRoleKey"));
    assert.ok(diag.includes("rejected_unsafe"));
  });
  test("renderer shows the proposal queue + diagnostics, non-executable", async () => {
    const content = await readFile(path.join(tempDir, "src/cockpit/cockpit-renderer.ts"), "utf8");
    assert.ok(content.includes("proposal-queue"));
    assert.ok(content.includes("read-model-diagnostics"));
    assert.ok(content.includes("REAL EXECUTION DISABLED"));
  });
  test("router declares the diagnostics + queue intents", async () => {
    const content = await readFile(path.join(tempDir, "src/cockpit/cockpit-intent-router.ts"), "utf8");
    for (const intent of ["read_model_status", "proposal_list", "proposal_reject", "proposal_dryrun"]) {
      assert.ok(content.includes(intent), `router must declare ${intent}`);
    }
  });
});

describe("Phase 13/14A preserved (regression)", () => {
  for (const file of ["src/cockpit/sources/fitness-source.ts", "src/cockpit/proposals/proposal-generator.ts", "docs/COCKPIT_LIVE_DATA_PHASE13.md"]) {
    test(`still generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must still be generated`);
    });
  }
});
