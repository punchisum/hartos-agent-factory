/**
 * Phase 11A Tests — Beezulbub Capability Absorption Engine
 *
 * Validates that generated repos include:
 * - Beezulbub source files (types, scout, digest, score, etc.)
 * - Beezulbub scripts (scout, digest, score, report)
 * - Beezulbub test files
 * - Beezulbub docs
 * - Test fixtures for digestion
 * - Package scripts for all beezulbub commands
 * - No real secrets in templates
 * - Phase 1-10 behavior preserved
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

const beezulbubSrcFiles = [
  "src/beezulbub/types.ts",
  "src/beezulbub/scout.ts",
  "src/beezulbub/digest.ts",
  "src/beezulbub/score.ts",
  "src/beezulbub/poison-filter.ts",
  "src/beezulbub/license-check.ts",
  "src/beezulbub/capability-extractor.ts",
  "src/beezulbub/adaptation-plan.ts",
  "src/beezulbub/report.ts",
  "src/beezulbub/registry.ts",
];

const beezulbubScripts = [
  "scripts/beezulbub-scout.ts",
  "scripts/beezulbub-digest.ts",
  "scripts/beezulbub-score.ts",
  "scripts/beezulbub-report.ts",
];

const beezulbubTests = [
  "tests/beezulbub-scout.test.ts",
  "tests/beezulbub-digest.test.ts",
  "tests/beezulbub-score.test.ts",
  "tests/beezulbub-poison-filter.test.ts",
  "tests/beezulbub-report.test.ts",
];

const beezulbubDocs = [
  "docs/BEEZULBUB.md",
  "docs/OPEN_SOURCE_CANNIBALISATION.md",
  "docs/CAPABILITY_SCORING.md",
  "docs/POISON_FILTER.md",
];

const beezulbubFixtures = [
  "tests/fixtures/beezulbub/clean-dashboard/package.json",
  "tests/fixtures/beezulbub/risky-repo/package.json",
  "tests/fixtures/beezulbub/candidates.json",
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
  tempDir = await mkdtemp(path.join(tmpdir(), "hartos-phase11a-test-"));
  await scaffold(tempDir, ["agent-factory", "verification-loop"], fixtureConfig);
});

after(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

// ─── Beezulbub source files ───────────────────────────────────────────────────

describe("Phase 11A Beezulbub source files generated", () => {
  for (const file of beezulbubSrcFiles) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

// ─── Beezulbub scripts ───────────────────────────────────────────────────────

describe("Phase 11A Beezulbub scripts generated", () => {
  for (const file of beezulbubScripts) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

// ─── Beezulbub tests ─────────────────────────────────────────────────────────

describe("Phase 11A Beezulbub test files generated", () => {
  for (const file of beezulbubTests) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

// ─── Beezulbub docs ──────────────────────────────────────────────────────────

describe("Phase 11A Beezulbub docs generated", () => {
  for (const file of beezulbubDocs) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

// ─── Beezulbub fixtures ──────────────────────────────────────────────────────

describe("Phase 11A Beezulbub fixtures generated", () => {
  for (const file of beezulbubFixtures) {
    test(`generates fixture ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `Fixture ${file} must be generated`);
    });
  }
});

// ─── Package.json Beezulbub scripts ──────────────────────────────────────────

describe("package.json includes Phase 11A Beezulbub scripts", () => {
  test("all Beezulbub scripts in package.json", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    const pkg = JSON.parse(content) as { scripts: Record<string, string> };
    const scripts = ["beezulbub:scout", "beezulbub:digest", "beezulbub:score", "beezulbub:report"];
    for (const script of scripts) {
      assert.ok(pkg.scripts[script], `"${script}" must be in package.json`);
    }
  });

  test("test script includes Beezulbub tests", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    assert.ok(content.includes("beezulbub-scout.test.js"));
    assert.ok(content.includes("beezulbub-digest.test.js"));
    assert.ok(content.includes("beezulbub-poison-filter.test.js"));
  });

  test("Phase 10 scripts still present", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    const pkg = JSON.parse(content) as { scripts: Record<string, string> };
    assert.ok(pkg.scripts["bootstrap:check"]);
    assert.ok(pkg.scripts["promote:production"]);
    assert.ok(pkg.scripts["launch:staging"]);
  });
});

// ─── Content checks ───────────────────────────────────────────────────────────

describe("Phase 11A content checks", () => {
  test("types.ts defines all Beezulbub verdicts", async () => {
    const content = await readFile(path.join(tempDir, "src/beezulbub/types.ts"), "utf8");
    for (const verdict of ["DEVOUR", "PARTIAL_DEVOUR", "REFERENCE_ONLY", "REJECT_POISON", "REJECT_LICENSE"]) {
      assert.ok(content.includes(verdict), `types.ts must include verdict: ${verdict}`);
    }
  });

  test("poison-filter.ts detects .env committed", async () => {
    const content = await readFile(path.join(tempDir, "src/beezulbub/poison-filter.ts"), "utf8");
    assert.ok(content.includes("committed_env"));
    assert.ok(content.includes("critical"));
  });

  test("license-check.ts classifies AGPL as risky", async () => {
    const content = await readFile(path.join(tempDir, "src/beezulbub/license-check.ts"), "utf8");
    assert.ok(content.includes("AGPL") || content.includes("risky"));
    assert.ok(content.includes("canDevour"));
  });

  test("digest script returns manual_required for URLs", async () => {
    const content = await readFile(path.join(tempDir, "scripts/beezulbub-digest.ts"), "utf8");
    assert.ok(content.includes("manual_required") || content.includes("http"));
    assert.ok(content.includes("clone") || content.includes("git clone"));
  });

  test("report.ts has secret safety check", async () => {
    const content = await readFile(path.join(tempDir, "src/beezulbub/report.ts"), "utf8");
    assert.ok(content.includes("assertNoSecretsInBeezulbubReport"));
  });

  test("risky-repo fixture has .env file", () => {
    assert.ok(existsSync(path.join(tempDir, "tests/fixtures/beezulbub/risky-repo/.env")));
  });

  test("clean-dashboard fixture has LICENSE", () => {
    assert.ok(existsSync(path.join(tempDir, "tests/fixtures/beezulbub/clean-dashboard/LICENSE")));
  });
});

// ─── No secrets in Phase 11A files ───────────────────────────────────────────

describe("No real secrets in Phase 11A generated files", () => {
  test("generated files contain no secret-looking values", async () => {
    const files = await walk(tempDir);
    const ignorePatterns = [".git", "node_modules", "dist"];
    // Only scan .ts, .json, .md, .yaml — skip .env fixture (it has short placeholder values)
    const textExtensions = [".ts", ".json", ".md", ".yaml", ".toml", ".sql"];
    const secretFiles: string[] = [];

    for (const file of files) {
      if (ignorePatterns.some((p) => file.includes(p))) continue;
      // Skip the risky-repo .env fixture (it has intentional placeholder secrets)
      if (file.includes("risky-repo") && file.endsWith(".env")) continue;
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

// ─── Phase 10 regression ─────────────────────────────────────────────────────

describe("Phase 10 files still present (regression)", () => {
  const phase10Files = [
    "src/bootstrap/types.ts",
    "src/bootstrap/bootstrap-engine.ts",
    "src/launch/orchestrator.ts",
    "scripts/promote-production.ts",
    "scripts/bootstrap-check.ts",
  ];

  for (const file of phase10Files) {
    test(`still generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must still be generated`);
    });
  }
});
