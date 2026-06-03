/**
 * Phase 7 (7A) Tests
 *
 * Validates that generated repos include:
 * - Real GitHub adapter with mocked-testable fetch injection
 * - Real OpenAI verification adapter
 * - git-local helper with injectable interface
 * - GitHub and OpenAI env vars in env examples
 * - All new test files copied
 * - No real secrets in templates
 * - Phase 1-6 behavior preserved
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

const phase7AFiles = [
  "src/provisioning/git-local.ts",
  "src/provisioning/adapters/github.ts",
  "src/provisioning/adapters/openai.ts",
  "tests/github-adapter.test.ts",
  "tests/openai-adapter.test.ts",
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
  tempDir = await mkdtemp(path.join(tmpdir(), "hartos-phase7-test-"));
  await scaffold(tempDir, ["agent-factory", "verification-loop"], fixtureConfig);
});

after(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

// ─── Phase 7A files exist ─────────────────────────────────────────────────────

describe("Phase 7A files generated", () => {
  for (const file of phase7AFiles) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

// ─── GitHub adapter is real (has apply()) ─────────────────────────────────────

describe("GitHub adapter is a real implementation", () => {
  test("github.ts exports GitHubAdapter", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/github.ts"),
      "utf8"
    );
    assert.ok(content.includes("export class GitHubAdapter"));
  });

  test("github.ts implements async apply()", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/github.ts"),
      "utf8"
    );
    assert.ok(content.includes("async apply("), "GitHub adapter must have apply()");
  });

  test("github.ts checks ALLOW_GITHUB_PROVISION gate", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/github.ts"),
      "utf8"
    );
    assert.ok(content.includes("ALLOW_GITHUB_PROVISION"));
  });

  test("github.ts checks ALLOW_GITHUB_PUSH gate for push", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/github.ts"),
      "utf8"
    );
    assert.ok(content.includes("ALLOW_GITHUB_PUSH"));
  });

  test("github.ts handles already_exists status", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/github.ts"),
      "utf8"
    );
    assert.ok(content.includes("already_exists"), "Must handle idempotent already_exists");
  });

  test("github.ts never logs GITHUB_TOKEN value", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/github.ts"),
      "utf8"
    );
    // Should have safety comment but never console.log(token)
    assert.ok(
      !content.includes("console.log(token)"),
      "Must not log token directly"
    );
    assert.ok(
      !content.includes("console.log(context.env"),
      "Must not log env object"
    );
  });

  test("github.ts accepts injectable fetch for testing", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/github.ts"),
      "utf8"
    );
    assert.ok(
      content.includes("fetchImpl"),
      "GitHub adapter must accept injectable fetch"
    );
  });

  test("github.ts production steps require productionGateRequired=true", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/github.ts"),
      "utf8"
    );
    assert.ok(
      content.includes("productionGateRequired"),
      "GitHub adapter must set productionGateRequired for production steps"
    );
  });
});

// ─── OpenAI adapter is real ───────────────────────────────────────────────────

describe("OpenAI adapter is a real implementation", () => {
  test("openai.ts exports OpenAIAdapter", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/openai.ts"),
      "utf8"
    );
    assert.ok(content.includes("export class OpenAIAdapter"));
  });

  test("openai.ts makes API call when gate is open", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/openai.ts"),
      "utf8"
    );
    assert.ok(
      content.includes("ALLOW_OPENAI_VERIFY"),
      "OpenAI adapter must check ALLOW_OPENAI_VERIFY gate"
    );
    assert.ok(
      content.includes("fetchImpl") || content.includes("/v1/models"),
      "OpenAI adapter must call the API when gate is open"
    );
  });

  test("openai.ts never logs API key", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/openai.ts"),
      "utf8"
    );
    assert.ok(!content.includes("console.log(apiKey)"), "Must not log API key");
    assert.ok(!content.includes("console.log(context.env"), "Must not log env object");
  });

  test("openai.ts does not send prompt or repo content", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/adapters/openai.ts"),
      "utf8"
    );
    // Should not have /v1/chat/completions or /v1/completions
    assert.ok(
      !content.includes("/v1/chat/completions"),
      "OpenAI verify must not use completions endpoint"
    );
    assert.ok(
      !content.includes("/v1/completions"),
      "OpenAI verify must not use completions endpoint"
    );
  });
});

// ─── git-local helper ────────────────────────────────────────────────────────

describe("git-local helper", () => {
  test("git-local.ts exports GitLocalOps interface", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/git-local.ts"),
      "utf8"
    );
    assert.ok(content.includes("GitLocalOps"));
  });

  test("git-local.ts exports realGitOps", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/git-local.ts"),
      "utf8"
    );
    assert.ok(content.includes("realGitOps"));
  });

  test("git-local.ts exports createMockGitOps for testing", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/git-local.ts"),
      "utf8"
    );
    assert.ok(content.includes("createMockGitOps"));
  });

  test("git-local.ts uses spawnSync (not shell injection)", async () => {
    const content = await readFile(
      path.join(tempDir, "src/provisioning/git-local.ts"),
      "utf8"
    );
    assert.ok(content.includes("spawnSync"), "Must use spawnSync for git commands");
  });
});

// ─── Env examples include Phase 7A vars ──────────────────────────────────────

describe("env examples include Phase 7A vars", () => {
  test(".env.example includes GITHUB_TOKEN", async () => {
    const content = await readFile(path.join(tempDir, ".env.example"), "utf8");
    assert.ok(content.includes("GITHUB_TOKEN="));
  });

  test(".env.example includes GITHUB_OWNER", async () => {
    const content = await readFile(path.join(tempDir, ".env.example"), "utf8");
    assert.ok(content.includes("GITHUB_OWNER="));
  });

  test(".env.example includes GITHUB_REPO_NAME", async () => {
    const content = await readFile(path.join(tempDir, ".env.example"), "utf8");
    assert.ok(content.includes("GITHUB_REPO_NAME="));
  });

  test(".env.example includes ALLOW_GITHUB_PUSH=false", async () => {
    const content = await readFile(path.join(tempDir, ".env.example"), "utf8");
    assert.ok(content.includes("ALLOW_GITHUB_PUSH=false"));
  });

  test(".env.example includes OPENAI_MODEL", async () => {
    const content = await readFile(path.join(tempDir, ".env.example"), "utf8");
    assert.ok(content.includes("OPENAI_MODEL="));
  });

  test(".env.staging.example includes Phase 7A vars", async () => {
    const content = await readFile(path.join(tempDir, ".env.staging.example"), "utf8");
    assert.ok(content.includes("GITHUB_OWNER="));
    assert.ok(content.includes("ALLOW_GITHUB_PUSH=false"));
    assert.ok(content.includes("OPENAI_MODEL="));
  });
});

// ─── Package.json includes 7A test files ─────────────────────────────────────

describe("package.json includes Phase 7A test files", () => {
  test("test script includes github-adapter.test.js", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    assert.ok(content.includes("github-adapter.test.js"));
  });

  test("test script includes openai-adapter.test.js", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    assert.ok(content.includes("openai-adapter.test.js"));
  });

  test("provision:plan and provision:auto scripts still present", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    const pkg = JSON.parse(content) as { scripts: Record<string, string> };
    assert.ok(pkg.scripts["provision:plan"]);
    assert.ok(pkg.scripts["provision:auto"]);
  });
});

// ─── No secrets in generated Phase 7A files ──────────────────────────────────

describe("No real secrets in generated Phase 7A files", () => {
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

// ─── Phase 1-6 tests still pass (regression check) ───────────────────────────

describe("Phase 6 provisioning files still present (regression)", () => {
  const phase6Files = [
    "src/provisioning/types.ts",
    "src/provisioning/gates.ts",
    "src/provisioning/engine.ts",
    "src/provisioning/adapters/mock.ts",
    "tests/provisioning-plan.test.ts",
    "tests/provisioning-gates.test.ts",
  ];

  for (const file of phase6Files) {
    test(`still generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must still be generated`);
    });
  }
});
