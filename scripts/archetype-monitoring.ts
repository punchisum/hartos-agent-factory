/**
 * scripts/archetype-monitoring.ts — Phase 4.1: the monitoring archetype.
 *
 * The audit found a created agent is a contract-rich SKELETON, not a functional agent:
 * the human still has to wire it into the cockpit and give it a data boundary by hand.
 * This archetype closes that gap for the most common, safest agent shape — a read-only
 * monitor. Given a resolved spec it emits the coherent PAIR of declarations the cockpit
 * already consumes and is tested against:
 *
 *   1. an `AgentIntegrationConfig`  → the agent registers + renders a fleet card,
 *   2. a `ReadModelConfig`          → its read-only Supabase data boundary,
 *
 * plus a propose-only proposal vocabulary. Both are DISABLED by default and forbid every
 * mutation (doctrine §1/§2: read-only-first, disabled-until-the-human-supplies-env). So
 * "functional out of box" means: the moment the human fills the env var and flips
 * `enabled`, the agent monitors — no code to write, only a config flip to approve.
 *
 * Pure: deterministic given (input, options); no fs/network here (the CLI at the bottom is
 * the only I/O). Reuses the Factory's OWN read-model/agent types — no parallel contract.
 */

import { writeFile } from "node:fs/promises";
import type { AgentIntegrationConfig } from "../templates/runtime/src/agents/agent-types.js";
import type { ReadModelConfig } from "../templates/runtime/src/read-models/read-model-types.js";
import { FORBIDDEN_OPERATIONS } from "../templates/runtime/src/read-models/read-model-types.js";

/** The minimal facts the archetype needs — a subset of the resolved spec / AgentConfig. */
export interface MonitoringArchetypeInput {
  /** Agent name (any case); slugged for ids + env var prefixes. */
  name: string;
  /** Optional human label + icon for the fleet card (presentation only). */
  label?: string;
  icon?: string;
  /** Read-only RPCs the monitor may call. Defaults to a single `get_<slug>_overview`. */
  rpcs?: string[];
  /** Read-only tables the monitor may select from (optional; RPCs are preferred). */
  tables?: string[];
  /** A monitor is advisory by default; set true only if its proposals must be approved. */
  approvalRequired?: boolean;
}

export interface MonitoringArchetype {
  agent: AgentIntegrationConfig;
  readModel: ReadModelConfig;
  /** Facet 5 — the propose-only proposal vocabulary (never executed without approval). */
  proposalTypes: string[];
  /** Presentation metadata for the cockpit fleet card / officiation contract. */
  presentation: { label: string; icon: string; approvalRequired: boolean };
}

export interface ArchetypeOptions {
  /** Override the read-only RPC arg env var NAMES (never values). */
  rpcUserIdEnv?: string;
  rpcAgentIdEnv?: string;
}

function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "monitor";
}

/** SCREAMING_SNAKE env-var prefix from a slug. */
function envPrefix(s: string): string {
  return s.toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "MONITOR";
}

/**
 * Build the read-only monitoring archetype for an agent. Deterministic given (input, options).
 * Disabled by default + forbids every mutation — the human enables it by supplying env.
 */
export function buildMonitoringArchetype(input: MonitoringArchetypeInput, options: ArchetypeOptions = {}): MonitoringArchetype {
  const id = slug(input.name);
  const prefix = envPrefix(id);
  const rpcs = (input.rpcs ?? []).map((r) => r.trim()).filter(Boolean);
  const tables = (input.tables ?? []).map((t) => t.trim()).filter(Boolean);
  // A monitor must read SOMETHING — default to a conventional overview RPC when silent.
  const allowedRpcs = rpcs.length > 0 || tables.length > 0 ? rpcs : [`get_${id.replace(/-/g, "_")}_overview`];

  const agent: AgentIntegrationConfig = {
    id,
    name: input.label?.trim() || input.name.trim(),
    type: "other",
    enabled: false, // doctrine: disabled until the human supplies env + approves the flip
    reportsPath: `${id}-reports`,
    handoverPath: `docs/handover/${id}.md`,
    readModel: { mode: "local_files" },
  };

  const readModel: ReadModelConfig = {
    id,
    type: "other",
    enabled: false,
    mode: "supabase_readonly",
    supabaseUrlEnv: `${prefix}_SUPABASE_URL`,
    supabaseKeyEnv: `${prefix}_SUPABASE_ANON_KEY`,
    allowedTables: tables,
    allowedRpcs,
    forbiddenOperations: [...FORBIDDEN_OPERATIONS], // read-only: forbid every mutation
    rpcUserIdEnv: options.rpcUserIdEnv ?? "HARTOS_USER_ID",
    rpcAgentIdEnv: options.rpcAgentIdEnv ?? "HARTOS_AGENT_ID",
  };

  return {
    agent,
    readModel,
    proposalTypes: [`${id.replace(/-/g, "_")}_followup_plan`],
    presentation: { label: input.label?.trim() || input.name.trim(), icon: input.icon?.trim() || "📡", approvalRequired: input.approvalRequired === true },
  };
}

export interface ArchetypeViolation {
  facet: string;
  detail: string;
}

/**
 * Conformance: the same read-only invariants the cockpit relies on — so a generated
 * monitor can't ship as anything BUT a disabled-by-default, mutation-free, card-bearing,
 * data-bounded, propose-only agent. Returns [] when the archetype is sound.
 */
export function validateMonitoringArchetype(a: MonitoringArchetype): ArchetypeViolation[] {
  const v: ArchetypeViolation[] = [];
  if (a.agent.type !== "other") v.push({ facet: "registry", detail: `agent.type must be "other", got "${a.agent.type}"` });
  if (a.readModel.type !== "other") v.push({ facet: "read-model", detail: `readModel.type must be "other", got "${a.readModel.type}"` });
  if (a.agent.id !== a.readModel.id) v.push({ facet: "registry", detail: `agent.id "${a.agent.id}" != readModel.id "${a.readModel.id}"` });
  if (!a.agent.name) v.push({ facet: "card", detail: "agent has no name (no fleet card)" });
  // Doctrine: read-only + disabled-by-default.
  if (a.agent.enabled || a.readModel.enabled) v.push({ facet: "doctrine", detail: "archetype must be disabled by default (enabled=false)" });
  for (const op of FORBIDDEN_OPERATIONS) {
    if (!a.readModel.forbiddenOperations.includes(op)) v.push({ facet: "doctrine", detail: `read-only monitor must forbid "${op}"` });
  }
  // A monitor must READ something + name the env that unlocks it.
  if (a.readModel.allowedRpcs.length === 0 && a.readModel.allowedTables.length === 0) {
    v.push({ facet: "read-model", detail: "a monitor must declare at least one allowedRpcs or allowedTables" });
  }
  if (!a.readModel.supabaseUrlEnv || !a.readModel.supabaseKeyEnv) {
    v.push({ facet: "read-model", detail: "missing supabaseUrlEnv/supabaseKeyEnv (the env that unlocks the monitor)" });
  }
  // Propose-only vocabulary present.
  if (a.proposalTypes.length === 0) v.push({ facet: "proposals", detail: "proposalTypes must be non-empty (propose-only vocabulary)" });
  return v;
}

/** Build + assert in one step (throws if the archetype violates the read-only invariants). */
export function resolveMonitoringArchetype(input: MonitoringArchetypeInput, options: ArchetypeOptions = {}): MonitoringArchetype {
  const a = buildMonitoringArchetype(input, options);
  const violations = validateMonitoringArchetype(a);
  if (violations.length > 0) {
    throw new Error(`Monitoring archetype is invalid:\n- ${violations.map((x) => `${x.facet}: ${x.detail}`).join("\n- ")}`);
  }
  return a;
}

// ─── CLI ─────────────────────────────────────────────────────────────────────
// Emit a monitoring-archetype.json for an agent. Reads nothing live; writes one JSON.
//   node dist/scripts/archetype-monitoring.js --name="Invoices" [--rpcs=a,b] [--tables=x] [--out=path.json]

function arg(flag: string): string | undefined {
  return process.argv.find((a) => a.startsWith(`${flag}=`))?.replace(`${flag}=`, "");
}

function list(value: string | undefined): string[] {
  return (value ?? "").split(",").map((s) => s.trim()).filter(Boolean);
}

const entrypoint = process.argv[1] ?? "";
if (entrypoint.endsWith("archetype-monitoring.js") || entrypoint.endsWith("archetype-monitoring.ts")) {
  const name = arg("--name");
  if (!name) {
    console.error('Usage: archetype-monitoring --name="Agent Name" [--rpcs=a,b] [--tables=x] [--label=] [--icon=] [--out=path.json]');
    process.exit(1);
  }
  const archetype = resolveMonitoringArchetype({
    name,
    label: arg("--label"),
    icon: arg("--icon"),
    rpcs: list(arg("--rpcs")),
    tables: list(arg("--tables")),
    approvalRequired: arg("--approval") === "true",
  });
  const outPath = arg("--out");
  const json = JSON.stringify(archetype, null, 2) + "\n";
  if (outPath) {
    await writeFile(outPath, json, "utf8");
    console.log(`Monitoring archetype for "${archetype.agent.id}" → ${outPath} (disabled by default; fill env to enable)`);
  } else {
    console.log(json); // no --out: print to stdout
  }
}
