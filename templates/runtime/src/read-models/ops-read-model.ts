/**
 * src/read-models/ops-read-model.ts
 *
 * Summarizes Ops data through the read-only Supabase boundary. Reads only
 * allowlisted tables via select(). No mutation is possible. When not enabled or
 * env is missing, returns a safe unconfigured/missing summary. A client may be
 * injected for tests (mocked rows) so NO network call occurs in the suite.
 */

import type { ReadModelAvailability, ReadModelConfig, ReadModelSummary } from "./read-model-types.js";
import type { SupabaseReadClient } from "./supabase-read-client.js";

function countBy(rows: Array<Record<string, unknown>>, field: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of rows) {
    const k = String(r[field] ?? "unknown");
    out[k] = (out[k] ?? 0) + 1;
  }
  return out;
}

export async function buildOpsReadModelSummary(
  config: ReadModelConfig,
  availability: ReadModelAvailability,
  client?: SupabaseReadClient
): Promise<ReadModelSummary> {
  if (!config.enabled) {
    return {
      id: config.id,
      type: "ops",
      status: "disabled",
      confidence: "low",
      lines: ["Ops read model is disabled. Set enabled=true in read-models.local.json to connect real data."],
      metrics: {},
      recommendation: "Enable this read model and set the configured env vars.",
      dataFreshness: null,
      degradedSources: [],
    };
  }
  if (!availability.envPresent || !client) {
    return {
      id: config.id,
      type: "ops",
      status: "missing",
      confidence: "low",
      lines: [`Ops read model enabled but env/client missing: ${availability.missingEnv.join(", ") || "no client"}.`],
      metrics: {},
      recommendation: "Set the Supabase URL + read-only key env vars.",
      dataFreshness: null,
      degradedSources: availability.missingEnv,
    };
  }

  const degradedSources: string[] = [];
  const metrics: Record<string, string | number> = {};
  const lines: string[] = [];
  let dataFreshness: string | null = null;

  try {
    if (config.allowedTables.includes("clickup_cards")) {
      const cards = await client.select("clickup_cards", { limit: 500 });
      metrics["activeCards"] = cards.length;
      const byStatus = countBy(cards, "status");
      lines.push(`Active cards: ${cards.length} (${Object.entries(byStatus).map(([k, v]) => `${k}:${v}`).join(", ") || "none"}).`);
    } else {
      degradedSources.push("clickup_cards");
    }
    if (config.allowedTables.includes("sync_runs")) {
      const runs = await client.select("sync_runs", { limit: 1, order: "created_at" });
      const latest = runs[0];
      if (latest) {
        dataFreshness = String(latest["created_at"] ?? latest["finished_at"] ?? "") || null;
        lines.push(`Latest sync: ${String(latest["status"] ?? "unknown")} at ${dataFreshness ?? "unknown"}.`);
      }
    }
    if (config.allowedTables.includes("agent_logs")) {
      const logs = await client.select("agent_logs", { limit: 1, order: "created_at" });
      if (logs[0]) lines.push(`Latest agent log severity: ${String(logs[0]["severity"] ?? "info")}.`);
    }
  } catch (err) {
    return {
      id: config.id,
      type: "ops",
      status: "error",
      confidence: "low",
      lines: [`Ops read failed: ${(err as Error).message}`],
      metrics,
      recommendation: "Check the read-only Supabase boundary configuration.",
      dataFreshness,
      degradedSources,
    };
  }

  return {
    id: config.id,
    type: "ops",
    status: degradedSources.length > 0 ? "degraded" : "ok",
    confidence: degradedSources.length > 0 ? "medium" : "high",
    lines: lines.length > 0 ? lines : ["No rows returned from allowlisted ops tables."],
    metrics,
    recommendation: "Read-only; review in the cockpit.",
    dataFreshness,
    degradedSources,
  };
}
