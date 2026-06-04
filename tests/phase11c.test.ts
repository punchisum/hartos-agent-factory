/**
 * Phase 11C Tests — Beezulbub Adaptive Pack Skeleton Generation
 *
 * Validates that generated repos include:
 * - Pack types, plan, generator, registry, safety, report
 * - Pack scripts (pack-plan, pack-generate, pack-list)
 * - Pack test files
 * - Pack docs
 * - Phase 11C env vars in env.example
 * - beezulbub:pack-plan, pack-generate, pack-list in package.json
 * - No real secrets
 * - Phase 1-11B behavior preserved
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

const phase11CSrcFiles = [
  "src/beezulbub/pack-types.ts",
  "src/beezulbub/pack-plan.ts",
  "src/beezulbub/pack-generator.ts",
  "src/beezulbub/pack-registry.ts",
  "src/beezulbub/pack-safety.ts",
  "src/beezulbub/pack-report.ts",
];

const phase11CScripts = [
  "scripts/beezulbub-pack-plan.ts",
  "scripts/beezulbub-pack-generate.ts",
  "scripts/beezulbub-pack-list.ts",
];

const phase11CTests = [
  "tests/beezulbub-pack-plan.test.ts",
  "tests/beezulbub-pack-generator.test.ts",
  "tests/beezulbub-pack-registry.test.ts",
  "tests/beezulbub-pack-safety.test.ts",
];

const phase11CDocs = [
  "docs/BEEZULBUB_PACKS.md",
  "docs/ADAPTIVE_PACK_SKELETONS.md",
  "docs/PACK_MANIFEST_CONTRACT.md",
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
  tempDir = await mkdtemp(path.join(tmpdir(), "hartos-phase11c-test-"));
  await scaffold(tempDir, ["agent-factory", "verification-loop"], fixtureConfig);
});

after(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

// ─── Phase 11C source files ───────────────────────────────────────────────────

describe("Phase 11C pack source files generated", () => {
  for (const file of phase11CSrcFiles) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

describe("Phase 11C pack scripts generated", () => {
  for (const file of phase11CScripts) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

describe("Phase 11C pack test files generated", () => {
  for (const file of phase11CTests) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

describe("Phase 11C pack docs generated", () => {
  for (const file of phase11CDocs) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

// ─── Package.json scripts ─────────────────────────────────────────────────────

describe("package.json includes Phase 11C pack scripts", () => {
  test("all pack scripts in package.json", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    const pkg = JSON.parse(content) as { scripts: Record<string, string> };
    const scripts = ["beezulbub:pack-plan", "beezulbub:pack-generate", "beezulbub:pack-list"];
    for (const script of scripts) {
      assert.ok(pkg.scripts[script], `"${script}" must be in package.json`);
    }
  });

  test("test script includes Phase 11C test files", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    assert.ok(content.includes("beezulbub-pack-plan.test.js"));
    assert.ok(content.includes("beezulbub-pack-generator.test.js"));
    assert.ok(content.includes("beezulbub-pack-safety.test.js"));
  });

  test("Phase 11B scripts still present", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    const pkg = JSON.parse(content) as { scripts: Record<string, string> };
    assert.ok(pkg.scripts["beezulbub:batch"]);
    assert.ok(pkg.scripts["beezulbub:compare"]);
    assert.ok(pkg.scripts["beezulbub:scout"]);
  });
});

// ─── Content checks ───────────────────────────────────────────────────────────

describe("Phase 11C content checks", () => {
  test("pack-generator.ts requires approval gate", async () => {
    const content = await readFile(path.join(tempDir, "src/beezulbub/pack-generator.ts"), "utf8");
    assert.ok(content.includes("approve-devour") || content.includes("approveDevour"));
    assert.ok(content.includes("BEEZULBUB_ALLOW_PACK_GENERATE"));
    assert.ok(content.includes("blocked_missing_approval"));
  });

  test("pack-generator.ts blocks bad verdicts", async () => {
    const content = await readFile(path.join(tempDir, "src/beezulbub/pack-generator.ts"), "utf8");
    assert.ok(content.includes("blocked_bad_verdict"));
    assert.ok(content.includes("DEVOUR") || content.includes("PARTIAL_DEVOUR"));
  });

  test("pack-generator.ts blocks overwrite without --force", async () => {
    const content = await readFile(path.join(tempDir, "src/beezulbub/pack-generator.ts"), "utf8");
    assert.ok(content.includes("blocked_existing_pack"));
  });

  test("pack-safety.ts scans for secrets and .env", async () => {
    const content = await readFile(path.join(tempDir, "src/beezulbub/pack-safety.ts"), "utf8");
    assert.ok(content.includes("scanPackContent"));
    assert.ok(content.includes(".env") || content.includes("FORBIDDEN_FILENAMES"));
    assert.ok(content.includes("redactSecrets"));
  });

  test("env.example includes Phase 11C gates", async () => {
    const content = await readFile(path.join(tempDir, ".env.example"), "utf8");
    assert.ok(content.includes("BEEZULBUB_ALLOW_PACK_GENERATE=false"));
    assert.ok(content.includes("BEEZULBUB_PACK_OUTPUT_DIR=packs"));
  });

  test("pack manifest contract includes status=skeleton", async () => {
    const content = await readFile(path.join(tempDir, "src/beezulbub/pack-types.ts"), "utf8");
    assert.ok(content.includes("skeleton"));
    assert.ok(content.includes("PackManifest"));
    assert.ok(content.includes("PackGenerateResult"));
  });
});

// ─── No secrets ───────────────────────────────────────────────────────────────

describe("No real secrets in Phase 11C files", () => {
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

// ─── Phase 11B regression ─────────────────────────────────────────────────────

describe("Phase 11B files still present (regression)", () => {
  const phase11BFiles = [
    "src/beezulbub/github-search.ts",
    "src/beezulbub/batch-digest.ts",
    "src/beezulbub/manual-clone.ts",
    "scripts/beezulbub-batch.ts",
    "scripts/beezulbub-compare.ts",
  ];

  for (const file of phase11BFiles) {
    test(`still generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must still be generated`);
    });
  }
});
