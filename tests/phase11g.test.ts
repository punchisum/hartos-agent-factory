/**
 * Phase 11G Tests — Command Center Data Contract + 11F.1 coverage patch
 *
 * Validates that generated repos include:
 * - Command Center source/scripts/tests/docs
 * - command-center:* scripts in package.json
 * - command-center test files in the generated test command
 * - the 11F.1 coverage patch (11D/11E runtime suites wired into generated tests)
 * - No real secrets
 * - Phase 1–11F behavior preserved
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

const phase11GSrcFiles = [
  "src/command-center/command-center-types.ts",
  "src/command-center/card-registry.ts",
  "src/command-center/data-contract.ts",
  "src/command-center/read-model.ts",
  "src/command-center/action-contract.ts",
  "src/command-center/approval-contract.ts",
  "src/command-center/cockpit-plan.ts",
  "src/command-center/command-center-report.ts",
  "src/command-center/command-center.ts",
];

const phase11GScripts = [
  "scripts/command-center-contract.ts",
  "scripts/command-center-cards.ts",
  "scripts/command-center-plan.ts",
];

const phase11GTests = [
  "tests/command-center-card-registry.test.ts",
  "tests/command-center-data-contract.test.ts",
  "tests/command-center-read-model.test.ts",
  "tests/command-center-action-contract.test.ts",
  "tests/command-center-approval-contract.test.ts",
  "tests/command-center-cockpit-plan.test.ts",
];

const phase11GDocs = [
  "docs/COMMAND_CENTER_DATA_CONTRACT.md",
  "docs/COMMAND_CENTER_CARD_REGISTRY.md",
  "docs/COMMAND_CENTER_ACTION_CONTRACT.md",
  "docs/COMMAND_CENTER_COCKPIT_PLAN.md",
  "docs/HARTOS_PHASE_11G_HANDOVER.md",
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
  tempDir = await mkdtemp(path.join(tmpdir(), "hartos-phase11g-test-"));
  await scaffold(tempDir, ["agent-factory", "verification-loop"], fixtureConfig);
});

after(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

// ─── Generated files ───────────────────────────────────────────────────────────

describe("Phase 11G source files generated", () => {
  for (const file of phase11GSrcFiles) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

describe("Phase 11G scripts generated", () => {
  for (const file of phase11GScripts) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

describe("Phase 11G test files generated", () => {
  for (const file of phase11GTests) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

describe("Phase 11G docs generated", () => {
  for (const file of phase11GDocs) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

// ─── package.json ──────────────────────────────────────────────────────────────

describe("package.json includes Phase 11G command-center scripts", () => {
  test("all command-center scripts present (with prebuild hooks)", async () => {
    const pkg = JSON.parse(await readFile(path.join(tempDir, "package.json"), "utf8")) as { scripts: Record<string, string> };
    for (const script of ["command-center:contract", "command-center:cards", "command-center:plan"]) {
      assert.ok(pkg.scripts[script], `"${script}" must be in package.json`);
      assert.ok(pkg.scripts[script]!.startsWith("node dist/scripts/"), `"${script}" must use the compiled dist pattern`);
    }
    for (const pre of ["precommand-center:contract", "precommand-center:cards", "precommand-center:plan"]) {
      assert.equal(pkg.scripts[pre], "npm run build", `"${pre}" must build before running`);
    }
  });

  test("test command includes command-center test files", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    assert.ok(content.includes("command-center-card-registry.test.js"));
    assert.ok(content.includes("command-center-action-contract.test.js"));
    assert.ok(content.includes("command-center-approval-contract.test.js"));
    assert.ok(content.includes("command-center-cockpit-plan.test.js"));
  });
});

// ─── 11F.1 coverage patch ────────────────────────────────────────────────────

describe("11F.1 coverage patch: 11D/11E runtime suites wired into generated tests", () => {
  test("generated test command includes 11D/11E suites", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    for (const suite of [
      "beezulbub-capability-registry.test.js",
      "beezulbub-provenance-ledger.test.js",
      "beezulbub-pack-conflicts.test.js",
      "beezulbub-pack-verifier.test.js",
      "beezulbub-pack-promotion.test.js",
      "beezulbub-pack-implementation-templates.test.js",
      "beezulbub-pack-implementation-engine.test.js",
    ]) {
      assert.ok(content.includes(suite), `generated test command must include ${suite}`);
    }
  });

  test("does not drop Phase 11F hartos test coverage", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    assert.ok(content.includes("hartos-orchestrator.test.js"));
    assert.ok(content.includes("hartos-handover.test.js"));
  });

  test("11D/11E runtime test files are generated", () => {
    for (const file of [
      "tests/beezulbub-capability-registry.test.ts",
      "tests/beezulbub-provenance-ledger.test.ts",
      "tests/beezulbub-pack-conflicts.test.ts",
      "tests/beezulbub-pack-verifier.test.ts",
      "tests/beezulbub-pack-promotion.test.ts",
      "tests/beezulbub-pack-implementation-templates.test.ts",
      "tests/beezulbub-pack-implementation-engine.test.ts",
    ]) {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    }
  });
});

// ─── Content checks ──────────────────────────────────────────────────────────

describe("Phase 11G content checks", () => {
  test("action contract forbids provider mutation and keeps mutations gated", async () => {
    const content = await readFile(path.join(tempDir, "src/command-center/action-contract.ts"), "utf8");
    assert.ok(content.includes("execute_provider_mutation"));
    assert.ok(content.includes("forbidden"));
    assert.ok(content.includes("assertNoDangerousReadOnly"));
  });

  test("approval contract defines categories and gates dangerous actions", async () => {
    const content = await readFile(path.join(tempDir, "src/command-center/approval-contract.ts"), "utf8");
    assert.ok(content.includes("admin_approval"));
    assert.ok(content.includes("provider_mutation"));
    assert.ok(content.includes("pack_promotion"));
  });

  test("command-center module documents no mutation and brain/surface rule", async () => {
    const content = await readFile(path.join(tempDir, "src/command-center/command-center.ts"), "utf8");
    assert.ok(content.includes("Orchestrator = brain") || content.includes("Orchestrator is the brain") || content.includes("read/control surface"));
    assert.ok(content.includes("NO mutation") || content.includes("No mutation") || content.includes("no mutation"));
  });

  test("report module asserts no secrets and uses command-center-reports", async () => {
    const content = await readFile(path.join(tempDir, "src/command-center/command-center-report.ts"), "utf8");
    assert.ok(content.includes("assertNoSecretsInReport"));
    assert.ok(content.includes("command-center-reports"));
  });

  test("read model never treats skeleton/implementation_draft as usable", async () => {
    const content = await readFile(path.join(tempDir, "src/command-center/read-model.ts"), "utf8");
    assert.ok(content.includes("skeleton"));
    assert.ok(content.includes("implementation_draft"));
    assert.ok(content.includes("not_usable"));
  });
});

// ─── No secrets ────────────────────────────────────────────────────────────────

describe("No real secrets in Phase 11G files", () => {
  test("generated command-center files contain no secret-looking values", async () => {
    const ccDir = path.join(tempDir, "src", "command-center");
    const files = await walk(ccDir);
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

// ─── Phase 11F regression ──────────────────────────────────────────────────────

describe("Phase 11F files still present (regression)", () => {
  const priorFiles = [
    "src/hartos/orchestrator.ts",
    "src/hartos/handover.ts",
    "scripts/hartos-orchestrate.ts",
    "docs/HARTOS_PHASE_11F_HANDOVER.md",
  ];
  for (const file of priorFiles) {
    test(`still generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must still be generated`);
    });
  }
});
