/**
 * Phase 11H Tests — Local Visible Cockpit MVP + Orchestrator message box
 *
 * Validates that generated repos include:
 * - Cockpit source/scripts/tests/docs
 * - cockpit:* scripts in package.json (compiled dist pattern + prebuild hooks)
 * - cockpit test files in the generated test command
 * - No real secrets
 * - Phase 11G behavior preserved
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

const phase11HSrcFiles = [
  "src/cockpit/cockpit-types.ts",
  "src/cockpit/cockpit-state.ts",
  "src/cockpit/cockpit-read-model.ts",
  "src/cockpit/cockpit-renderer.ts",
  "src/cockpit/cockpit-server.ts",
  "src/cockpit/cockpit-orchestrator-bridge.ts",
  "src/cockpit/cockpit-report.ts",
  "src/cockpit/cockpit.ts",
];

const phase11HScripts = [
  "scripts/cockpit-web.ts",
  "scripts/cockpit-snapshot.ts",
  "scripts/cockpit-ask.ts",
];

const phase11HTests = [
  "tests/cockpit-read-model.test.ts",
  "tests/cockpit-renderer.test.ts",
  "tests/cockpit-server.test.ts",
  "tests/cockpit-orchestrator-bridge.test.ts",
  "tests/cockpit-report.test.ts",
];

const phase11HDocs = [
  "docs/LOCAL_VISIBLE_COCKPIT.md",
  "docs/COCKPIT_ORCHESTRATOR_MESSAGE_BOX.md",
  "docs/COCKPIT_SECURITY_BOUNDARIES.md",
  "docs/HARTOS_PHASE_11H_HANDOVER.md",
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
  tempDir = await mkdtemp(path.join(tmpdir(), "hartos-phase11h-test-"));
  await scaffold(tempDir, ["agent-factory", "verification-loop"], fixtureConfig);
});

after(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

describe("Phase 11H source files generated", () => {
  for (const file of phase11HSrcFiles) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

describe("Phase 11H scripts generated", () => {
  for (const file of phase11HScripts) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

describe("Phase 11H test files generated", () => {
  for (const file of phase11HTests) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

describe("Phase 11H docs generated", () => {
  for (const file of phase11HDocs) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

describe("package.json includes Phase 11H cockpit scripts", () => {
  test("all cockpit scripts present (compiled dist pattern + prebuild hooks)", async () => {
    const pkg = JSON.parse(await readFile(path.join(tempDir, "package.json"), "utf8")) as { scripts: Record<string, string> };
    for (const script of ["cockpit:web", "cockpit:snapshot", "cockpit:ask"]) {
      assert.ok(pkg.scripts[script], `"${script}" must be in package.json`);
      assert.ok(pkg.scripts[script]!.startsWith("node dist/scripts/"), `"${script}" must use the compiled dist pattern`);
    }
    for (const pre of ["precockpit:web", "precockpit:snapshot", "precockpit:ask"]) {
      assert.equal(pkg.scripts[pre], "npm run build", `"${pre}" must build before running`);
    }
  });

  test("test command includes cockpit test files", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    assert.ok(content.includes("cockpit-read-model.test.js"));
    assert.ok(content.includes("cockpit-renderer.test.js"));
    assert.ok(content.includes("cockpit-server.test.js"));
    assert.ok(content.includes("cockpit-orchestrator-bridge.test.js"));
    assert.ok(content.includes("cockpit-report.test.js"));
  });
});

describe("Phase 11H content checks", () => {
  test("server exposes the message route and stays local", async () => {
    const content = await readFile(path.join(tempDir, "src/cockpit/cockpit-server.ts"), "utf8");
    assert.ok(content.includes("/api/orchestrator/message"));
    assert.ok(content.includes("/api/state"));
    assert.ok(content.includes("routeRequest"));
  });

  test("renderer disables action buttons and labels forbidden actions", async () => {
    const content = await readFile(path.join(tempDir, "src/cockpit/cockpit-renderer.ts"), "utf8");
    assert.ok(content.includes("disabled"));
    assert.ok(content.includes("FORBIDDEN"));
    assert.ok(content.includes("Ask HartOS"));
  });

  test("bridge validates input and never mutates", async () => {
    const content = await readFile(path.join(tempDir, "src/cockpit/cockpit-orchestrator-bridge.ts"), "utf8");
    assert.ok(content.includes("validateRequest"));
    assert.ok(content.includes("runOrchestrator"));
    assert.ok(content.includes("no provider/Supabase/pack mutation") || content.includes("never executes"));
  });

  test("state validation rejects secrets and oversized input", async () => {
    const content = await readFile(path.join(tempDir, "src/cockpit/cockpit-state.ts"), "utf8");
    assert.ok(content.includes("looksLikeSecret"));
    assert.ok(content.includes("MAX_REQUEST_LENGTH"));
  });
});

describe("No real secrets in Phase 11H files", () => {
  test("generated cockpit files contain no secret-looking values", async () => {
    const ccDir = path.join(tempDir, "src", "cockpit");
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

describe("Phase 11G files still present (regression)", () => {
  const priorFiles = [
    "src/command-center/command-center.ts",
    "src/command-center/card-registry.ts",
    "scripts/command-center-contract.ts",
    "docs/HARTOS_PHASE_11G_HANDOVER.md",
  ];
  for (const file of priorFiles) {
    test(`still generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must still be generated`);
    });
  }
});
