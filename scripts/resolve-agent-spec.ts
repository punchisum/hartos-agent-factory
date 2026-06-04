/**
 * scripts/resolve-agent-spec.ts
 *
 * Phase 18A — Spec resolver (Factory-owned). Turns a Command Center plan-level "agent spec draft"
 * (the artifact 17D writes) into an exact, validated Factory `AgentConfig`. This keeps AgentConfig
 * logic in the Factory — Command Center never re-implements it; it only invokes this resolver and
 * then `create-agent`.
 *
 * Pure-ish: reads one JSON, writes one JSON. No network, no provider calls, no scaffold here.
 * Where the draft is silent (commands/interfaces not yet answered), the resolver fills SAFE STARTER
 * defaults so the generated repo is valid + reviewable — the PR is a starting point, not a finished
 * agent. Synthesized fields are marked in the command descriptions.
 *
 * Usage:
 *   node dist/scripts/resolve-agent-spec.js --in=<spec-draft.json> --out=<agent-config.json> [--created-at=<iso>] [--owner=<name>]
 */

import { readFile, writeFile } from "node:fs/promises";
import type { AgentConfig, AgentCommand } from "./generate-agent-yaml.js";
import { validateAgentConfig } from "./generate-agent-yaml.js";

/** The Command Center plan-level spec draft (subset of 17D's agent-spec-draft.json that we consume). */
export interface AgentSpecDraft {
  specId?: string;
  agentName?: string;
  purpose?: string;
  domain?: string;
  riskLevel?: "low" | "medium" | "high";
  recommendedSkills?: string[];
  requiredCapabilities?: string[];
  /** Optional answered requirements (present once the cockpit clarifying flow is complete). */
  interfaces?: string[];
  commands?: Array<{ name: string; description?: string }>;
  dataSources?: string[];
}

export interface ResolveOptions {
  owner?: string;
  createdAt?: string;
}

function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "new-agent";
}

/**
 * Resolve a plan-level draft into a complete, valid AgentConfig. Deterministic given (draft, options).
 * Throws if the resulting config fails `validateAgentConfig`.
 */
export function resolveAgentSpec(draft: AgentSpecDraft, options: ResolveOptions = {}): AgentConfig {
  const name = slug(draft.agentName ?? draft.specId ?? "new-agent");
  const interfaces = (draft.interfaces ?? []).filter((s) => s.trim().length > 0);
  const resolvedInterfaces = interfaces.length > 0 ? interfaces : ["telegram"];

  const answeredCommands = (draft.commands ?? []).filter((c) => c.name && c.name.trim().length > 0);
  const commands: AgentCommand[] = answeredCommands.length > 0
    ? answeredCommands.map((c) => ({
        name: slug(c.name),
        description: c.description?.trim() || `Handle "${c.name}".`,
        approvalRequired: false,
        riskyMutation: false,
        finalState: `Request handled; result row written with status=done; debug_event with outcome=ok.`,
      }))
    : [
        {
          // STARTER command so the scaffold is valid + reviewable. Replace during PR review.
          name: "status",
          description: "STARTER (synthesized by 18A resolver — replace in PR): report current agent status.",
          approvalRequired: false,
          riskyMutation: false,
          finalState: "Read-only status returned to the caller; debug_event with outcome=ok. No mutation.",
        },
      ];

  const config: AgentConfig = {
    name,
    owner: options.owner?.trim() || "Hart",
    interfaces: resolvedInterfaces,
    commands,
    externalTools: (draft.dataSources ?? []).filter((s) => s.trim().length > 0),
    riskyMutations: [],
    fileHandling: false,
    ocrEnabled: false,
    scheduledJobs: [],
    debugChannel: true,
    deploymentTarget: "cloudflare_workers",
    createdAt: options.createdAt ?? new Date().toISOString(),
  };

  const errors = validateAgentConfig(config);
  if (errors.length > 0) {
    throw new Error(`Resolved AgentConfig is invalid:\n- ${errors.join("\n- ")}`);
  }
  return config;
}

// ─── CLI ─────────────────────────────────────────────────────────────────────

function arg(flag: string): string | undefined {
  return process.argv.find((a) => a.startsWith(`${flag}=`))?.replace(`${flag}=`, "");
}

const entrypoint = process.argv[1] ?? "";
if (entrypoint.endsWith("resolve-agent-spec.js") || entrypoint.endsWith("resolve-agent-spec.ts")) {
  const inPath = arg("--in");
  const outPath = arg("--out");
  if (!inPath || !outPath) {
    console.error("Usage: resolve-agent-spec --in=<draft.json> --out=<config.json> [--created-at=<iso>] [--owner=<name>]");
    process.exit(1);
  }
  const draft = JSON.parse(await readFile(inPath, "utf8")) as AgentSpecDraft;
  const config = resolveAgentSpec(draft, { owner: arg("--owner"), createdAt: arg("--created-at") });
  await writeFile(outPath, JSON.stringify(config, null, 2) + "\n", "utf8");
  console.log(`Resolved AgentConfig for "${config.name}" → ${outPath}`);
}
