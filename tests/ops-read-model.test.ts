/**
 * tests/ops-read-model.test.ts â€” Phase 11I.
 * Ops read model summarizes mocked rows; disabled/missing degrade safely.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildOpsReadModelSummary } from "../templates/runtime/src/read-models/ops-read-model.js";
import { SupabaseReadClient, type FetchLike } from "../templates/runtime/src/read-models/supabase-read-client.js";
import { resolveAvailability } from "../templates/runtime/src/read-models/read-model-registry.js";
import type { ReadModelConfig } from "../templates/runtime/src/read-models/read-model-types.js";

const config: ReadModelConfig = {
  id: "ops_supabase_read",
  type: "ops",
  enabled: true,
  mode: "supabase_readonly",
  supabaseUrlEnv: "URL",
  supabaseKeyEnv: "KEY",
  allowedTables: ["clickup_cards", "sync_runs", "agent_logs"],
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

describe("ops read model", () => {
  it("returns disabled when not enabled", async () => {
    const avail = resolveAvailability({ ...config, enabled: false }, {});
    const s = await buildOpsReadModelSummary({ ...config, enabled: false }, avail);
    assert.equal(s.status, "disabled");
  });

  it("returns missing when enabled but no env/client", async () => {
    const avail = resolveAvailability(config, {});
    const s = await buildOpsReadModelSummary(config, avail);
    assert.equal(s.status, "missing");
  });

  it("summarizes mocked rows when live", async () => {
    const avail = resolveAvailability(config, { URL: "https://x", KEY: "k" });
    const client = clientFor({
      clickup_cards: [{ status: "open" }, { status: "open" }, { status: "done" }],
      sync_runs: [{ status: "success", created_at: "2026-06-03T10:00:00Z" }],
      agent_logs: [{ severity: "warn" }],
    });
    const s = await buildOpsReadModelSummary(config, avail, client);
    assert.equal(s.status, "ok");
    assert.equal(s.metrics["activeCards"], 3);
    assert.ok(s.lines.some((l) => l.includes("open:2")));
    assert.equal(s.dataFreshness, "2026-06-03T10:00:00Z");
  });
});

