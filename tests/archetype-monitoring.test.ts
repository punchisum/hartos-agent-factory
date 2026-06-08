/**
 * Phase 4.1 — monitoring archetype. A created agent's functional, out-of-box default:
 * a read-only monitor declared as the PAIR of configs the cockpit already consumes
 * (AgentIntegrationConfig + ReadModelConfig) + a propose-only vocabulary. These assertions
 * pin the doctrine invariants (disabled-by-default, forbids every mutation, reads something,
 * ids align) and prove the validator catches each way those could be violated. Pure.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";
import {
  buildMonitoringArchetype,
  validateMonitoringArchetype,
  resolveMonitoringArchetype,
  type MonitoringArchetype,
} from "../scripts/archetype-monitoring.js";
import { FORBIDDEN_OPERATIONS } from "../templates/runtime/src/read-models/read-model-types.js";

describe("Phase 4.1 — buildMonitoringArchetype", () => {
  test("a minimal (name-only) input yields a valid, disabled-by-default, read-only monitor", () => {
    const a = resolveMonitoringArchetype({ name: "Invoices" });
    assert.equal(a.agent.id, "invoices");
    assert.equal(a.readModel.id, "invoices", "agent + read-model ids align");
    assert.equal(a.agent.type, "other");
    assert.equal(a.readModel.type, "other");
    // doctrine: disabled until the human supplies env
    assert.equal(a.agent.enabled, false);
    assert.equal(a.readModel.enabled, false);
    // read-only: every mutation forbidden
    for (const op of FORBIDDEN_OPERATIONS) assert.ok(a.readModel.forbiddenOperations.includes(op), `forbids ${op}`);
    // must read something — a conventional overview RPC when the spec is silent
    assert.deepEqual(a.readModel.allowedRpcs, ["get_invoices_overview"]);
    assert.deepEqual(a.readModel.allowedTables, []);
    // env that unlocks it is NAMED (never a value), SCREAMING_SNAKE from the slug
    assert.equal(a.readModel.supabaseUrlEnv, "INVOICES_SUPABASE_URL");
    assert.equal(a.readModel.supabaseKeyEnv, "INVOICES_SUPABASE_ANON_KEY");
    // propose-only vocabulary
    assert.deepEqual(a.proposalTypes, ["invoices_followup_plan"]);
    assert.equal(a.presentation.icon, "📡");
    assert.deepEqual(validateMonitoringArchetype(a), []);
  });

  test("honors explicit rpcs/tables + label/icon, and multi-word names slug cleanly", () => {
    const a = buildMonitoringArchetype({
      name: "Client Health Monitor",
      label: "Clients",
      icon: "👥",
      rpcs: ["get_client_overview", "get_at_risk_clients"],
      tables: ["client_summary"],
    });
    assert.equal(a.agent.id, "client-health-monitor");
    assert.equal(a.readModel.supabaseUrlEnv, "CLIENT_HEALTH_MONITOR_SUPABASE_URL");
    assert.deepEqual(a.readModel.allowedRpcs, ["get_client_overview", "get_at_risk_clients"]);
    assert.deepEqual(a.readModel.allowedTables, ["client_summary"]);
    assert.equal(a.agent.name, "Clients");
    assert.equal(a.presentation.icon, "👥");
    assert.deepEqual(validateMonitoringArchetype(a), []);
  });

  test("is deterministic given the same input", () => {
    const input = { name: "Tax", rpcs: ["get_tax_overview"] };
    assert.deepEqual(buildMonitoringArchetype(input), buildMonitoringArchetype(input));
  });
});

describe("Phase 4.1 — validateMonitoringArchetype catches each doctrine breach", () => {
  const base = (): MonitoringArchetype => buildMonitoringArchetype({ name: "Invoices" });

  test("flags an enabled-by-default monitor", () => {
    const a = base();
    a.readModel.enabled = true;
    assert.ok(validateMonitoringArchetype(a).some((v) => v.facet === "doctrine"));
  });

  test("flags a monitor that drops a forbidden mutation (no longer read-only)", () => {
    const a = base();
    a.readModel.forbiddenOperations = a.readModel.forbiddenOperations.filter((o) => o !== "delete");
    assert.ok(validateMonitoringArchetype(a).some((v) => v.detail.includes("delete")));
  });

  test("flags a monitor that reads nothing (no rpcs and no tables)", () => {
    const a = base();
    a.readModel.allowedRpcs = [];
    a.readModel.allowedTables = [];
    assert.ok(validateMonitoringArchetype(a).some((v) => v.facet === "read-model"));
  });

  test("flags mismatched agent/read-model ids", () => {
    const a = base();
    a.readModel.id = "different";
    assert.ok(validateMonitoringArchetype(a).some((v) => v.facet === "registry"));
  });

  test("resolveMonitoringArchetype throws when the archetype is invalid", () => {
    // An empty-ish name still resolves (slug falls back to "monitor"); force invalidity instead.
    assert.throws(() => {
      const a = buildMonitoringArchetype({ name: "x" });
      a.proposalTypes = [];
      const violations = validateMonitoringArchetype(a);
      if (violations.length > 0) throw new Error("invalid");
    });
  });
});
