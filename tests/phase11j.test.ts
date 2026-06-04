/**
 * Phase 11J Tests — Cloudflare Hosted Read-Only Cockpit + Factory Deploy Bridge
 *
 * Validates generated repos include the Cloudflare cockpit runtime/scripts/tests/
 * docs/config, the gitignore entries, package.json wiring, and that prior phase
 * behavior is preserved. No deploy, no network.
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

const srcFiles = [
  "src/runtime/cloudflare-cockpit-types.ts",
  "src/runtime/cloudflare-cockpit-worker.ts",
  "src/runtime/cloudflare-env.ts",
  "src/runtime/cloudflare-response.ts",
  "src/runtime/cloudflare-security.ts",
  "src/runtime/cloudflare-deploy-bridge.ts",
];

const scripts = [
  "scripts/cockpit-cloudflare-check.ts",
  "scripts/cockpit-cloudflare-dry-run.ts",
  "scripts/cockpit-cloudflare-deploy-plan.ts",
  "scripts/cockpit-cloudflare-deploy.ts",
];

const testFiles = [
  "tests/cloudflare-cockpit-worker.test.ts",
  "tests/cloudflare-cockpit-security.test.ts",
  "tests/cloudflare-cockpit-routes.test.ts",
  "tests/cloudflare-cockpit-env.test.ts",
  "tests/cloudflare-cockpit-deploy-bridge.test.ts",
  "tests/cloudflare-cockpit-reports.test.ts",
];

const docs = [
  "docs/CLOUDFLARE_HOSTED_COCKPIT.md",
  "docs/CLOUDFLARE_COCKPIT_SECURITY.md",
  "docs/CLOUDFLARE_ACCESS_SETUP.md",
  "docs/CLOUDFLARE_FACTORY_DEPLOYMENT_BRIDGE.md",
  "docs/HARTOS_PHASE_11J_HANDOVER.md",
];

const configFiles = [".dev.vars.example", "wrangler.toml.example"];

const secretPatterns = [
  /sk-[A-Za-z0-9_-]{20,}/,
  /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/,
  /gh[pousr]_[A-Za-z0-9_]{20,}/,
  /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/,
];

let tempDir: string;

before(async () => {
  tempDir = await mkdtemp(path.join(tmpdir(), "hartos-phase11j-test-"));
  await scaffold(tempDir, ["agent-factory", "verification-loop"], fixtureConfig);
});

after(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

describe("Phase 11J files generated", () => {
  for (const file of [...srcFiles, ...scripts, ...testFiles, ...docs, ...configFiles]) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

describe("package.json wires Phase 11J scripts + tests", () => {
  test("cloudflare cockpit scripts use compiled dist + prebuild hooks", async () => {
    const pkg = JSON.parse(await readFile(path.join(tempDir, "package.json"), "utf8")) as { scripts: Record<string, string> };
    for (const s of ["cockpit:cloudflare:check", "cockpit:cloudflare:dry-run", "cockpit:cloudflare:deploy-plan", "cockpit:cloudflare:deploy"]) {
      assert.ok(pkg.scripts[s], `"${s}" must exist`);
      assert.ok(pkg.scripts[s]!.startsWith("node dist/scripts/"), `"${s}" must use compiled dist pattern`);
      assert.equal(pkg.scripts[`pre${s}`], "npm run build", `"pre${s}" must build first`);
    }
  });

  test("test command includes Phase 11J test files", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    for (const f of ["cloudflare-cockpit-worker.test.js", "cloudflare-cockpit-deploy-bridge.test.js"]) {
      assert.ok(content.includes(f), `package.json test command must include ${f}`);
    }
  });
});

describe("generated .gitignore ignores Cloudflare artifacts", () => {
  test("gitignore entries present", async () => {
    const gi = await readFile(path.join(tempDir, ".gitignore"), "utf8");
    for (const entry of ["cloudflare-cockpit-reports/", ".wrangler/", ".dev.vars"]) {
      assert.ok(gi.includes(entry), `.gitignore must include ${entry}`);
    }
  });
});

describe("Phase 11J content checks", () => {
  test("worker is a read-only thin adapter with the safe routes", async () => {
    const content = await readFile(path.join(tempDir, "src/runtime/cloudflare-cockpit-worker.ts"), "utf8");
    assert.ok(content.includes("handleCockpitRequest"));
    assert.ok(content.includes("POST /api/orchestrator/message"));
    assert.ok(content.includes("THIN adapter"));
  });

  test("deploy bridge reuses Factory gate and blocks by default", async () => {
    const content = await readFile(path.join(tempDir, "src/runtime/cloudflare-deploy-bridge.ts"), "utf8");
    assert.ok(content.includes("checkAutoProvisionGate"));
    assert.ok(content.includes("blocked_missing_gate"));
    assert.ok(content.includes("ALLOW_CLOUDFLARE_COCKPIT_DEPLOY"));
  });

  test(".dev.vars.example carries gates and no secrets", async () => {
    const content = await readFile(path.join(tempDir, ".dev.vars.example"), "utf8");
    assert.ok(content.includes("ALLOW_CLOUDFLARE_COCKPIT_DEPLOY=false"));
    for (const pattern of secretPatterns) assert.ok(!pattern.test(content), "no secrets in .dev.vars.example");
  });
});

describe("No real secrets in Phase 11J runtime files", () => {
  test("cloudflare runtime files contain no secret-looking values", async () => {
    const secretFiles: string[] = [];
    for (const file of srcFiles) {
      const content = await readFile(path.join(tempDir, file), "utf8");
      for (const pattern of secretPatterns) {
        if (pattern.test(content)) { secretFiles.push(file); break; }
      }
    }
    assert.deepEqual(secretFiles, []);
  });
});

describe("Prior phases preserved (regression)", () => {
  const priorFiles = [
    "src/cockpit/cockpit-server.ts",
    "src/llm/llm-gateway.ts",
    "src/agents/agent-registry.ts",
    "src/read-models/supabase-read-client.ts",
    "docs/HARTOS_PHASE_11I_HANDOVER.md",
  ];
  for (const file of priorFiles) {
    test(`still generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must still be generated`);
    });
  }
});
