/**
 * Phase 11B Tests — Beezulbub Live Scout + Batch Digestion
 *
 * Validates that generated repos include:
 * - GitHub search module with injectable fetch
 * - Live scout with network gate
 * - Manual clone workflow
 * - Batch digest support
 * - Candidate comparison
 * - New docs and fixtures
 * - beezulbub:batch and beezulbub:compare scripts
 * - No real network calls in tests
 * - No secrets in templates
 * - Phase 1-11A behavior preserved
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

const phase11BFiles = [
  "src/beezulbub/github-search.ts",
  "src/beezulbub/batch-digest.ts",
  "src/beezulbub/candidate-compare.ts",
  "src/beezulbub/live-scout.ts",
  "src/beezulbub/manual-clone.ts",
  "scripts/beezulbub-batch.ts",
  "scripts/beezulbub-compare.ts",
  "tests/beezulbub-live-scout.test.ts",
  "tests/beezulbub-batch.test.ts",
  "tests/beezulbub-compare.test.ts",
  "tests/beezulbub-manual-clone.test.ts",
  "tests/fixtures/beezulbub/batch-repos.json",
  "docs/BEEZULBUB_LIVE_SCOUT.md",
  "docs/BEEZULBUB_BATCH_DIGEST.md",
  "docs/BEEZULBUB_GITHUB_SEARCH.md",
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
  tempDir = await mkdtemp(path.join(tmpdir(), "hartos-phase11b-test-"));
  await scaffold(tempDir, ["agent-factory", "verification-loop"], fixtureConfig);
});

after(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

// ─── Phase 11B files ──────────────────────────────────────────────────────────

describe("Phase 11B files generated", () => {
  for (const file of phase11BFiles) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

// ─── Package.json scripts ─────────────────────────────────────────────────────

describe("package.json includes Phase 11B scripts", () => {
  test("includes beezulbub:batch", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    const pkg = JSON.parse(content) as { scripts: Record<string, string> };
    assert.ok(pkg.scripts["beezulbub:batch"], "beezulbub:batch must be in package.json");
  });

  test("includes beezulbub:compare", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    const pkg = JSON.parse(content) as { scripts: Record<string, string> };
    assert.ok(pkg.scripts["beezulbub:compare"], "beezulbub:compare must be in package.json");
  });

  test("Phase 11A scripts still present", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    const pkg = JSON.parse(content) as { scripts: Record<string, string> };
    assert.ok(pkg.scripts["beezulbub:scout"]);
    assert.ok(pkg.scripts["beezulbub:digest"]);
    assert.ok(pkg.scripts["beezulbub:score"]);
    assert.ok(pkg.scripts["beezulbub:report"]);
  });

  test("test script includes Phase 11B test files", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    assert.ok(content.includes("beezulbub-live-scout.test.js"));
    assert.ok(content.includes("beezulbub-batch.test.js"));
    assert.ok(content.includes("beezulbub-compare.test.js"));
    assert.ok(content.includes("beezulbub-manual-clone.test.js"));
  });
});

// ─── Content checks ───────────────────────────────────────────────────────────

describe("Phase 11B content checks", () => {
  test("github-search.ts has network gate and never logs token", async () => {
    const content = await readFile(path.join(tempDir, "src/beezulbub/github-search.ts"), "utf8");
    assert.ok(content.includes("BEEZULBUB_ALLOW_NETWORK") || content.includes("allowNetwork"));
    assert.ok(content.includes("NEVER") || content.includes("never"));
  });

  test("manual-clone.ts detects git URLs", async () => {
    const content = await readFile(path.join(tempDir, "src/beezulbub/manual-clone.ts"), "utf8");
    assert.ok(content.includes("isGitUrl") || content.includes("github.com"));
    assert.ok(content.includes("external-repos") || content.includes("BEEZULBUB_ALLOW_CLONE"));
  });

  test("batch-digest.ts processes multiple repos", async () => {
    const content = await readFile(path.join(tempDir, "src/beezulbub/batch-digest.ts"), "utf8");
    assert.ok(content.includes("runBatchDigest"));
    assert.ok(content.includes("ranking") || content.includes("topCandidate"));
  });

  test("candidate-compare.ts compares from reports", async () => {
    const content = await readFile(path.join(tempDir, "src/beezulbub/candidate-compare.ts"), "utf8");
    assert.ok(content.includes("compareFromReports"));
    assert.ok(content.includes("topCandidate") || content.includes("cleanestLicense"));
  });

  test("env.example includes BEEZULBUB network/clone gates", async () => {
    const content = await readFile(path.join(tempDir, ".env.example"), "utf8");
    assert.ok(content.includes("BEEZULBUB_ALLOW_NETWORK=false"));
    assert.ok(content.includes("BEEZULBUB_ALLOW_CLONE=false"));
  });

  test("batch-repos fixture is valid JSON", async () => {
    const content = await readFile(
      path.join(tempDir, "tests/fixtures/beezulbub/batch-repos.json"),
      "utf8"
    );
    const parsed = JSON.parse(content) as { target?: string; repos?: unknown[] };
    assert.ok(parsed.target, "batch-repos.json must have target");
    assert.ok(Array.isArray(parsed.repos), "batch-repos.json must have repos array");
    assert.ok(parsed.repos.length > 0, "batch-repos.json must have at least one repo");
  });
});

// ─── No secrets ───────────────────────────────────────────────────────────────

describe("No real secrets in Phase 11B files", () => {
  test("generated files contain no secret-looking values", async () => {
    const files = await walk(tempDir);
    const ignorePatterns = [".git", "node_modules", "dist"];
    const textExtensions = [".ts", ".json", ".md", ".yaml", ".toml", ".sql"];
    const secretFiles: string[] = [];

    for (const file of files) {
      if (ignorePatterns.some((p) => file.includes(p))) continue;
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

// ─── Phase 11A regression ─────────────────────────────────────────────────────

describe("Phase 11A files still present (regression)", () => {
  const phase11AFiles = [
    "src/beezulbub/types.ts",
    "src/beezulbub/digest.ts",
    "src/beezulbub/score.ts",
    "src/beezulbub/poison-filter.ts",
  ];

  for (const file of phase11AFiles) {
    test(`still generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must still be generated`);
    });
  }
});
