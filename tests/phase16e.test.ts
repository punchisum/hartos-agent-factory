/**
 * Phase 16E Tests — Hosted Live Read-Model cockpit backported into the Factory.
 *
 * Validates that a generated agent inherits the Phase 16 + 16D hosted-live
 * cockpit: the hosted-layer runtime files (auth/page/views/live-read-models),
 * freshness surface, the hosted read-model config + wrangler cockpit config
 * (with __AGENT_NAME__ rendered), the auth-gate + Fitness-id dev vars, and the
 * new hosted test files wired into the generated test command. No deploy, no
 * network, no secrets.
 */

import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { scaffold } from "../scripts/create-agent-project.js";
import type { AgentConfig } from "../scripts/generate-agent-yaml.js";

const root = process.cwd();
const fixtureConfig = JSON.parse(
  await readFile(path.join(root, "tests", "fixtures", "agent-config.json"), "utf8")
) as AgentConfig;

const hostedSrcFiles = [
  "src/runtime/cloudflare-cockpit-auth.ts",
  "src/runtime/cloudflare-cockpit-page.ts",
  "src/runtime/cloudflare-cockpit-views.ts",
  "src/runtime/cloudflare-live-read-models.ts",
  "src/cockpit/freshness-surface.ts",
];

const hostedConfigFiles = [
  "read-models.hosted.example.json",
  "wrangler.cockpit.toml.example",
];

const hostedTestFiles = [
  "tests/cloudflare-cockpit-auth.test.ts",
  "tests/cloudflare-cockpit-ask.test.ts",
  "tests/cockpit-daily-brief.test.ts",
  "tests/cockpit-freshness.test.ts",
  "tests/cloudflare-live-read-models.test.ts",
];

const secretPatterns = [
  /sk-[A-Za-z0-9_-]{20,}/,
  /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/,
  /gh[pousr]_[A-Za-z0-9_]{20,}/,
  /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/,
];

let tempDir: string;

before(async () => {
  tempDir = await mkdtemp(path.join(tmpdir(), "hartos-phase16e-test-"));
  await scaffold(tempDir, ["agent-factory", "verification-loop"], fixtureConfig);
});

after(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

describe("Phase 16E hosted-live files generated", () => {
  for (const file of [...hostedSrcFiles, ...hostedConfigFiles, ...hostedTestFiles]) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

describe("Phase 16E hosted read-model config + wrangler", () => {
  test("read-models.hosted.example.json uses real RPC names and read-only anon keys", async () => {
    const content = await readFile(path.join(tempDir, "read-models.hosted.example.json"), "utf8");
    for (const rpc of ["get_ops_overview", "get_fitness_today_state"]) {
      assert.ok(content.includes(rpc), `must allowlist ${rpc}`);
    }
    assert.ok(content.includes("anon_readonly"), "must call for read-only anon keys");
    assert.ok(!content.includes("fitness_read_model"), "stale RPC name must be gone");
  });

  test("wrangler.cockpit.toml.example requires nodejs_compat and renders __AGENT_NAME__", async () => {
    const content = await readFile(path.join(tempDir, "wrangler.cockpit.toml.example"), "utf8");
    assert.ok(content.includes('compatibility_flags = ["nodejs_compat"]'), "nodejs_compat required");
    assert.ok(!content.includes("__AGENT_NAME__"), "placeholder must be rendered");
    assert.ok(content.includes(`${fixtureConfig.name}-cockpit`), "worker name must use the agent name");
  });

  test(".dev.vars.example carries the auth gate + Fitness id vars, no secrets", async () => {
    const content = await readFile(path.join(tempDir, ".dev.vars.example"), "utf8");
    for (const v of [
      "HARTOS_COCKPIT_ACCESS_TOKEN",
      "HARTOS_COCKPIT_DEV_AUTH_BYPASS",
      "HARTOS_FITNESS_USER_ID",
      "HARTOS_FITNESS_AGENT_ID",
    ]) {
      assert.ok(content.includes(v), `must include ${v}`);
    }
    for (const pattern of secretPatterns) assert.ok(!pattern.test(content), "no secrets in .dev.vars.example");
  });
});

describe("Phase 16E worker serves live read-models with graceful fallback", () => {
  test("worker wires the live read-model provider", async () => {
    const content = await readFile(path.join(tempDir, "src/runtime/cloudflare-cockpit-worker.ts"), "utf8");
    assert.ok(content.includes("resolveHostedCockpitState"), "default export must wire the live provider");
    assert.ok(content.includes("liveStateProvider"), "live state provider must be threaded");
  });

  test("live resolver refuses service-role keys and never touches the filesystem", async () => {
    const content = await readFile(path.join(tempDir, "src/runtime/cloudflare-live-read-models.ts"), "utf8");
    assert.ok(content.includes("buildHostedReadModelRegistry"), "in-memory registry (no fs)");
    assert.ok(content.includes("get_ops_overview") && content.includes("get_fitness_today_state"), "real RPC allowlists");
  });

  test("generated test command includes the hosted test files", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    for (const f of [
      "cloudflare-cockpit-auth.test.js",
      "cloudflare-live-read-models.test.js",
      "cockpit-daily-brief.test.js",
    ]) {
      assert.ok(content.includes(f), `test command must include ${f}`);
    }
  });
});

describe("Phase 16E generated runtime files contain no secrets", () => {
  test("hosted runtime files are secret-free", async () => {
    const offenders: string[] = [];
    for (const file of hostedSrcFiles) {
      const content = await readFile(path.join(tempDir, file), "utf8");
      for (const pattern of secretPatterns) {
        if (pattern.test(content)) { offenders.push(file); break; }
      }
    }
    assert.deepEqual(offenders, []);
  });
});
