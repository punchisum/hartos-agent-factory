import { cp, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import {
  generateAgentYaml,
  validateAgentConfig,
  type AgentConfig,
  type AgentCommand,
  type AgentRiskyMutation,
  type AgentScheduledJob,
} from "./generate-agent-yaml.js";
import { openAgentPullRequest } from "./open-agent-pr.js";
import { resolveMonitoringArchetype } from "./archetype-monitoring.js";

const root = process.cwd();

const defaultSkills = [
  "agent-factory",
  "system-architect",
  "verification-loop",
  "security-review",
  "handover-writer",
  "credential-manager",
];

interface ParsedArgs {
  target: string;
  skills: string[];
  configPath: string | null;
  force: boolean;
  /** Phase 4.1: after scaffolding, init git + `gh repo create --push` and surface the URL. */
  pr: boolean;
  /** Plan the PR commands without performing them (propose-before-execute). */
  prDryRun: boolean;
  prBranch: string | null;
  prVisibility: "private" | "public";
}

function splitList(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function parseArgs(): ParsedArgs {
  const args = process.argv.slice(2);
  const targetArg = args.find((arg) => !arg.startsWith("--"));

  if (!targetArg) {
    throw new Error(
      "Usage: npm run create-agent -- <target-path> [--skills=a,b] [--config=path.json]"
    );
  }

  const skillsArg = args.find((arg) => arg.startsWith("--skills="));
  const configArg = args.find((arg) => arg.startsWith("--config="));
  const force = args.includes("--force");
  const branchArg = args.find((arg) => arg.startsWith("--pr-branch="));
  const visibilityArg = args.find((arg) => arg.startsWith("--pr-visibility="));
  const prDryRun = args.includes("--pr-dry-run");

  return {
    target: path.resolve(root, targetArg),
    skills: skillsArg ? splitList(skillsArg.replace("--skills=", "")) : defaultSkills,
    configPath: configArg ? path.resolve(root, configArg.replace("--config=", "")) : null,
    force,
    // `--pr-dry-run` implies the PR path (it just doesn't execute it).
    pr: args.includes("--pr") || prDryRun,
    prDryRun,
    prBranch: branchArg ? branchArg.replace("--pr-branch=", "").trim() || null : null,
    prVisibility: visibilityArg?.replace("--pr-visibility=", "").trim() === "public" ? "public" : "private",
  };
}

async function ask(
  rl: Awaited<ReturnType<typeof createInterface>>,
  question: string,
  defaultValue = ""
): Promise<string> {
  const suffix = defaultValue ? ` [${defaultValue}]: ` : ": ";
  const answer = (await rl.question(question + suffix)).trim();
  return answer || defaultValue;
}

async function askYN(
  rl: Awaited<ReturnType<typeof createInterface>>,
  question: string,
  defaultNo = true
): Promise<boolean> {
  const hint = defaultNo ? "[y/N]" : "[Y/n]";
  const answer = (await rl.question(`${question} ${hint}: `)).trim().toLowerCase();
  return defaultNo ? answer === "y" || answer === "yes" : answer !== "n" && answer !== "no";
}

async function runQuestionnaire(): Promise<AgentConfig> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });

  try {
    console.log("\nHartOS Agent Factory v2 - Agent Questionnaire");
    console.log("Press Enter to accept defaults. Leave list item names blank to finish.\n");

    const name = await ask(rl, "Agent name (kebab-case)", "my-agent");
    const owner = await ask(rl, "Owner");
    const interfaces = splitList(
      await ask(rl, "Interfaces (comma-separated: telegram,web,mobile,dashboard)", "telegram")
    );

    const commands: AgentCommand[] = [];
    console.log("\nCommands");
    while (true) {
      const commandName = await ask(rl, "Command name (blank to finish)");
      if (!commandName) break;

      commands.push({
        name: commandName,
        description: await ask(rl, "  Description"),
        approvalRequired: await askYN(rl, "  Requires explicit approval before action?"),
        riskyMutation: await askYN(rl, "  Performs a risky external mutation?"),
        finalState: await ask(
          rl,
          "  Final state proof (DB rows/tokens/mutations that must exist when done)"
        ),
      });
    }

    if (commands.length === 0) {
      commands.push({
        name: "start",
        description: "Default command",
        approvalRequired: false,
        riskyMutation: false,
        finalState: "Session row created and debug_event outcome=ok",
      });
    }

    const externalTools = splitList(
      await ask(rl, "\nExternal tools beyond OpenAI (comma-separated, e.g. clickup,notion)")
    );

    const riskyMutations: AgentRiskyMutation[] = [];
    if (await askYN(rl, "\nDocument risky mutations?")) {
      while (true) {
        const action = await ask(rl, "  Mutation description (blank to finish)");
        if (!action) break;
        riskyMutations.push({
          action,
          target: await ask(rl, "  Target system", "clickup"),
        });
      }
    }

    const fileHandling = await askYN(rl, "\nFile handling enabled?");
    const ocrEnabled = fileHandling
      ? await askYN(rl, "  OCR enabled for scanned PDFs/images?")
      : false;

    const scheduledJobs: AgentScheduledJob[] = [];
    if (await askYN(rl, "\nScheduled jobs?")) {
      while (true) {
        const jobName = await ask(rl, "  Job name (blank to finish)");
        if (!jobName) break;
        scheduledJobs.push({
          name: jobName,
          cron: await ask(rl, "  Cron expression", "0 9 * * 1-5"),
          description: await ask(rl, "  Description"),
          finalState: await ask(rl, "  Final state proof"),
        });
      }
    }

    return {
      name,
      owner,
      interfaces,
      commands,
      externalTools,
      riskyMutations,
      fileHandling,
      ocrEnabled,
      scheduledJobs,
      debugChannel: await askYN(rl, "\nTelegram debug channel?"),
      deploymentTarget: await ask(rl, "Deployment target", "cloudflare_workers"),
      createdAt: new Date().toISOString(),
    };
  } finally {
    rl.close();
  }
}

async function loadConfig(configPath: string): Promise<AgentConfig> {
  if (!existsSync(configPath)) {
    throw new Error(`Config file not found: ${configPath}`);
  }

  const config = JSON.parse(await readFile(configPath, "utf8")) as AgentConfig;
  const errors = validateAgentConfig(config);
  if (errors.length > 0) {
    throw new Error(`Invalid agent config:\n- ${errors.join("\n- ")}`);
  }

  return config;
}

function requireTemplate(name: string): string {
  const file = path.join(root, "templates", name);
  if (!existsSync(file)) {
    throw new Error(`Missing template: templates/${name}`);
  }
  return file;
}

function requireSkill(name: string): string {
  const skillDir = path.join(root, "skills", name);
  if (!existsSync(skillDir)) {
    throw new Error(`Unknown skill: ${name}`);
  }
  return skillDir;
}

async function copyRenderedTree(
  sourceDir: string,
  targetDir: string,
  replacements: Record<string, string>
): Promise<void> {
  const entries = await readdir(sourceDir, { withFileTypes: true });
  await mkdir(targetDir, { recursive: true });

  for (const entry of entries) {
    const source = path.join(sourceDir, entry.name);
    const target = path.join(targetDir, entry.name);

    if (entry.isDirectory()) {
      await copyRenderedTree(source, target, replacements);
      continue;
    }

    let body = await readFile(source, "utf8");
    for (const [placeholder, value] of Object.entries(replacements)) {
      body = body.replaceAll(placeholder, value);
    }
    await writeFile(target, body, "utf8");
  }
}

async function renderRuntimeTemplates(target: string, config: AgentConfig): Promise<void> {
  const runtimeRoot = path.join(root, "templates", "runtime");
  if (!existsSync(runtimeRoot)) {
    throw new Error("Missing Phase 3 runtime templates: templates/runtime");
  }

  const replacements = {
    __AGENT_NAME__: config.name,
    __COMMANDS_JSON__: JSON.stringify(config.commands, null, 2),
  };

  await copyRenderedTree(path.join(runtimeRoot, "src"), path.join(target, "src"), replacements);
  await copyRenderedTree(path.join(runtimeRoot, "scripts"), path.join(target, "scripts"), replacements);
  await copyRenderedTree(path.join(runtimeRoot, "tests"), path.join(target, "tests"), replacements);
  await copyRenderedTree(path.join(runtimeRoot, "docs"), path.join(target, "docs"), replacements);
  // Phase 9: CI/CD workflow template
  const githubSrc = path.join(runtimeRoot, ".github");
  if (existsSync(githubSrc)) {
    await copyRenderedTree(githubSrc, path.join(target, ".github"), replacements);
  }
  await copyRenderedTree(
    path.join(runtimeRoot, "supabase", "migrations"),
    path.join(target, "supabase", "migrations"),
    replacements
  );

  let packageJson = await readFile(path.join(runtimeRoot, "generated-package.json.template"), "utf8");
  let tsconfig = await readFile(path.join(runtimeRoot, "generated-tsconfig.json.template"), "utf8");
  for (const [placeholder, value] of Object.entries(replacements)) {
    packageJson = packageJson.replaceAll(placeholder, value);
    tsconfig = tsconfig.replaceAll(placeholder, value);
  }
  await writeFile(path.join(target, "package.json"), packageJson, "utf8");
  await writeFile(path.join(target, "tsconfig.json"), tsconfig, "utf8");

  for (const wranglerExample of ["wrangler.toml.example", "wrangler.cockpit.toml.example"]) {
    const src = path.join(runtimeRoot, wranglerExample);
    if (!existsSync(src)) continue;
    let wrangler = await readFile(src, "utf8");
    for (const [placeholder, value] of Object.entries(replacements)) {
      wrangler = wrangler.replaceAll(placeholder, value);
    }
    await writeFile(path.join(target, wranglerExample), wrangler, "utf8");
  }

  // Phase 11I / 16D: read-only integration example configs (safe, no secrets).
  // The matching *.local.json / *.hosted.json files are gitignored and never
  // generated.
  for (const example of [
    "agent-integrations.example.json",
    "read-models.example.json",
    "read-models.hosted.example.json",
  ]) {
    const src = path.join(runtimeRoot, example);
    if (existsSync(src)) {
      await cp(src, path.join(target, example), { force: true });
    }
  }

  // Phase 11J: Cloudflare hosted-cockpit local dev vars example (no secrets).
  const devVarsSrc = path.join(runtimeRoot, ".dev.vars.example");
  if (existsSync(devVarsSrc)) {
    let body = await readFile(devVarsSrc, "utf8");
    body = body.replaceAll("__AGENT_NAME__", config.name);
    await writeFile(path.join(target, ".dev.vars.example"), body, "utf8");
  }
}

/** Check if a directory is non-empty */
async function isNonEmpty(dir: string): Promise<boolean> {
  if (!existsSync(dir)) return false;
  try {
    const entries = await readdir(dir);
    // Ignore hidden files like .git for the check
    return entries.filter((e) => !e.startsWith(".")).length > 0;
  } catch {
    return false;
  }
}

export async function scaffold(
  target: string,
  skills: string[],
  config: AgentConfig,
  force = false
): Promise<void> {
  const configErrors = validateAgentConfig(config);
  if (configErrors.length > 0) {
    throw new Error(`Invalid agent config:\n- ${configErrors.join("\n- ")}`);
  }

  // Phase 10: Overwrite guard — refuse non-empty targets without --force
  if (!force && await isNonEmpty(target)) {
    throw new Error(
      `Target directory "${target}" is not empty.\n` +
        `Use --force to overwrite an existing directory.\n` +
        `WARNING: --force will overwrite existing files in the target.`
    );
  }

  await mkdir(target, { recursive: true });
  await mkdir(path.join(target, ".agents", "skills"), { recursive: true });
  await mkdir(path.join(target, "docs", "contracts"), { recursive: true });
  await mkdir(path.join(target, "docs", "state-machines"), { recursive: true });
  await mkdir(path.join(target, "src", "lib"), { recursive: true });
  await mkdir(path.join(target, "scripts"), { recursive: true });
  await mkdir(path.join(target, "tests"), { recursive: true });
  await mkdir(path.join(target, "supabase", "migrations"), { recursive: true });
  await mkdir(path.join(target, "supabase", "templates"), { recursive: true });

  for (const skill of skills) {
    await cp(requireSkill(skill), path.join(target, ".agents", "skills", skill), {
      recursive: true,
      force: true,
    });
  }

  await cp(requireTemplate("target-repo-AGENTS.md"), path.join(target, "AGENTS.md"), {
    force: true,
  });
  await cp(requireTemplate("env.example.template"), path.join(target, ".env.example"), {
    force: true,
  });

  const contractDocs = ["runtime-ownership.md", "deployment-smoke.md", "agent.yaml.template"];
  for (const doc of contractDocs) {
    await cp(requireTemplate(doc), path.join(target, "docs", "contracts", doc), { force: true });
  }

  const tsContracts = ["identifier-contract.ts", "idempotency-key.ts", "observability-debug.ts"];
  if (config.fileHandling || config.ocrEnabled) {
    tsContracts.push("file-extraction-ocr.ts");
  }
  for (const contract of tsContracts) {
    await cp(requireTemplate(contract), path.join(target, "src", "lib", contract), {
      force: true,
    });
  }

  await cp(requireTemplate("supabase-schema-contract.sql"), path.join(target, "supabase", "templates", "supabase-schema-contract.sql"), {
    force: true,
  });
  await cp(requireTemplate("approval-token.sql"), path.join(target, "supabase", "templates", "approval-token.sql"), {
    force: true,
  });

  const migrationPrefix = new Date(config.createdAt).toISOString().replace(/[-T:.Z]/g, "").slice(0, 14);
  await cp(
    requireTemplate("supabase-schema-contract.sql"),
    path.join(target, "supabase", "migrations", `${migrationPrefix}00_schema_contract.sql`),
    { force: true }
  );
  await cp(
    requireTemplate("approval-token.sql"),
    path.join(target, "supabase", "migrations", `${migrationPrefix}01_approval_tokens.sql`),
    { force: true }
  );

  await cp(
    path.join(root, "templates", "state-machines"),
    path.join(target, "docs", "state-machines"),
    { recursive: true, force: true }
  );

  await writeFile(path.join(target, "agent.yaml"), generateAgentYaml(config), "utf8");
  await renderRuntimeTemplates(target, config);

  // Phase 5: staging and production env examples
  const runtimeRoot = path.join(root, "templates", "runtime");
  for (const envExample of [".env.staging.example", ".env.production.example"]) {
    const src = path.join(runtimeRoot, envExample);
    if (existsSync(src)) {
      let body = await readFile(src, "utf8");
      body = body.replaceAll("__AGENT_NAME__", config.name);
      await writeFile(path.join(target, envExample), body, "utf8");
    }
  }

  await writeFile(
    path.join(target, ".gitignore"),
    [
      ".env",
      ".env.local",
      ".env.*.local",
      ".env.staging.local",
      ".env.production.local",
      "node_modules/",
      "dist/",
      "*.log",
      "wrangler.toml",
      ".migration-ledger.json",
      "agent-integrations.local.json",
      "read-models.local.json",
      "llm-reports/",
      "agent-integration-reports/",
      "read-model-reports/",
      "cloudflare-cockpit-reports/",
      "cockpit-reports/",
      "cockpit-threads/",
      "cockpit-proposals/",
      ".wrangler/",
      ".dev.vars",
    ].join("\n") + "\n",
    "utf8"
  );
  // Phase 4.1: ship the functional out-of-box default — a read-only monitoring archetype
  // (the PAIR of cockpit configs + a propose-only vocabulary), DISABLED until the human
  // supplies env. So a created agent is a config-flip away from monitoring, not a build.
  const archetype = resolveMonitoringArchetype({
    name: config.name,
    // Any approval-gated / risky command flips the monitor's proposals to approval-required.
    approvalRequired: config.commands.some((c) => c.approvalRequired || c.riskyMutation),
  });
  await writeFile(
    path.join(target, "monitoring-archetype.json"),
    JSON.stringify(archetype, null, 2) + "\n",
    "utf8"
  );

  await writeFile(
    path.join(target, "README.md"),
    [
      `# ${config.name}`,
      "",
      "Scaffolded from HartOS Agent Factory v2.",
      "",
      "## Start here",
      "",
      "1. Review `agent.yaml` and replace any remaining placeholders before deploying.",
      "2. Select matching state machines from `docs/state-machines/`.",
      "3. Use `docs/contracts/` and `src/lib/` as implementation contracts.",
      "4. Build Supabase migrations from `supabase/templates/`.",
      "5. Prove final state with `docs/contracts/deployment-smoke.md`.",
      "",
      "## Monitoring (works out of the box)",
      "",
      "`monitoring-archetype.json` is a read-only monitor wired as the agent + read-model",
      "configs the cockpit consumes. It is DISABLED by default and forbids every mutation.",
      "To turn it on (no code):",
      "",
      "1. Point `allowedRpcs` at a real read-only RPC (default: `get_<name>_overview`).",
      "2. Set the named env vars (`*_SUPABASE_URL`, `*_SUPABASE_ANON_KEY`).",
      "3. Copy its `agent` + `readModel` entries into `agent-integrations.local.json` /",
      "   `read-models.local.json` and flip `enabled` to `true`.",
      "",
      "## Provider setup",
      "",
      "Phase 4 provider wiring is scaffolded but never creates resources automatically.",
      "",
      "1. Review `.env.example` and configure secrets outside the repo.",
      "2. Run `npm run check:env` and `npm run provider:status`.",
      "3. Follow `docs/PROVIDER_SETUP.md` and provider-specific runbooks.",
      "4. Run `npm run smoke:local` before live smoke checks.",
      "",
    ].join("\n"),
    "utf8"
  );
  await writeFile(path.join(target, "src", ".gitkeep"), "", "utf8");
}

async function main(): Promise<void> {
  const { target, skills, configPath, force, pr, prDryRun, prBranch, prVisibility } = parseArgs();
  const config = configPath ? await loadConfig(configPath) : await runQuestionnaire();

  const configErrors = validateAgentConfig(config);
  if (configErrors.length > 0) {
    throw new Error(`Invalid agent config:\n- ${configErrors.join("\n- ")}`);
  }

  await scaffold(target, skills, config, force);

  const copiedContracts = [
    "docs/contracts/runtime-ownership.md",
    "docs/contracts/deployment-smoke.md",
    "docs/state-machines/*.md",
    "src/lib/identifier-contract.ts",
    "src/lib/idempotency-key.ts",
    "src/lib/observability-debug.ts",
    "supabase/migrations/*_schema_contract.sql",
    "supabase/migrations/*_approval_tokens.sql",
    "src/runtime/cloudflare-worker.ts",
    "src/telegram/router.ts",
    "src/trigger/jobs.ts",
    "tests/*.test.ts",
    "wrangler.toml.example",
  ];
  if (config.fileHandling || config.ocrEnabled) {
    copiedContracts.push("src/lib/file-extraction-ocr.ts");
  }

  console.log(`Created agent project: ${target}`);
  console.log(`Skills copied: ${skills.join(", ")}`);
  console.log(`Contracts copied: ${copiedContracts.join(", ")}`);
  console.log("Generated: agent.yaml, monitoring-archetype.json (read-only monitor, disabled until env set)");

  // Phase 4.1: optionally take the scaffold the last mile — git init + `gh repo create --push`.
  // Off by default (doctrine: the human opts in); `--pr-dry-run` prints the plan only.
  if (pr) {
    console.log("");
    console.log(prDryRun ? "PR (dry-run) — planned commands:" : "Opening GitHub repo via gh...");
    const result = await openAgentPullRequest({
      target,
      agentName: config.name,
      branch: prBranch ?? undefined,
      visibility: prVisibility,
      dryRun: prDryRun,
    });
    for (const step of result.steps) console.log(`  ${step.code === 0 ? "·" : "✗"} ${step.cmd}`);
    console.log(`  -> ${result.note}`);
    if (result.repoUrl) console.log(`  ${result.repoUrl}`);
    if (result.ran && !result.repoUrl && !prDryRun) process.exitCode = 1; // a real run that failed
  }

  console.log("");
  console.log("Next commands:");
  console.log(`  cd ${target}`);
  console.log("  review agent.yaml");
  console.log("  review docs/contracts/deployment-smoke.md");
  if (!pr) console.log("  (or re-run with --pr to create + push the GitHub repo, --pr-dry-run to preview)");
}

const entrypoint = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === entrypoint) {
  main().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
}
