/**
 * Phase 11I Tests — LLM Gateway + Real Read-Only Integrations
 *
 * Validates that generated repos include:
 * - LLM gateway / agents / read-models source, scripts, tests, docs
 * - Example integration configs (no secrets)
 * - Phase 11I scripts + test files in package.json (compiled dist + prebuild)
 * - Generated .gitignore ignores local configs and report dirs
 * - No real secrets
 * - Phase 11H behavior preserved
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

const srcFiles = [
  "src/llm/llm-types.ts",
  "src/llm/llm-gateway.ts",
  "src/llm/prompt-contracts.ts",
  "src/llm/output-validator.ts",
  "src/llm/redaction.ts",
  "src/llm/usage-log.ts",
  "src/llm/index.ts",
  "src/llm/providers/openai-provider.ts",
  "src/llm/providers/deterministic-provider.ts",
  "src/agents/agent-types.ts",
  "src/agents/agent-registry.ts",
  "src/agents/agent-read-model.ts",
  "src/agents/ops-agent-adapter.ts",
  "src/agents/fitness-agent-adapter.ts",
  "src/agents/agent-report.ts",
  "src/agents/index.ts",
  "src/read-models/read-model-types.ts",
  "src/read-models/read-model-registry.ts",
  "src/read-models/supabase-read-client.ts",
  "src/read-models/ops-read-model.ts",
  "src/read-models/fitness-read-model.ts",
  "src/read-models/read-model-report.ts",
  "src/read-models/index.ts",
];

const scripts = [
  "scripts/llm-status.ts",
  "scripts/llm-test.ts",
  "scripts/agents-status.ts",
  "scripts/read-models-status.ts",
];

const testFiles = [
  "tests/llm-gateway.test.ts",
  "tests/llm-output-validator.test.ts",
  "tests/llm-redaction.test.ts",
  "tests/llm-provider-selection.test.ts",
  "tests/llm-usage-log.test.ts",
  "tests/agent-registry.test.ts",
  "tests/agent-read-model.test.ts",
  "tests/ops-agent-adapter.test.ts",
  "tests/fitness-agent-adapter.test.ts",
  "tests/agent-report.test.ts",
  "tests/read-model-registry.test.ts",
  "tests/supabase-read-client.test.ts",
  "tests/ops-read-model.test.ts",
  "tests/fitness-read-model.test.ts",
  "tests/read-model-report.test.ts",
  "tests/cockpit-agent-integration.test.ts",
];

const docs = [
  "docs/LLM_GATEWAY.md",
  "docs/LLM_PROVIDER_BOUNDARY.md",
  "docs/AGENT_INTEGRATION_READ_MODEL.md",
  "docs/OPS_FITNESS_AGENT_ADAPTERS.md",
  "docs/READ_MODEL_INTEGRATION.md",
  "docs/SUPABASE_READ_ONLY_BOUNDARY.md",
  "docs/HARTOS_PHASE_11I_HANDOVER.md",
];

const exampleConfigs = ["agent-integrations.example.json", "read-models.example.json"];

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
  tempDir = await mkdtemp(path.join(tmpdir(), "hartos-phase11i-test-"));
  await scaffold(tempDir, ["agent-factory", "verification-loop"], fixtureConfig);
});

after(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

describe("Phase 11I source files generated", () => {
  for (const file of [...srcFiles, ...scripts, ...testFiles, ...docs, ...exampleConfigs]) {
    test(`generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must be generated`);
    });
  }
});

describe("package.json wires Phase 11I scripts + tests", () => {
  test("scripts use compiled dist pattern + prebuild hooks", async () => {
    const pkg = JSON.parse(await readFile(path.join(tempDir, "package.json"), "utf8")) as { scripts: Record<string, string> };
    for (const s of ["llm:status", "llm:test", "agents:status", "read-models:status"]) {
      assert.ok(pkg.scripts[s], `"${s}" must be in package.json`);
      assert.ok(pkg.scripts[s]!.startsWith("node dist/scripts/"), `"${s}" must use compiled dist pattern`);
    }
    for (const pre of ["prellm:status", "prellm:test", "preagents:status", "preread-models:status"]) {
      assert.equal(pkg.scripts[pre], "npm run build", `"${pre}" must build first`);
    }
  });

  test("test command includes Phase 11I test files", async () => {
    const content = await readFile(path.join(tempDir, "package.json"), "utf8");
    for (const f of ["llm-gateway.test.js", "supabase-read-client.test.js", "agent-registry.test.js", "cockpit-agent-integration.test.js"]) {
      assert.ok(content.includes(f), `package.json test command must include ${f}`);
    }
  });
});

describe("generated .gitignore ignores local configs + report dirs", () => {
  test("gitignore entries present", async () => {
    const gi = await readFile(path.join(tempDir, ".gitignore"), "utf8");
    for (const entry of ["agent-integrations.local.json", "read-models.local.json", "llm-reports/", "agent-integration-reports/", "read-model-reports/"]) {
      assert.ok(gi.includes(entry), `.gitignore must include ${entry}`);
    }
  });
});

describe("Phase 11I content checks", () => {
  test("gateway gates network and falls back deterministically", async () => {
    const content = await readFile(path.join(tempDir, "src/llm/llm-gateway.ts"), "utf8");
    assert.ok(content.includes("HARTOS_LLM_ENABLE_NETWORK"));
    assert.ok(content.includes("selectProviderMode"));
    assert.ok(content.includes("fallback"));
  });

  test("supabase read client exposes no mutation methods", async () => {
    const content = await readFile(path.join(tempDir, "src/read-models/supabase-read-client.ts"), "utf8");
    assert.ok(content.includes("NO mutation methods"));
    assert.ok(!/\b(async\s+)?(insert|update|upsert)\s*\(/.test(content), "must not define mutation methods");
  });

  test("read models are disabled by default in the example", async () => {
    const content = await readFile(path.join(tempDir, "read-models.example.json"), "utf8");
    assert.ok(content.includes("\"enabled\": false"));
    assert.ok(content.includes("forbiddenOperations"));
  });
});

describe("No real secrets in Phase 11I files", () => {
  test("generated llm/agents/read-models files contain no secret-looking values", async () => {
    const dirs = ["src/llm", "src/agents", "src/read-models"];
    const secretFiles: string[] = [];
    for (const d of dirs) {
      for (const file of await walk(path.join(tempDir, d))) {
        const content = await readFile(file, "utf8");
        for (const pattern of secretPatterns) {
          if (pattern.test(content)) { secretFiles.push(path.relative(tempDir, file)); break; }
        }
      }
    }
    assert.deepEqual(secretFiles, [], `Secret-looking values in: ${secretFiles.join(", ")}`);
  });
});

describe("Phase 11H files still present (regression)", () => {
  const priorFiles = [
    "src/cockpit/cockpit-server.ts",
    "src/cockpit/cockpit-renderer.ts",
    "docs/HARTOS_PHASE_11H_HANDOVER.md",
  ];
  for (const file of priorFiles) {
    test(`still generates ${file}`, () => {
      assert.ok(existsSync(path.join(tempDir, file)), `${file} must still be generated`);
    });
  }
});
