/**
 * Phase 7D Tests
 *
 * Validates that generated repos include:
 * - Real Supabase adapter with inject-testable SupabaseOps factory
 * - supabase-local helper with SupabaseOps interface and mock
 * - All three Supabase steps: create_project, apply_migrations, verify_tables
 * - Correct gate requirements per step
 * - No real secrets in templates
 * - Phase 1-7C behavior preserved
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

const phase7DFiles = [
  "src/provisioning/supabase-local.ts",
  "src/provisioning/adapters/supabase.ts",
  "tests/supabase-adapter.test.ts",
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
  tempDir = await mkdtemp(path.join(tmpdir(), "hartos-phase7d-test-"));
  await scaffold(tempDir, ["agent-factory", "verification-loop"], fixtureConfig);
});

after(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

// ─── Phase 7D files exist ─────────────────────────────────────────────────────

describe("Phase 7D files generated", () => {
  for (const file of phase7DFiles) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

// ─── Supabase adapter is real ─────────────────────────────────────────────────

describe("Supabase adapter is a real implementation", () => {
  test("supabase.ts exports SupabaseAdapter", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/supabase.ts"),
      "utf8"
    );
    assert.ok(content.includes("export class SupabaseAdapter"));
  });

  test("supabase.ts implements async apply()", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/supabase.ts"),
      "utf8"
    );
    assert.ok(content.includes("async apply("), "Supabase adapter must have apply()");
  });

  test("supabase.ts plans all three Phase 7D steps", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/supabase.ts"),
      "utf8"
    );
    assert.ok(content.includes("create_project"), "Must include create_project step");
    assert.ok(content.includes("apply_migrations"), "Must include apply_migrations step");
    assert.ok(content.includes("verify_tables"), "Must include verify_tables step");
  });

  test("supabase.ts checks ALLOW_SUPABASE_PROJECT_CREATE gate", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/supabase.ts"),
      "utf8"
    );
    assert.ok(content.includes("ALLOW_SUPABASE_PROJECT_CREATE"));
  });

  test("supabase.ts checks ALLOW_SUPABASE_MIGRATION_APPLY gate", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/supabase.ts"),
      "utf8"
    );
    assert.ok(content.includes("ALLOW_SUPABASE_MIGRATION_APPLY"));
  });

  test("supabase.ts returns manual_required for real project creation", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/supabase.ts"),
      "utf8"
    );
    assert.ok(content.includes("manual_required"), "Must return manual_required for project creation");
  });

  test("supabase.ts verifies required tables", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/supabase.ts"),
      "utf8"
    );
    assert.ok(content.includes("debug_events") || content.includes("REQUIRED_TABLES"));
  });

  test("supabase.ts never logs service role key", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/supabase.ts"),
      "utf8"
    );
    assert.ok(!content.includes("console.log(key)"), "Must not log key directly");
    assert.ok(!content.includes("console.log(context.env"), "Must not log env object");
  });

  test("supabase.ts accepts injectable SupabaseOps factory", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/supabase.ts"),
      "utf8"
    );
    assert.ok(content.includes("supabaseOpsFactory"), "Must accept injectable ops factory");
  });
});

// ─── supabase-local helper ────────────────────────────────────────────────────

describe("supabase-local helper", () => {
  test("supabase-local.ts exports SupabaseOps interface", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/supabase-local.ts"),
      "utf8"
    );
    assert.ok(content.includes("SupabaseOps"));
  });

  test("supabase-local.ts exports defaultSupabaseOpsFactory", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/supabase-local.ts"),
      "utf8"
    );
    assert.ok(content.includes("defaultSupabaseOpsFactory"));
  });

  test("supabase-local.ts exports createMockSupabaseOps for testing", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/supabase-local.ts"),
      "utf8"
    );
    assert.ok(content.includes("createMockSupabaseOps"));
  });

  test("supabase-local.ts includes tableExists, applyMigrations, createProject", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/supabase-local.ts"),
      "utf8"
    );
    assert.ok(content.includes("tableExists"));
    assert.ok(content.includes("applyMigrations"));
    assert.ok(content.includes("createProject"));
  });

  test("supabase-local.ts sanitizes output (never logs keys)", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/supabase-local.ts"),
      "utf8"
    );
    assert.ok(content.includes("sanitize"), "Must sanitize output");
  });

  test("supabase-local.ts real applyMigrations returns manual_required", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/supabase-local.ts"),
      "utf8"
    );
    assert.ok(content.includes("manual"), "Real applyMigrations must indicate manual action");
  });
});

// ─── Env examples include Phase 7D vars ──────────────────────────────────────

describe("env examples include Phase 7D vars", () => {
  test(".env.example includes SUPABASE_ACCESS_TOKEN", async () => {
    const content = await readFile(path.join(tempDir, ".env.example"), "utf8");
    assert.ok(content.includes("SUPABASE_ACCESS_TOKEN="));
  });

  test(".env.example includes SUPABASE_PROJECT_REF", async () => {
    const content = await readFile(path.join(tempDir, ".env.example"), "utf8");
    assert.ok(content.includes("SUPABASE_PROJECT_REF="));
  });

  test(".env.example includes ALLOW_SUPABASE_PROJECT_CREATE=false", async () => {
    const content = await readFile(path.join(tempDir, ".env.example"), "utf8");
    assert.ok(content.includes("ALLOW_SUPABASE_PROJECT_CREATE=false"));
  });

  test(".env.staging.example includes Phase 7D Supabase vars", async () => {
    const content = await readFile(path.join(tempDir, ".env.staging.example"), "utf8");
    assert.ok(content.includes("SUPABASE_PROJECT_REF="));
    assert.ok(content.includes("ALLOW_SUPABASE_PROJECT_CREATE=false"));
  });
});

// ─── Package.json includes 7D test file ──────────────────────────────────────

describe("package.json includes Phase 7D test file", () => {
  test("test script includes supabase-adapter.test.js", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    assert.ok(content.includes("supabase-adapter.test.js"));
  });

  test("provision scripts still present", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    const pkg = JSON.parse(content) as { scripts: Record<string, string> };
    assert.ok(pkg.scripts["provision:plan"]);
    assert.ok(pkg.scripts["provision:auto"]);
  });
});

// ─── No secrets in generated Phase 7D files ──────────────────────────────────

describe("No real secrets in generated Phase 7D files", () => {
  test("generated files contain no secret-looking values", async () => {
    const files = await walk(tempDir);
    const ignorePatterns = [".git", "node_modules", "dist"];
    const textExtensions = [".ts", ".js", ".json", ".md", ".toml", ".example", ".sql", ".yaml"];
    const secretFiles: string[] = [];

    for (const file of files) {
      if (ignorePatterns.some((p) => file.includes(p))) continue;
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

// ─── Phase 7A-7C files still present (regression) ────────────────────────────

describe("Phase 7A-7C files still present (regression)", () => {
  const priorFiles = [
    "src/provisioning/git-local.ts",
    "src/provisioning/adapters/github.ts",
    "src/provisioning/cloudflare-local.ts",
    "src/provisioning/adapters/cloudflare.ts",
    "src/provisioning/telegram-local.ts",
    "src/provisioning/adapters/telegram.ts",
  ];

  for (const file of priorFiles) {
    test(`still generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must still be generated`);
    });
  }
});
