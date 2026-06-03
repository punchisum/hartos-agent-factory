/**
 * Phase 10 Tests
 *
 * Validates that generated repos include:
 * - Bootstrap source files and scripts
 * - Bootstrap test files and docs
 * - Phase 10 env vars in env.example
 * - Production smoke improved wording
 * - Target overwrite guard in scaffold
 * - No real secrets in templates
 * - Phase 1-9 behavior preserved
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

const phase10SrcFiles = [
  "src/bootstrap/types.ts",
  "src/bootstrap/bootstrap-check.ts",
  "src/bootstrap/bootstrap-plan.ts",
  "src/bootstrap/bootstrap-engine.ts",
  "src/bootstrap/bootstrap-report.ts",
  "src/bootstrap/provider-scope-check.ts",
  "src/bootstrap/secret-destinations.ts",
];

const phase10Scripts = [
  "scripts/bootstrap-check.ts",
  "scripts/bootstrap-plan.ts",
  "scripts/bootstrap-auto.ts",
  "scripts/bootstrap-verify.ts",
];

const phase10Tests = [
  "tests/bootstrap-check.test.ts",
  "tests/bootstrap-plan.test.ts",
  "tests/bootstrap-engine.test.ts",
  "tests/bootstrap-report.test.ts",
  "tests/secret-destinations.test.ts",
];

const phase10Docs = [
  "docs/BOOTSTRAP_PROVISIONING.md",
  "docs/CREDENTIAL_AUTOMATION.md",
  "docs/SECRET_DESTINATIONS.md",
  "docs/PHASE10_BOOTSTRAP.md",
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
  tempDir = await mkdtemp(path.join(tmpdir(), "hartos-phase10-test-"));
  await scaffold(tempDir, ["agent-factory", "verification-loop"], fixtureConfig);
});

after(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

// ─── Phase 10 files ───────────────────────────────────────────────────────────

describe("Phase 10 bootstrap source files generated", () => {
  for (const file of phase10SrcFiles) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

describe("Phase 10 bootstrap scripts generated", () => {
  for (const file of phase10Scripts) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

describe("Phase 10 bootstrap test files generated", () => {
  for (const file of phase10Tests) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

describe("Phase 10 bootstrap docs generated", () => {
  for (const file of phase10Docs) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

// ─── Package.json bootstrap scripts ──────────────────────────────────────────

describe("package.json includes Phase 10 bootstrap scripts", () => {
  const bootstrapScripts = ["bootstrap:check", "bootstrap:plan", "bootstrap:auto", "bootstrap:verify"];

  test("all bootstrap scripts in package.json", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    const pkg = JSON.parse(content) as { scripts: Record<string, string> };
    for (const script of bootstrapScripts) {
      assert.ok(pkg.scripts[script], `"${script}" must be in package.json`);
    }
  });

  test("test script includes Phase 10 test files", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    assert.ok(content.includes("bootstrap-check.test.js"));
    assert.ok(content.includes("bootstrap-engine.test.js"));
    assert.ok(content.includes("secret-destinations.test.js"));
  });

  test("Phase 9 scripts still present", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    const pkg = JSON.parse(content) as { scripts: Record<string, string> };
    assert.ok(pkg.scripts["promote:production"]);
    assert.ok(pkg.scripts["production:check"]);
    assert.ok(pkg.scripts["observability:check"]);
  });
});

// ─── Bootstrap engine is gated ────────────────────────────────────────────────

describe("bootstrap engine is gated", () => {
  test("bootstrap-auto.ts checks ALLOW_BOOTSTRAP_PROVISION", async () => {
    const content = await readFile(path.join(tempDir, "scripts/bootstrap-auto.ts"), "utf8");
    assert.ok(content.includes("ALLOW_BOOTSTRAP_PROVISION"));
  });

  test("bootstrap-auto.ts checks CONFIRM_BOOTSTRAP_PROVISION", async () => {
    const content = await readFile(path.join(tempDir, "scripts/bootstrap-auto.ts"), "utf8");
    assert.ok(content.includes("CONFIRM_BOOTSTRAP_PROVISION"));
  });

  test("bootstrap engine checks both gates", async () => {
    const content = await readFile(path.join(tempDir, "src/bootstrap/bootstrap-engine.ts"), "utf8");
    assert.ok(content.includes("ALLOW_BOOTSTRAP_PROVISION"));
    assert.ok(content.includes("CONFIRM_BOOTSTRAP_PROVISION"));
  });
});

// ─── Provider bootstrap targets ───────────────────────────────────────────────

describe("provider bootstrap — manual_required for unsafe operations", () => {
  test("Cloudflare secrets are manual_required", async () => {
    const content = await readFile(path.join(tempDir, "src/bootstrap/bootstrap-check.ts"), "utf8");
    assert.ok(content.includes("manual_required") || content.includes("cloudflare:secrets"));
  });

  test("Trigger deploy is manual_required", async () => {
    const content = await readFile(path.join(tempDir, "src/bootstrap/bootstrap-check.ts"), "utf8");
    assert.ok(content.includes("trigger:deploy") || content.includes("manual_required"));
  });

  test("secret-destinations includes wrangler commands", async () => {
    const content = await readFile(path.join(tempDir, "src/bootstrap/secret-destinations.ts"), "utf8");
    assert.ok(content.includes("wrangler secret put"));
  });
});

// ─── Production smoke wording fix ────────────────────────────────────────────

describe("production smoke has improved wording", () => {
  test("production-smoke.ts uses DEGRADED_SAFE when providers missing", async () => {
    const content = await readFile(path.join(tempDir, "scripts/production-smoke.ts"), "utf8");
    assert.ok(content.includes("DEGRADED_SAFE"), "Must use DEGRADED_SAFE for partial smoke");
  });

  test("production-smoke.ts uses SKIPPED_NO_ENV when nothing configured", async () => {
    const content = await readFile(path.join(tempDir, "scripts/production-smoke.ts"), "utf8");
    assert.ok(content.includes("SKIPPED_NO_ENV"), "Must use SKIPPED_NO_ENV when no env vars");
  });

  test("production-smoke.ts uses FAILED for health check failures", async () => {
    const content = await readFile(path.join(tempDir, "scripts/production-smoke.ts"), "utf8");
    assert.ok(content.includes("FAILED"), "Must use FAILED for actual health failures");
  });
});

// ─── Target overwrite guard ───────────────────────────────────────────────────

describe("target overwrite guard", () => {
  test("scaffold throws on non-empty target without --force", async () => {
    const nonEmptyDir = await mkdtemp(path.join(tmpdir(), "hartos-overwrite-test-"));
    try {
      // Add a file to make it non-empty
      const { writeFile } = await import("node:fs/promises");
      await writeFile(path.join(nonEmptyDir, "existing-file.txt"), "existing content", "utf8");

      await assert.rejects(
        () => scaffold(nonEmptyDir, ["agent-factory"], fixtureConfig, false),
        /not empty|--force/,
        "Should reject non-empty directory without --force"
      );
    } finally {
      await rm(nonEmptyDir, { recursive: true, force: true });
    }
  });

  test("scaffold succeeds with --force on non-empty target", async () => {
    const nonEmptyDir = await mkdtemp(path.join(tmpdir(), "hartos-force-test-"));
    try {
      const { writeFile } = await import("node:fs/promises");
      await writeFile(path.join(nonEmptyDir, "existing-file.txt"), "existing content", "utf8");

      await assert.doesNotReject(
        () => scaffold(nonEmptyDir, ["agent-factory"], fixtureConfig, true),
        "Should succeed with --force"
      );
    } finally {
      await rm(nonEmptyDir, { recursive: true, force: true });
    }
  });
});

// ─── Env example includes Phase 10 vars ──────────────────────────────────────

describe("env.example includes Phase 10 bootstrap vars", () => {
  test("includes ALLOW_BOOTSTRAP_PROVISION=false", async () => {
    const content = await readFile(path.join(tempDir, ".env.example"), "utf8");
    assert.ok(content.includes("ALLOW_BOOTSTRAP_PROVISION=false"));
  });

  test("includes ALLOW_LAUNCH_NOTIFICATIONS=false", async () => {
    const content = await readFile(path.join(tempDir, ".env.example"), "utf8");
    assert.ok(content.includes("ALLOW_LAUNCH_NOTIFICATIONS=false"));
  });
});

// ─── No secrets in Phase 10 files ────────────────────────────────────────────

describe("No real secrets in generated Phase 10 files", () => {
  test("generated files contain no secret-looking values", async () => {
    const files = await walk(tempDir);
    const ignorePatterns = [".git", "node_modules", "dist"];
    const textExtensions = [".ts", ".js", ".json", ".md", ".toml", ".example", ".sql", ".yaml", ".yml"];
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

// ─── Phase 9 regression ──────────────────────────────────────────────────────

describe("Phase 9 files still present (regression)", () => {
  const phase9Files = [
    "src/launch/promotion.ts",
    "src/launch/production-launch.ts",
    "src/launch/observability-check.ts",
    "scripts/promote-production.ts",
    "scripts/production-check.ts",
  ];

  for (const file of phase9Files) {
    test(`still generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must still be generated`);
    });
  }
});
