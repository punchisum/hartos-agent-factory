/**
 * tests/fitness-read-model.test.ts â€” Phase 11I.
 * Fitness read model summarizes mocked rows; disabled/missing degrade safely.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildFitnessReadModelSummary } from "../templates/runtime/src/read-models/fitness-read-model.js";
import { SupabaseReadClient, type FetchLike } from "../templates/runtime/src/read-models/supabase-read-client.js";
import { resolveAvailability } from "../templates/runtime/src/read-models/read-model-registry.js";
import type { ReadModelConfig } from "../templates/runtime/src/read-models/read-model-types.js";

const config: ReadModelConfig = {
  id: "fitness_supabase_read",
  type: "fitness",
  enabled: true,
  mode: "supabase_readonly",
  supabaseUrlEnv: "URL",
  supabaseKeyEnv: "KEY",
  allowedTables: ["derived_latest_state", "derived_daily_state", "canonical_workouts", "canonical_health"],
  allowedRpcs: [],
  forbiddenOperations: ["insert", "update", "delete", "upsert", "rpc_mutation"],
};

function clientFor(byTable: Record<string, unknown[]>): SupabaseReadClient {
  const fetch: FetchLike = async (url) => {
    const table = Object.keys(byTable).find((t) => url.includes(`/rest/v1/${t}`)) ?? "";
    return { ok: true, status: 200, json: async () => byTable[table] ?? [] };
  };
  return new SupabaseReadClient({ url: "https://x", key: "k", allowedTables: config.allowedTables, allowedRpcs: [] }, fetch);
}

describe("fitness read model", () => {
  it("returns disabled when not enabled", async () => {
    const avail = resolveAvailability({ ...config, enabled: false }, {});
    const s = await buildFitnessReadModelSummary({ ...config, enabled: false }, avail);
    assert.equal(s.status, "disabled");
  });

  it("summarizes mocked rows when live", async () => {
    const avail = resolveAvailability(config, { URL: "https://x", KEY: "k" });
    const client = clientFor({
      derived_latest_state: [{ recovery: 72, updated_at: "2026-06-03T06:00:00Z" }],
      derived_daily_state: [{ summary: "balanced", date: "2026-06-03" }],
      canonical_workouts: [{ type: "run", date: "2026-06-02" }],
      canonical_health: [{ date: "2026-06-03" }],
    });
    const s = await buildFitnessReadModelSummary(config, avail, client);
    assert.equal(s.status, "ok");
    assert.equal(s.metrics["recovery"], "72");
    assert.equal(s.metrics["latestWorkout"], "run");
    assert.equal(s.dataFreshness, "2026-06-03T06:00:00Z");
  });
});

