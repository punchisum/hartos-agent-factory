/**
 * Phase 5 Tests
 *
 * Validates that generated repos include Phase 5 staging/production
 * deployment scaffolding: gated scripts, env profiles, migration runner,
 * deployment report, promotion workflow, and no real secrets.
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

const phase5Scripts = [
  "scripts/plan-supabase-migrations.ts",
  "scripts/apply-supabase-migrations.ts",
  "scripts/deploy-cloudflare.ts",
  "scripts/run-staging-smoke.ts",
  "scripts/run-production-smoke.ts",
  "scripts/promote.ts",
  "scripts/release-report.ts",
  "scripts/rollback-plan.ts",
  "scripts/check-deployment-readiness.ts",
];

const phase5Src = [
  "src/supabase/migration-runner.ts",
  "src/runtime/deployment-report.ts",
];

const phase5Tests = [
  "tests/migration-runner.test.ts",
  "tests/deployment-readiness.test.ts",
  "tests/release-report.test.ts",
  "tests/promotion-workflow.test.ts",
  "tests/rollback-plan.test.ts",
];

const phase5Docs = [
  "docs/STAGING_DEPLOYMENT.md",
  "docs/PRODUCTION_PROMOTION.md",
  "docs/ROLLBACK.md",
  "docs/RELEASE_CHECKLIST.md",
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
    if (entry.isDirectory()) {
      files.push(...await walk(fullPath));
    } else {
      files.push(fullPath);
    }
  }
  return files;
}

let tempDir: string;

before(async () => {
  tempDir = await mkdtemp(path.join(tmpdir(), "hartos-phase5-test-"));
  await scaffold(tempDir, ["agent-factory", "verification-loop"], fixtureConfig);
});

after(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

// ─── Phase 5 deployment scripts ───────────────────────────────────────────────

describe("Phase 5 deployment scripts generated", () => {
  for (const file of phase5Scripts) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

// ─── Phase 5 source files ────────────────────────────────────────────────────

describe("Phase 5 source files generated", () => {
  for (const file of phase5Src) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

// ─── Phase 5 tests ───────────────────────────────────────────────────────────

describe("Phase 5 test files generated", () => {
  for (const file of phase5Tests) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

// ─── Phase 5 docs ────────────────────────────────────────────────────────────

describe("Phase 5 docs generated", () => {
  for (const file of phase5Docs) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

// ─── Env profile examples ────────────────────────────────────────────────────

describe("Phase 5 env profile examples", () => {
  test("generates .env.staging.example", () => {
    assert.ok(existsSync(path.join(tempDir, ".env.staging.example")));
  });

  test("generates .env.production.example", () => {
    assert.ok(existsSync(path.join(tempDir, ".env.production.example")));
  });

  test(".env.staging.example has APP_ENV=staging", async () => {
    const content = await readFile(path.join(tempDir, ".env.staging.example"), "utf8");
    assert.ok(content.includes("APP_ENV=staging"));
  });

  test(".env.production.example has APP_ENV=production", async () => {
    const content = await readFile(path.join(tempDir, ".env.production.example"), "utf8");
    assert.ok(content.includes("APP_ENV=production"));
  });

  test(".env.staging.example has deployment gates set to false", async () => {
    const content = await readFile(path.join(tempDir, ".env.staging.example"), "utf8");
    assert.ok(content.includes("ALLOW_CLOUDFLARE_DEPLOY=false"));
    assert.ok(content.includes("ALLOW_SUPABASE_MIGRATION_APPLY=false"));
  });

  test(".env.production.example has CONFIRM_PRODUCTION_DEPLOY=false", async () => {
    const content = await readFile(path.join(tempDir, ".env.production.example"), "utf8");
    assert.ok(content.includes("CONFIRM_PRODUCTION_DEPLOY=false"));
  });
});

// ─── Gate enforcement in generated scripts ───────────────────────────────────

describe("Deployment scripts are gated", () => {
  test("apply-supabase-migrations.ts requires ALLOW_SUPABASE_MIGRATION_APPLY", async () => {
    const content = await readFile(
      path.join(tempDir, "scripts/apply-supabase-migrations.ts"),
      "utf8"
    );
    assert.ok(content.includes("ALLOW_SUPABASE_MIGRATION_APPLY"), "Migration apply must check gate");
    assert.ok(content.includes("CONFIRM_PRODUCTION_DEPLOY"), "Migration apply must check production gate");
  });

  test("deploy-cloudflare.ts requires ALLOW_CLOUDFLARE_DEPLOY", async () => {
    const content = await readFile(
      path.join(tempDir, "scripts/deploy-cloudflare.ts"),
      "utf8"
    );
    assert.ok(content.includes("ALLOW_CLOUDFLARE_DEPLOY"), "CF deploy must check gate");
    assert.ok(content.includes("CONFIRM_PRODUCTION_DEPLOY"), "CF deploy must check production gate");
  });

  test("register-telegram-webhook.ts requires ALLOW_TELEGRAM_WEBHOOK_REGISTER", async () => {
    const content = await readFile(
      path.join(tempDir, "scripts/register-telegram-webhook.ts"),
      "utf8"
    );
    assert.ok(
      content.includes("ALLOW_TELEGRAM_WEBHOOK_REGISTER"),
      "Webhook register must check gate"
    );
    assert.ok(content.includes("CONFIRM_PRODUCTION_DEPLOY"), "Webhook register must check production gate");
  });

  test("promote.ts checks all four gates", async () => {
    const content = await readFile(path.join(tempDir, "scripts/promote.ts"), "utf8");
    assert.ok(content.includes("CONFIRM_PRODUCTION_DEPLOY"), "promote must check production gate");
    assert.ok(content.includes("ALLOW_CLOUDFLARE_DEPLOY"), "promote must check CF gate");
    assert.ok(content.includes("ALLOW_SUPABASE_MIGRATION_APPLY"), "promote must check migration gate");
    assert.ok(content.includes("ALLOW_TELEGRAM_WEBHOOK_REGISTER"), "promote must check webhook gate");
  });
});

// ─── Package.json Phase 5 scripts ────────────────────────────────────────────

describe("package.json includes Phase 5 scripts", () => {
  const expectedScripts = [
    "migrations:plan",
    "migrations:apply",
    "deploy:staging",
    "deploy:production",
    "promote:production",
    "smoke:staging",
    "smoke:production",
    "release:report",
    "rollback:plan",
    "deployment:check",
  ];

  test("package.json contains all Phase 5 scripts", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    const pkg = JSON.parse(content) as { scripts: Record<string, string> };
    for (const script of expectedScripts) {
      assert.ok(
        pkg.scripts[script],
        `package.json must include "${script}" script`
      );
    }
  });

  test("existing Phase 3-4 scripts are preserved", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    const pkg = JSON.parse(content) as { scripts: Record<string, string> };
    const preserved = ["typecheck", "test", "verify", "smoke:local", "check:env", "provider:status"];
    for (const script of preserved) {
      assert.ok(pkg.scripts[script], `package.json must still include "${script}" script`);
    }
  });
});

// ─── Migration runner content ─────────────────────────────────────────────────

describe("migration-runner.ts contract content", () => {
  test("planMigrations is exported", async () => {
    const content = await readFile(path.join(tempDir, "src/supabase/migration-runner.ts"), "utf8");
    assert.ok(content.includes("export async function planMigrations"));
  });

  test("validateMigrationFiles is exported", async () => {
    const content = await readFile(path.join(tempDir, "src/supabase/migration-runner.ts"), "utf8");
    assert.ok(content.includes("export function validateMigrationFiles"));
  });

  test("duplicate timestamp detection is present", async () => {
    const content = await readFile(path.join(tempDir, "src/supabase/migration-runner.ts"), "utf8");
    assert.ok(content.includes("Duplicate"), "migration-runner must detect duplicate timestamps");
  });
});

// ─── Deployment report contract ───────────────────────────────────────────────

describe("deployment-report.ts contract content", () => {
  test("assertNoSecrets is exported", async () => {
    const content = await readFile(
      path.join(tempDir, "src/runtime/deployment-report.ts"),
      "utf8"
    );
    assert.ok(content.includes("export function assertNoSecrets"));
  });

  test("formatDeploymentReport is exported", async () => {
    const content = await readFile(
      path.join(tempDir, "src/runtime/deployment-report.ts"),
      "utf8"
    );
    assert.ok(content.includes("export function formatDeploymentReport"));
  });
});

// ─── Secret safety in generated files ────────────────────────────────────────

describe("No real secrets in generated Phase 5 files", () => {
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

    assert.deepEqual(secretFiles, [], `Secret-looking values found in: ${secretFiles.join(", ")}`);
  });
});

// ─── .gitignore covers sensitive files ───────────────────────────────────────

describe("Generated .gitignore covers Phase 5 sensitive files", () => {
  test(".gitignore covers .env.staging.local", async () => {
    const content = await readFile(path.join(tempDir, ".gitignore"), "utf8");
    assert.ok(
      content.includes(".env.staging.local") || content.includes(".env.*.local"),
      ".gitignore must cover .env.staging.local"
    );
  });

  test(".gitignore covers .env.production.local", async () => {
    const content = await readFile(path.join(tempDir, ".gitignore"), "utf8");
    assert.ok(
      content.includes(".env.production.local") || content.includes(".env.*.local"),
      ".gitignore must cover .env.production.local"
    );
  });

  test(".gitignore covers .migration-ledger.json", async () => {
    const content = await readFile(path.join(tempDir, ".gitignore"), "utf8");
    assert.ok(content.includes(".migration-ledger.json"), ".gitignore must cover migration ledger");
  });

  test(".gitignore covers wrangler.toml (real config, not example)", async () => {
    const content = await readFile(path.join(tempDir, ".gitignore"), "utf8");
    assert.ok(content.includes("wrangler.toml"), ".gitignore must cover wrangler.toml");
  });
});
