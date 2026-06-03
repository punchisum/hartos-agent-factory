/**
 * Phase 4 Tests
 *
 * Validates generated provider wiring, live-smoke gates, env safety,
 * and provider runbook output without creating provider resources.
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

const providerFiles = [
  "wrangler.toml.example",
  "src/runtime/env.ts",
  "src/runtime/provider-status.ts",
  "src/telegram/sender.ts",
  "src/telegram/register-webhook.ts",
  "src/supabase/live-client.ts",
  "src/supabase/migrations.ts",
  "src/trigger/enqueue.ts",
  "scripts/smoke-live.ts",
  "scripts/register-telegram-webhook.ts",
  "scripts/verify-telegram.ts",
  "scripts/verify-cloudflare-deploy.ts",
  "scripts/verify-trigger.ts",
  "scripts/apply-supabase-migrations.md",
  "scripts/provider-status.ts",
  "docs/PROVIDER_SETUP.md",
  "docs/SUPABASE_RUNBOOK.md",
  "docs/TELEGRAM_RUNBOOK.md",
  "docs/TRIGGER_RUNBOOK.md",
  "docs/CLOUDFLARE_RUNBOOK.md",
  "docs/LIVE_SMOKE.md",
  "tests/provider-status.test.ts",
  "tests/env.test.ts",
  "tests/telegram-sender.test.ts",
  "tests/supabase-live-client.test.ts",
  "tests/live-smoke-script.test.ts",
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
  tempDir = await mkdtemp(path.join(tmpdir(), "hartos-phase4-test-"));
  await scaffold(tempDir, ["agent-factory", "verification-loop"], fixtureConfig);
});

after(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

describe("Phase 4 provider files", () => {
  for (const file of providerFiles) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }

  test("README includes provider setup section", async () => {
    const body = await readFile(path.join(tempDir, "README.md"), "utf8");
    assert.ok(body.includes("Provider setup"));
    assert.ok(body.includes("docs/PROVIDER_SETUP.md"));
  });
});

describe("Phase 4 env safety", () => {
  test(".env.example includes provider placeholders and gates", async () => {
    const body = await readFile(path.join(tempDir, ".env.example"), "utf8");
    for (const expected of [
      "SUPABASE_URL=",
      "SUPABASE_SERVICE_ROLE_KEY=",
      "TELEGRAM_BOT_TOKEN=",
      "TELEGRAM_WEBHOOK_URL=",
      "TELEGRAM_WEBHOOK_SECRET=",
      "TRIGGER_SECRET_KEY=",
      "CLOUDFLARE_WORKER_URL=",
      "ALLOW_LIVE_SMOKE_MUTATION=false",
      "ALLOW_TELEGRAM_TEST_SEND=false",
    ]) {
      assert.ok(body.includes(expected), `.env.example must include ${expected}`);
    }
    assert.ok(!existsSync(path.join(tempDir, ".env")), ".env must not be generated");
  });

  test("provider scripts do not contain obvious real secrets", async () => {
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

describe("Phase 4 smoke gates", () => {
  test("Supabase live mutation requires ALLOW_LIVE_SMOKE_MUTATION", async () => {
    const body = await readFile(path.join(tempDir, "scripts", "smoke-live.ts"), "utf8");
    const supabase = await readFile(path.join(tempDir, "scripts", "smoke-supabase.ts"), "utf8");
    assert.ok(body.includes("ALLOW_LIVE_SMOKE_MUTATION"));
    assert.ok(body.includes("skipped; set ALLOW_LIVE_SMOKE_MUTATION=true"));
    assert.ok(supabase.includes("ALLOW_LIVE_SMOKE_MUTATION"));
  });

  test("Telegram test send requires ALLOW_TELEGRAM_TEST_SEND", async () => {
    const sender = await readFile(path.join(tempDir, "src", "telegram", "sender.ts"), "utf8");
    const verify = await readFile(path.join(tempDir, "scripts", "verify-telegram.ts"), "utf8");
    assert.ok(sender.includes("ALLOW_TELEGRAM_TEST_SEND"));
    assert.ok(sender.includes("TEST_TELEGRAM_CHAT_ID"));
    assert.ok(verify.includes("sendOptionalTestMessage"));
  });

  test("check-env reports status without printing values", async () => {
    const body = await readFile(path.join(tempDir, "scripts", "check-env.ts"), "utf8");
    assert.ok(body.includes("printProviderStatus"));
    assert.ok(body.includes("Values were not printed"));
  });
});

describe("Phase 4 generated package scripts", () => {
  test("package.json includes provider verification scripts", async () => {
    const pkg = JSON.parse(await readFile(path.join(tempDir, "package.json"), "utf8")) as {
      scripts: Record<string, string>;
    };
    for (const script of [
      "check:env",
      "smoke:live",
      "smoke:supabase",
      "provider:status",
      "telegram:register-webhook",
      "verify:telegram",
      "verify:cloudflare",
      "verify:trigger",
    ]) {
      assert.ok(pkg.scripts[script], `package.json must include ${script}`);
    }
  });

  test("wrangler example contains placeholders only", async () => {
    const body = await readFile(path.join(tempDir, "wrangler.toml.example"), "utf8");
    assert.ok(body.includes(`name = "${fixtureConfig.name}"`));
    assert.ok(body.includes("wrangler secret put SUPABASE_SERVICE_ROLE_KEY"));
    assert.equal(body.includes("account_id"), false);
  });
});
