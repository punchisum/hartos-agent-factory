/**
 * Phase 18A — Factory spec resolver. resolveAgentSpec turns a Command Center plan-level spec draft
 * into a complete, VALID AgentConfig (filling safe starter defaults where the draft is silent), so
 * Command Center never re-implements config logic. Pure; no fs/network in these assertions.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { resolveAgentSpec } from "../scripts/resolve-agent-spec.js";
import { validateAgentConfig } from "../scripts/generate-agent-yaml.js";

const CREATED = "2026-06-05T00:00:00.000Z";

describe("Phase 18A — resolveAgentSpec", () => {
  test("fills valid starter defaults for a minimal (unanswered) draft", () => {
    const config = resolveAgentSpec({ specId: "spec-x", agentName: "Tax Agent" }, { createdAt: CREATED });
    assert.equal(config.name, "tax-agent");
    assert.equal(config.owner, "Hart");
    assert.deepEqual(config.interfaces, ["telegram"]);
    assert.equal(config.commands.length, 1);
    assert.equal(config.commands[0]!.name, "status");
    assert.match(config.commands[0]!.description, /STARTER/);
    assert.equal(config.deploymentTarget, "cloudflare_workers");
    assert.equal(config.createdAt, CREATED);
    assert.deepEqual(validateAgentConfig(config), [], "resolved config must validate");
  });

  test("maps answered requirements (interfaces/commands/dataSources)", () => {
    const config = resolveAgentSpec(
      {
        agentName: "invoice agent",
        interfaces: ["telegram", "web"],
        commands: [{ name: "Log Expense", description: "log an expense" }, { name: "export" }],
        dataSources: ["receipts table"],
      },
      { owner: "Hart", createdAt: CREATED }
    );
    assert.equal(config.name, "invoice-agent");
    assert.deepEqual(config.interfaces, ["telegram", "web"]);
    assert.deepEqual(config.commands.map((c) => c.name), ["log-expense", "export"]);
    assert.deepEqual(config.externalTools, ["receipts table"]);
    assert.deepEqual(validateAgentConfig(config), []);
  });

  test("is deterministic and never risky-by-default (starter command requires no approval, no mutation)", () => {
    const a = resolveAgentSpec({ agentName: "ops agent" }, { createdAt: CREATED });
    const b = resolveAgentSpec({ agentName: "ops agent" }, { createdAt: CREATED });
    assert.deepEqual(a, b);
    assert.equal(a.commands[0]!.riskyMutation, false);
    assert.equal(a.commands[0]!.approvalRequired, false);
    assert.deepEqual(a.riskyMutations, []);
  });
});
