/**
 * tests/cockpit-renderer.test.ts
 *
 * Phase 11H — cockpit renderer tests. Deterministic HTML, no browser.
 */

import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { buildCockpitState } from "../templates/runtime/src/cockpit/cockpit-read-model.js";
import { renderCockpitHtml, escapeHtml } from "../templates/runtime/src/cockpit/cockpit-renderer.js";
import type { CockpitState } from "../templates/runtime/src/cockpit/cockpit-types.js";

const REQUIRED_CARDS = [
  "orchestrator_latest_request", "orchestrator_strategy_review", "orchestrator_cto_review",
  "orchestrator_build_plan", "orchestrator_handover", "factory_provider_status",
  "factory_launch_status", "factory_bootstrap_status", "factory_production_promotion_status",
  "beezulbub_capability_registry", "beezulbub_pack_status", "beezulbub_provenance_health",
  "beezulbub_conflict_report", "beezulbub_implementation_drafts", "agents_inventory",
  "agents_runtime_status", "agents_debug_events", "agents_approval_queue",
  "human_manual_required", "human_pending_approvals", "human_blocked_actions",
  "human_next_recommended_command",
];

describe("cockpit renderer", () => {
  let state: CockpitState;
  let html: string;
  let serverHtml: string;

  before(async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "cockpit-render-"));
    state = await buildCockpitState({ cwd: dir });
    html = renderCockpitHtml(state, { serverMode: false });
    serverHtml = renderCockpitHtml(state, { serverMode: true });
    await rm(dir, { recursive: true, force: true });
  });

  it("renders a full HTML document", () => {
    assert.ok(html.startsWith("<!doctype html>"));
    assert.ok(html.includes("HartOS Command Center"));
    assert.ok(html.includes("local mode"));
  });

  it("includes all 22 cards", () => {
    for (const id of REQUIRED_CARDS) {
      assert.ok(html.includes(`id="card-${id}"`), `HTML missing card ${id}`);
    }
  });

  it("includes the Ask HartOS message box", () => {
    assert.ok(html.includes("Ask HartOS"));
    assert.ok(html.includes('id="ask-form"'));
    assert.ok(html.includes('id="ask-input"'));
  });

  it("renders every action button as disabled (no execution in 11H)", () => {
    // Count action buttons vs disabled buttons — all action buttons are disabled.
    const buttons = html.match(/<button class="act/g) ?? [];
    const disabled = html.match(/<button class="act[^>]*disabled/g) ?? [];
    assert.ok(buttons.length > 0);
    assert.equal(buttons.length, disabled.length, "all action buttons must be disabled");
  });

  it("renders forbidden actions as blocked", () => {
    assert.ok(html.includes('data-action="execute_provider_mutation"'));
    assert.ok(html.includes("FORBIDDEN"));
    assert.ok(html.includes("act blocked"));
  });

  it("renders approval-required actions with a non-executable gate label", () => {
    assert.ok(html.includes("APPROVAL REQUIRED") || html.includes("MANUAL REQUIRED"));
    assert.ok(html.includes("act gated"));
  });

  it("disables the send button in static snapshot mode and enables it in server mode", () => {
    assert.ok(html.includes("Send to Orchestrator</button>"));
    assert.ok(html.includes('<button type="submit" disabled>'));
    assert.ok(serverMode_enabled(serverHtml));
  });

  it("escapes HTML to avoid injection", () => {
    assert.equal(escapeHtml('<script>"x"&\'y\''), "&lt;script&gt;&quot;x&quot;&amp;&#39;y&#39;");
  });
});

function serverMode_enabled(serverHtml: string): boolean {
  // In server mode the submit button is not disabled.
  return serverHtml.includes('<button type="submit">Send to Orchestrator</button>');
}
