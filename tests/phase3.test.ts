/**
 * Phase 3 Tests
 *
 * Validates that generated repos now include a minimal production-shaped
 * runtime skeleton without creating real provider resources or secrets.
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

const requiredGeneratedFiles = [
  "package.json",
  "tsconfig.json",
  "src/index.ts",
  "src/runtime/cloudflare-worker.ts",
  "src/runtime/http-server.ts",
  "src/telegram/parser.ts",
  "src/telegram/router.ts",
  "src/telegram/webhook.ts",
  "src/trigger/jobs.ts",
  "src/trigger/tasks/example-command.ts",
  "src/supabase/client.ts",
  "src/lib/debug.ts",
  "src/lib/action-tokens.ts",
  "src/lib/idempotency.ts",
  "src/lib/identifiers.ts",
  "src/shared/types.ts",
  "scripts/check-env.ts",
  "scripts/smoke-local.ts",
  "scripts/smoke-supabase.ts",
  "scripts/verify-generated.ts",
  "tests/runtime.test.ts",
  "tests/telegram-router.test.ts",
  "tests/action-tokens.test.ts",
  "tests/debug-events.test.ts",
  "docs/RUNTIME.md",
  "docs/DEPLOYMENT.md",
  "docs/HANDOVER.md",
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
  tempDir = await mkdtemp(path.join(tmpdir(), "hartos-phase3-test-"));
  await scaffold(tempDir, ["agent-factory", "verification-loop"], fixtureConfig);
});

after(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

describe("runtime skeleton files", () => {
  for (const file of requiredGeneratedFiles) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }

  test("generated commands are rendered into shared types", async () => {
    const body = await readFile(path.join(tempDir, "src", "shared", "types.ts"), "utf8");
    assert.ok(body.includes('"analyse"'), "generated command list must include analyse");
    assert.ok(body.includes('"apply"'), "generated command list must include apply");
    assert.equal(body.includes("__COMMANDS_JSON__"), false, "command placeholder must be rendered");
  });
});

describe("runtime package and TypeScript config", () => {
  test("package.json has coherent scripts and placeholder-free name", async () => {
    const packageJson = JSON.parse(await readFile(path.join(tempDir, "package.json"), "utf8")) as {
      name: string;
      scripts: Record<string, string>;
    };
    assert.equal(packageJson.name, fixtureConfig.name);
    assert.ok(packageJson.scripts.typecheck);
    assert.ok(packageJson.scripts.test);
    assert.ok(packageJson.scripts["smoke:local"]);
    assert.equal(JSON.stringify(packageJson).includes("__AGENT_NAME__"), false);
  });

  test("tsconfig includes generated runtime, scripts, and tests", async () => {
    const body = await readFile(path.join(tempDir, "tsconfig.json"), "utf8");
    assert.ok(body.includes('"src/**/*.ts"'));
    assert.ok(body.includes('"scripts/**/*.ts"'));
    assert.ok(body.includes('"tests/**/*.ts"'));
  });
});

describe("Supabase base migrations", () => {
  test("generates core, debug, and action token migrations", () => {
    for (const migration of ["000001_core.sql", "000002_debug_events.sql", "000003_action_tokens.sql"]) {
      assert.ok(existsSync(path.join(tempDir, "supabase", "migrations", migration)));
    }
  });

  test("debug_events migration has required outcome check", async () => {
    const body = await readFile(path.join(tempDir, "supabase", "migrations", "000002_debug_events.sql"), "utf8");
    assert.ok(body.includes("debug_events"));
    assert.ok(body.includes("'ok','error','degraded','skipped'"));
  });

  test("action_tokens migration keeps Telegram IDs as text and token short", async () => {
    const body = await readFile(path.join(tempDir, "supabase", "migrations", "000003_action_tokens.sql"), "utf8");
    assert.ok(body.includes("telegram_chat_id text not null"));
    assert.ok(body.includes("telegram_user_id text not null"));
    assert.ok(body.includes("char_length(tok) <= 20"));
  });
});

describe("runtime safety requirements", () => {
  test("Telegram runtime has auth, callback token, and 64-byte checks", async () => {
    const parser = await readFile(path.join(tempDir, "src", "telegram", "parser.ts"), "utf8");
    const router = await readFile(path.join(tempDir, "src", "telegram", "router.ts"), "utf8");
    const tokens = await readFile(path.join(tempDir, "src", "lib", "action-tokens.ts"), "utf8");

    assert.ok(parser.includes("TELEGRAM_ALLOWED_USER_IDS"));
    assert.ok(parser.includes("TELEGRAM_ALLOWED_CHAT_IDS"));
    assert.ok(router.includes("callback_token_validation"));
    assert.ok(tokens.includes("64 bytes"));
  });

  test("debug runtime redacts token-like metadata", async () => {
    const body = await readFile(path.join(tempDir, "src", "lib", "debug.ts"), "utf8");
    assert.ok(body.includes("sanitizeMetadata"));
    assert.ok(body.includes("[REDACTED]"));
    assert.ok(body.includes("ENABLE_DEBUG_EVENTS"));
  });

  test(".env.example has empty placeholders and .env is not created", async () => {
    const body = await readFile(path.join(tempDir, ".env.example"), "utf8");
    for (const name of [
      "SUPABASE_URL=",
      "SUPABASE_SERVICE_ROLE_KEY=",
      "TELEGRAM_BOT_TOKEN=",
      "TELEGRAM_WEBHOOK_SECRET=",
      "TELEGRAM_ALLOWED_USER_IDS=",
      "TELEGRAM_ALLOWED_CHAT_IDS=",
      "OPENAI_API_KEY=",
      "DEBUG_CHANNEL_ID=",
      "ENABLE_DEBUG_EVENTS=true",
    ]) {
      assert.ok(body.includes(name), `.env.example must include ${name}`);
    }
    assert.ok(!existsSync(path.join(tempDir, ".env")), ".env must not be generated");
  });

  test("generated files do not contain obvious secret patterns", async () => {
    const secretPatterns = [
      /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/,
      /sk-[A-Za-z0-9_-]{20,}/,
      /gh[pousr]_[A-Za-z0-9_]{20,}/,
      /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/,
    ];
    for (const file of await walk(tempDir)) {
      const body = await readFile(file, "utf8");
      for (const pattern of secretPatterns) {
        assert.equal(pattern.test(body), false, `Secret-looking value found in ${file}`);
      }
    }
  });
});
