/**
 * Phase 7B Tests
 *
 * Validates that generated repos include:
 * - Real Cloudflare adapter with inject-testable CloudflareOps
 * - cloudflare-local helper with injectable interface
 * - Cloudflare env vars in env examples
 * - All new test files copied
 * - No real secrets in templates
 * - Phase 1-7A behavior preserved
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

const phase7BFiles = [
  "src/provisioning/cloudflare-local.ts",
  "src/provisioning/adapters/cloudflare.ts",
  "tests/cloudflare-adapter.test.ts",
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
  tempDir = await mkdtemp(path.join(tmpdir(), "hartos-phase7b-test-"));
  await scaffold(tempDir, ["agent-factory", "verification-loop"], fixtureConfig);
});

after(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

// ─── Phase 7B files exist ─────────────────────────────────────────────────────

describe("Phase 7B files generated", () => {
  for (const file of phase7BFiles) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

// ─── Cloudflare adapter is real ───────────────────────────────────────────────

describe("Cloudflare adapter is a real implementation", () => {
  test("cloudflare.ts exports CloudflareAdapter", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/cloudflare.ts"),
      "utf8"
    );
    assert.ok(content.includes("export class CloudflareAdapter"));
  });

  test("cloudflare.ts implements async apply()", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/cloudflare.ts"),
      "utf8"
    );
    assert.ok(content.includes("async apply("), "Cloudflare adapter must have apply()");
  });

  test("cloudflare.ts checks ALLOW_CLOUDFLARE_DEPLOY gate", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/cloudflare.ts"),
      "utf8"
    );
    assert.ok(content.includes("ALLOW_CLOUDFLARE_DEPLOY"));
  });

  test("cloudflare.ts checks ALLOW_CLOUDFLARE_SECRET_UPLOAD gate", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/cloudflare.ts"),
      "utf8"
    );
    assert.ok(content.includes("ALLOW_CLOUDFLARE_SECRET_UPLOAD"));
  });

  test("cloudflare.ts returns manual_required for secret upload", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/cloudflare.ts"),
      "utf8"
    );
    assert.ok(content.includes("manual_required"), "Must handle secret upload as manual_required");
  });

  test("cloudflare.ts implements verify_health action", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/cloudflare.ts"),
      "utf8"
    );
    assert.ok(content.includes("verify_health"), "Must implement verify_health step");
  });

  test("cloudflare.ts never logs CLOUDFLARE_API_TOKEN value", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/cloudflare.ts"),
      "utf8"
    );
    assert.ok(!content.includes("console.log(token)"), "Must not log token directly");
    assert.ok(!content.includes("console.log(context.env"), "Must not log env object");
  });

  test("cloudflare.ts accepts injectable CloudflareOps for testing", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/cloudflare.ts"),
      "utf8"
    );
    assert.ok(content.includes("CloudflareOps"), "Must accept injectable CloudflareOps");
  });

  test("cloudflare.ts production steps require productionGateRequired=true", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/cloudflare.ts"),
      "utf8"
    );
    assert.ok(content.includes("productionGateRequired"));
  });
});

// ─── cloudflare-local helper ──────────────────────────────────────────────────

describe("cloudflare-local helper", () => {
  test("cloudflare-local.ts exports CloudflareOps interface", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/cloudflare-local.ts"),
      "utf8"
    );
    assert.ok(content.includes("CloudflareOps"));
  });

  test("cloudflare-local.ts exports realCloudflareOps", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/cloudflare-local.ts"),
      "utf8"
    );
    assert.ok(content.includes("realCloudflareOps"));
  });

  test("cloudflare-local.ts exports createMockCloudflareOps for testing", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/cloudflare-local.ts"),
      "utf8"
    );
    assert.ok(content.includes("createMockCloudflareOps"));
  });

  test("cloudflare-local.ts uses spawnSync (not shell injection)", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/cloudflare-local.ts"),
      "utf8"
    );
    assert.ok(content.includes("spawnSync"), "Must use spawnSync for wrangler commands");
  });

  test("cloudflare-local.ts sanitizes CLI output", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/cloudflare-local.ts"),
      "utf8"
    );
    assert.ok(
      content.includes("sanitize") || content.includes("REDACTED"),
      "Must sanitize wrangler output to remove potential secrets"
    );
  });
});

// ─── Env examples include Phase 7B vars ──────────────────────────────────────

describe("env examples include Phase 7B vars", () => {
  test(".env.example includes CLOUDFLARE_API_TOKEN", async () => {
    const content = await readFile(path.join(tempDir, ".env.example"), "utf8");
    assert.ok(content.includes("CLOUDFLARE_API_TOKEN="));
  });

  test(".env.example includes CLOUDFLARE_ACCOUNT_ID", async () => {
    const content = await readFile(path.join(tempDir, ".env.example"), "utf8");
    assert.ok(content.includes("CLOUDFLARE_ACCOUNT_ID="));
  });

  test(".env.example includes CLOUDFLARE_WORKER_NAME", async () => {
    const content = await readFile(path.join(tempDir, ".env.example"), "utf8");
    assert.ok(content.includes("CLOUDFLARE_WORKER_NAME="));
  });

  test(".env.example includes ALLOW_CLOUDFLARE_SECRET_UPLOAD=false", async () => {
    const content = await readFile(path.join(tempDir, ".env.example"), "utf8");
    assert.ok(content.includes("ALLOW_CLOUDFLARE_SECRET_UPLOAD=false"));
  });

  test(".env.staging.example includes Phase 7B Cloudflare vars", async () => {
    const content = await readFile(path.join(tempDir, ".env.staging.example"), "utf8");
    assert.ok(content.includes("CLOUDFLARE_API_TOKEN="));
    assert.ok(content.includes("ALLOW_CLOUDFLARE_SECRET_UPLOAD=false"));
  });
});

// ─── Package.json includes 7B test files ─────────────────────────────────────

describe("package.json includes Phase 7B test files", () => {
  test("test script includes cloudflare-adapter.test.js", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    assert.ok(content.includes("cloudflare-adapter.test.js"));
  });

  test("provision scripts still present", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    const pkg = JSON.parse(content) as { scripts: Record<string, string> };
    assert.ok(pkg.scripts["provision:plan"]);
    assert.ok(pkg.scripts["provision:auto"]);
    assert.ok(pkg.scripts["provision:verify"]);
  });
});

// ─── No secrets in generated Phase 7B files ──────────────────────────────────

describe("No real secrets in generated Phase 7B files", () => {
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

// ─── Phase 7A files still present (regression) ───────────────────────────────

describe("Phase 7A files still present (regression)", () => {
  const phase7AFiles = [
    "src/provisioning/git-local.ts",
    "src/provisioning/adapters/github.ts",
    "src/provisioning/adapters/openai.ts",
    "tests/github-adapter.test.ts",
    "tests/openai-adapter.test.ts",
  ];

  for (const file of phase7AFiles) {
    test(`still generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must still be generated`);
    });
  }
});
