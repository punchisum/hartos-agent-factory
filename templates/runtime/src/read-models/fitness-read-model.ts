/**
 * src/read-models/fitness-read-model.ts
 *
 * Summarizes Fitness data through the read-only Supabase boundary. Reads only
 * allowlisted tables via select(). No mutation is possible. When not enabled or
 * env is missing, returns a safe unconfigured/missing summary. A client may be
 * injected for tests (mocked rows) so NO network call occurs in the suite.
 */

import type { ReadModelAvailability, ReadModelConfig, ReadModelSummary } from "./read-model-types.js";
import type { SupabaseReadClient } from "./supabase-read-client.js";

export async function buildFitnessReadModelSummary(
  config: ReadModelConfig,
  availability: ReadModelAvailability,
  client?: SupabaseReadClient
): Promise<ReadModelSummary> {
  if (!config.enabled) {
    return {
      id: config.id,
      type: "fitness",
      status: "disabled",
      confidence: "low",
      lines: ["Fitness read model is disabled. Set enabled=true in read-models.local.json to connect real data."],
      metrics: {},
      recommendation: "Enable this read model and set the configured env vars.",
      dataFreshness: null,
      degradedSources: [],
    };
  }
  if (!availability.envPresent || !client) {
    return {
      id: config.id,
      type: "fitness",
      status: "missing",
      confidence: "low",
      lines: [`Fitness read model enabled but env/client missing: ${availability.missingEnv.join(", ") || "no client"}.`],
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
    if (config.allowedTables.includes("derived_latest_state")) {
      const latest = (await client.select("derived_latest_state", { limit: 1 }))[0];
      if (latest) {
        if (latest["recovery"] != null) { metrics["recovery"] = String(latest["recovery"]); lines.push(`Latest recovery: ${String(latest["recovery"])}.`); }
        dataFreshness = String(latest["updated_at"] ?? latest["date"] ?? "") || null;
      }
    } else {
      degradedSources.push("derived_latest_state");
    }
    if (config.allowedTables.includes("derived_daily_state")) {
      const daily = await client.select("derived_daily_state", { limit: 1, order: "date" });
      if (daily[0]) lines.push(`Latest daily state: ${String(daily[0]["summary"] ?? daily[0]["date"] ?? "available")}.`);
    }
    if (config.allowedTables.includes("canonical_workouts")) {
      const workouts = await client.select("canonical_workouts", { limit: 1, order: "date" });
      metrics["latestWorkout"] = workouts[0] ? String(workouts[0]["type"] ?? "workout") : "none";
      if (workouts[0]) lines.push(`Latest workout: ${String(workouts[0]["type"] ?? "workout")}.`);
    }
    if (config.allowedTables.includes("canonical_health")) {
      const health = await client.select("canonical_health", { limit: 1, order: "date" });
      if (health[0]) lines.push(`Latest health row date: ${String(health[0]["date"] ?? "available")}.`);
    }
  } catch (err) {
    return {
      id: config.id,
      type: "fitness",
      status: "error",
      confidence: "low",
      lines: [`Fitness read failed: ${(err as Error).message}`],
      metrics,
      recommendation: "Check the read-only Supabase boundary configuration.",
      dataFreshness,
      degradedSources,
    };
  }

  return {
    id: config.id,
    type: "fitness",
    status: degradedSources.length > 0 ? "degraded" : "ok",
    confidence: degradedSources.length > 0 ? "medium" : "high",
    lines: lines.length > 0 ? lines : ["No rows returned from allowlisted fitness tables."],
    metrics,
    recommendation: "Read-only; review in the cockpit.",
    dataFreshness,
    degradedSources,
  };
}
