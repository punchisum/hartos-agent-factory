/**
 * Phase 2 Tests
 *
 * Validates config-driven target repo generation, copied Phase 1 contracts,
 * selected skill copying, secret safety, and NodeNext local import rules.
 */

import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { generateAgentYaml, validateAgentConfig, type AgentConfig } from "../scripts/generate-agent-yaml.js";
import { scaffold } from "../scripts/create-agent-project.js";

const root = process.cwd();

const fixtureConfig: AgentConfig = JSON.parse(
  await readFile(path.join(root, "tests", "fixtures", "agent-config.json"), "utf8")
) as AgentConfig;

const minimalConfig: AgentConfig = {
  name: "minimal-agent",
  owner: "Test",
  interfaces: ["telegram"],
  commands: [
    {
      name: "start",
      description: "Start",
      approvalRequired: false,
      riskyMutation: false,
      finalState: "Session row created",
    },
  ],
  externalTools: [],
  riskyMutations: [],
  fileHandling: false,
  ocrEnabled: false,
  scheduledJobs: [],
  debugChannel: false,
  deploymentTarget: "cloudflare_workers",
  createdAt: "2026-06-03T00:00:00.000Z",
};

const stateMachines = [
  "report-approval.md",
  "digest-proposal.md",
  "bulk-upload.md",
  "callback-token.md",
  "file-extraction-ocr.md",
  "external-sync.md",
  "scheduled-briefing.md",
];

async function readGenerated(relativePath: string): Promise<string> {
  return readFile(path.join(tempDir, relativePath), "utf8");
}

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
  tempDir = await mkdtemp(path.join(tmpdir(), "hartos-phase2-test-"));
  await scaffold(tempDir, ["agent-factory", "verification-loop"], fixtureConfig);
});

after(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

describe("config-driven generation", () => {
  test("fixture config is valid and creates a target repo without prompts", () => {
    assert.deepEqual(validateAgentConfig(fixtureConfig), []);
    assert.ok(existsSync(path.join(tempDir, "agent.yaml")), "agent.yaml must be generated");
  });

  test("agent.yaml includes identity, interfaces, and commands", async () => {
    const yaml = await readGenerated("agent.yaml");
    assert.ok(yaml.includes('name: "test-agent"'), "agent.yaml must include name");
    assert.ok(yaml.includes('owner: "Test Owner"'), "agent.yaml must include owner");
    assert.ok(yaml.includes("type: telegram"), "agent.yaml must include interface");
    assert.ok(yaml.includes('"analyse"'), "agent.yaml must include analyse command");
    assert.ok(yaml.includes('"apply"'), "agent.yaml must include apply command");
  });

  test("agent.yaml includes final-state proof and risky mutation policy", async () => {
    const yaml = await readGenerated("agent.yaml");
    assert.ok(yaml.includes("final_state:"), "commands must include final_state");
    assert.ok(yaml.includes("Row in reports table with status=done"), "final-state proof must come from config");
    assert.ok(yaml.includes("risky_mutations:"), "agent.yaml must include risky mutation policy");
    assert.ok(yaml.includes("approval_mechanism: callback_token"), "risky mutations must use callback approval");
  });

  test("agent.yaml includes file, OCR, and debug policy", async () => {
    const yaml = await readGenerated("agent.yaml");
    assert.ok(yaml.includes("file_handling:"), "agent.yaml must include file policy");
    assert.ok(yaml.includes("ocr_policy:"), "agent.yaml must include OCR policy");
    assert.ok(yaml.includes("no_llm_analysis_if_below_threshold: true"), "OCR policy must gate LLM analysis");
    assert.ok(yaml.includes("TELEGRAM_DEBUG_CHAT_ID"), "debug policy must include debug channel env");
  });
});

describe("Phase 1 contracts copied", () => {
  test("copies runtime ownership and deployment smoke docs", () => {
    assert.ok(existsSync(path.join(tempDir, "docs", "contracts", "runtime-ownership.md")));
    assert.ok(existsSync(path.join(tempDir, "docs", "contracts", "deployment-smoke.md")));
  });

  test("copies TS contract templates into src/lib", () => {
    for (const file of [
      "identifier-contract.ts",
      "idempotency-key.ts",
      "observability-debug.ts",
      "file-extraction-ocr.ts",
    ]) {
      assert.ok(existsSync(path.join(tempDir, "src", "lib", file)), `${file} must be copied`);
    }
  });

  test("copies SQL templates and migrations", async () => {
    assert.ok(existsSync(path.join(tempDir, "supabase", "templates", "supabase-schema-contract.sql")));
    assert.ok(existsSync(path.join(tempDir, "supabase", "templates", "approval-token.sql")));

    const migrations = await readdir(path.join(tempDir, "supabase", "migrations"));
    assert.ok(migrations.some((file) => file.endsWith("_schema_contract.sql")));
    assert.ok(migrations.some((file) => file.endsWith("_approval_tokens.sql")));
  });

  test("copies every state-machine template", () => {
    for (const machine of stateMachines) {
      assert.ok(
        existsSync(path.join(tempDir, "docs", "state-machines", machine)),
        `${machine} must be copied`
      );
    }
  });

  test("does not copy file-extraction-ocr.ts when file handling and OCR are disabled", async () => {
    const minimalDir = await mkdtemp(path.join(tmpdir(), "hartos-phase2-minimal-"));
    try {
      await scaffold(minimalDir, ["agent-factory"], minimalConfig);
      assert.ok(!existsSync(path.join(minimalDir, "src", "lib", "file-extraction-ocr.ts")));
    } finally {
      await rm(minimalDir, { recursive: true, force: true });
    }
  });
});

describe("skills copied", () => {
  test("selected skills exist under .agents/skills", () => {
    assert.ok(existsSync(path.join(tempDir, ".agents", "skills", "agent-factory", "SKILL.md")));
    assert.ok(existsSync(path.join(tempDir, ".agents", "skills", "verification-loop", "SKILL.md")));
  });

  test("missing skill fails clearly", async () => {
    const missingSkillDir = await mkdtemp(path.join(tmpdir(), "hartos-phase2-missing-skill-"));
    await assert.rejects(
      () => scaffold(missingSkillDir, ["not-a-real-skill"], fixtureConfig),
      /Unknown skill: not-a-real-skill/
    );
    await rm(missingSkillDir, { recursive: true, force: true });
  });
});

describe("secret safety", () => {
  const secretPatterns = [
    /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/,
    /sk-[A-Za-z0-9_-]{20,}/,
    /gh[pousr]_[A-Za-z0-9_]{20,}/,
    /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  ];

  test(".env.example exists and .env is not created", () => {
    assert.ok(existsSync(path.join(tempDir, ".env.example")), ".env.example must exist");
    assert.ok(!existsSync(path.join(tempDir, ".env")), ".env must never be created");
  });

  test(".env.example contains placeholders only", async () => {
    const env = await readGenerated(".env.example");
    assert.ok(env.includes("SUPABASE_URL="));
    assert.ok(env.includes("TELEGRAM_BOT_TOKEN="));
    assert.equal(env.includes("REPLACE_WITH_"), false);
    for (const pattern of secretPatterns) {
      assert.equal(pattern.test(env), false, ".env.example must not contain secret-looking values");
    }
  });

  test("generated files do not contain obvious secret patterns", async () => {
    const files = await walk(tempDir);
    for (const file of files) {
      const body = await readFile(file, "utf8");
      for (const pattern of secretPatterns) {
        assert.equal(pattern.test(body), false, `Secret-looking value found in ${file}`);
      }
    }
  });
});

describe("NodeNext imports", () => {
  test("local TypeScript imports use .js extensions", async () => {
    const files = [
      path.join(root, "scripts", "create-agent-project.ts"),
      path.join(root, "tests", "phase2.test.ts"),
    ];

    for (const file of files) {
      const body = await readFile(file, "utf8");
      const localImports = body.matchAll(/from\s+["'](\.{1,2}\/[^"']+)["']/g);
      for (const match of localImports) {
        assert.ok(match[1].endsWith(".js"), `${path.relative(root, file)} imports ${match[1]} without .js`);
      }
    }
  });
});

describe("generateAgentYaml", () => {
  test("generates the same Phase 2 contract sections from config", () => {
    const yaml = generateAgentYaml(fixtureConfig);
    for (const required of [
      "identifier_contract:",
      "approval_requirements:",
      "callback_token_contract:",
      "idempotency_contract:",
      "observability:",
      "file_handling:",
      "ocr_policy:",
      "deployment:",
      "rollback:",
    ]) {
      assert.ok(yaml.includes(required), `agent.yaml must include ${required}`);
    }
  });
});
