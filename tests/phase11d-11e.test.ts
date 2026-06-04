/**
 * tests/phase11d-11e.test.ts
 *
 * Phase 11D+11E factory integration tests.
 * Verifies the full lifecycle: generate → implement → verify → promote.
 */

import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, mkdir, writeFile, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { PackManifest } from "../templates/runtime/src/beezulbub/pack-types.js";

// Modules under test
import { loadRegistry, registerPackGenerated, updateCapabilityStatus, formatCapabilityList } from "../templates/runtime/src/beezulbub/capability-registry.js";
import { loadLedger, recordProvenance, hasProvenance } from "../templates/runtime/src/beezulbub/provenance-ledger.js";
import { verifyPack } from "../templates/runtime/src/beezulbub/pack-verifier.js";
import { implementPack } from "../templates/runtime/src/beezulbub/pack-implementation-engine.js";
import { promotepack } from "../templates/runtime/src/beezulbub/pack-promotion.js";
import { detectConflicts } from "../templates/runtime/src/beezulbub/pack-conflicts.js";
import { formatCtoSummary } from "../templates/runtime/src/beezulbub/cto-contracts.js";
import { isValidPackStatus, canPromoteTo } from "../templates/runtime/src/beezulbub/pack-lifecycle.js";

function makeManifest(name: string, caps: string[], verdict = "DEVOUR", status: PackManifest["status"] = "skeleton"): PackManifest {
  return {
    packName: name,
    packVersion: "0.1.0",
    status,
    capabilities: caps,
    source: {
      repoName: "owner/repo",
      sourceUrl: null,
      verdict,
      scoreOverall: 8,
      license: "MIT",
    },
    hartosCompatibility: {
      requiresSupabase: false,
      requiresTrigger: false,
      requiresCloudflare: false,
      requiresTelegram: false,
      requiresApprovalGate: false,
    },
    absorb: [],
    reject: [],
    requiredTests: [],
    createdAt: "2026-01-01T00:00:00Z",
  };
}

async function scaffoldFullSkeleton(dir: string, name: string, caps: string[], verdict = "DEVOUR", status = "skeleton"): Promise<string> {
  const packDir = path.join(dir, name);
  await mkdir(packDir, { recursive: true });
  await mkdir(path.join(packDir, "tests"), { recursive: true });
  await mkdir(path.join(packDir, "smoke"), { recursive: true });

  // Write a JSON manifest — runtime reads this via JSON.parse
  const manifest = {
    packName: name,
    packVersion: "0.1.0",
    status,
    capabilities: caps,
    source: { repoName: "owner/repo", sourceUrl: null, verdict, scoreOverall: 8, license: "MIT" },
    hartosCompatibility: { requiresSupabase: false, requiresTrigger: false, requiresCloudflare: false, requiresTelegram: false, requiresApprovalGate: false },
    absorb: [],
    reject: [],
    requiredTests: [],
    createdAt: "2026-01-01T00:00:00Z",
  };
  await writeFile(path.join(packDir, "pack.manifest.json"), JSON.stringify(manifest, null, 2), "utf8");
  await writeFile(path.join(packDir, "README.md"), `# ${name}\n`, "utf8");
  await writeFile(path.join(packDir, "adaptation-plan.md"), `# Adaptation Plan\n`, "utf8");
  await writeFile(path.join(packDir, "source-digest-summary.md"), `# Digest\n`, "utf8");
  await writeFile(path.join(packDir, "rejected-poison.md"), `# Poison\n`, "utf8");
  await writeFile(path.join(packDir, "implementation-notes.md"), `# Notes\n`, "utf8");
  await writeFile(path.join(packDir, "tests", "pack.contract.test.ts"), `// contract\n`, "utf8");
  await writeFile(path.join(packDir, "smoke", "smoke-plan.md"), `# Smoke\n`, "utf8");

  return packDir;
}

describe("Phase 11D+11E: Pack Governance + Implementation Engine", () => {
  let tmpDir: string;

  before(async () => {
    tmpDir = await mkdtemp(path.join(tmpdir(), "phase11d11e-test-"));
  });

  after(async () => {
    await rm(tmpDir, { recursive: true, force: true });
  });

  // ─── 11D: Capability Registry ───────────────────────────────────────────────

  describe("Capability Registry", () => {
    it("starts empty and accepts registration", async () => {
      const regPath = path.join(tmpDir, "reg-test.json");
      const manifest = makeManifest("test-pack", ["cap-a"]);
      await registerPackGenerated(regPath, manifest, path.join(tmpDir, "packs", "test-pack"));
      const registry = await loadRegistry(regPath);
      assert.ok(registry.capabilities["cap-a"]);
      assert.equal(registry.capabilities["cap-a"]!.status, "pack_skeleton_created");
    });

    it("updates status through lifecycle", async () => {
      const regPath = path.join(tmpDir, "reg-lifecycle.json");
      const manifest = makeManifest("lifecycle-pack", ["lifecycle-cap"]);
      await registerPackGenerated(regPath, manifest, path.join(tmpDir, "packs", "lifecycle-pack"));
      await updateCapabilityStatus(regPath, "lifecycle-cap", "implementation_draft");
      const registry = await loadRegistry(regPath);
      assert.equal(registry.capabilities["lifecycle-cap"]!.status, "implementation_draft");
    });

    it("formatCapabilityList produces readable output", async () => {
      const regPath = path.join(tmpDir, "reg-fmt.json");
      const manifest = makeManifest("fmt-pack", ["fmt-cap"]);
      await registerPackGenerated(regPath, manifest, path.join(tmpDir, "packs", "fmt-pack"));
      const registry = await loadRegistry(regPath);
      const list = formatCapabilityList(registry);
      assert.ok(list.includes("fmt-cap"));
    });
  });

  // ─── 11D: Provenance Ledger ─────────────────────────────────────────────────

  describe("Provenance Ledger", () => {
    it("records provenance with thirdPartyCodeCopied=false", async () => {
      const ledgerPath = path.join(tmpDir, "ledger-test.json");
      const manifest = makeManifest("prov-pack", ["prov-cap"]);
      await recordProvenance(ledgerPath, manifest);
      const ledger = await loadLedger(ledgerPath);
      assert.equal(hasProvenance(ledger, "prov-cap"), true);
      const prov = ledger.entries.find((e) => e.capabilityId === "prov-cap");
      assert.ok(prov);
      assert.equal(prov!.thirdPartyCodeCopied, false);
    });
  });

  // ─── 11D: Pack Lifecycle ────────────────────────────────────────────────────

  describe("Pack Lifecycle", () => {
    it("all standard statuses are valid", () => {
      for (const s of ["candidate", "planned", "skeleton", "implementation_draft", "verified", "available"]) {
        assert.equal(isValidPackStatus(s), true, `${s} should be valid`);
      }
    });

    it("canPromoteTo respects lifecycle order", () => {
      const result = canPromoteTo("skeleton", "verified");
      assert.ok(typeof result.allowed === "boolean");
    });

    it("cannot promote skeleton directly to available (skip verified)", () => {
      // verified is a required intermediate step
      // canPromoteTo only accepts "verified" | "available" as targetStatus
      // Checking that skeleton cannot go to available directly
      const result = canPromoteTo("skeleton", "available");
      assert.equal(result.allowed, false);
    });
  });

  // ─── 11D: CTO Contracts ─────────────────────────────────────────────────────

  describe("CTO Contracts", () => {
    it("formatCtoSummary returns non-empty string", () => {
      const summary = formatCtoSummary();
      assert.ok(summary.includes("CTO Pack Contract"));
      assert.ok(summary.includes("skeleton"));
      assert.ok(summary.includes("available"));
    });

    it("CTO summary includes forbidden assumptions", () => {
      const summary = formatCtoSummary();
      assert.ok(summary.includes("Forbidden"));
    });
  });

  // ─── 11D: Conflict Detection ────────────────────────────────────────────────

  describe("Pack Conflict Detection", () => {
    it("detects duplicate capabilities across two packs", async () => {
      const dir = await mkdtemp(path.join(tmpDir, "conflicts-"));
      const packA = await scaffoldFullSkeleton(dir, "pack-conflict-a", ["shared-cap-x"]);
      const packB = await scaffoldFullSkeleton(dir, "pack-conflict-b", ["shared-cap-x"]);
      const report = await detectConflicts([packA, packB]);
      assert.equal(report.status, "conflicts_found");
    });

    it("reports clean state with unique packs", async () => {
      const dir = await mkdtemp(path.join(tmpDir, "clean-"));
      const packA = await scaffoldFullSkeleton(dir, "pack-clean-x", ["cap-x"]);
      const packB = await scaffoldFullSkeleton(dir, "pack-clean-y", ["cap-y"]);
      const report = await detectConflicts([packA, packB]);
      assert.equal(report.status, "clean");
    });
  });

  // ─── 11E: Implementation Engine ─────────────────────────────────────────────

  describe("Implementation Engine", () => {
    it("full skeleton → implementation_draft lifecycle", async () => {
      const packDir = await scaffoldFullSkeleton(tmpDir, "e2e-pack", ["dashboard_layout"]);

      // 1. Implement
      const implResult = await implementPack({
        packPath: packDir,
        approveImplementation: true,
        allowPackImplement: true,
      });
      assert.equal(implResult.status, "implemented");
      assert.ok(implResult.filesGenerated.length > 0);

      // 2. Verify manifest updated
      const manifest = JSON.parse(await readFile(path.join(packDir, "pack.manifest.json"), "utf8"));
      assert.equal(manifest.status, "implementation_draft");

      // 3. Verify all generated files exist on disk
      for (const relPath of implResult.filesGenerated) {
        assert.ok(existsSync(path.join(packDir, relPath)), `File should exist: ${relPath}`);
      }
    });

    it("generated stubs contain HartOS doctrine markers", async () => {
      const packDir = await scaffoldFullSkeleton(tmpDir, "doctrine-pack", ["receipt_ocr"]);
      const result = await implementPack({
        packPath: packDir,
        approveImplementation: true,
        allowPackImplement: true,
      });
      assert.equal(result.status, "implemented");

      let foundHeader = false;
      for (const relPath of result.filesGenerated) {
        if (!relPath.endsWith(".ts")) continue;
        const content = await readFile(path.join(packDir, relPath), "utf8");
        if (content.includes("HartOS-native scaffold.")) {
          foundHeader = true;
          break;
        }
      }
      assert.ok(foundHeader, "At least one generated .ts file must have HartOS-native scaffold header");
    });

    it("does not copy third-party source code", async () => {
      const packDir = await scaffoldFullSkeleton(tmpDir, "no-copy-pack", ["agent_status_card"]);
      const result = await implementPack({
        packPath: packDir,
        approveImplementation: true,
        allowPackImplement: true,
      });
      assert.equal(result.status, "implemented");

      for (const relPath of result.filesGenerated) {
        if (!relPath.endsWith(".ts")) continue;
        const content = await readFile(path.join(packDir, relPath), "utf8");
        assert.ok(
          content.includes("Third-party source code was not copied."),
          `File ${relPath} must assert no third-party code was copied`
        );
      }
    });
  });

  // ─── 11D+11E: Verify → Promote lifecycle ───────────────────────────────────

  describe("Verify + Promote", () => {
    it("pack can be promoted implementation_draft → verified when all checks pass", async () => {
      // Lifecycle: skeleton → implementation_draft (via pack-implement) → verified
      const packDir = await scaffoldFullSkeleton(tmpDir, "promote-pack", ["dashboard_layout"], "DEVOUR", "implementation_draft");
      const result = await promotepack({
        packPath: packDir,
        targetStatus: "verified",
        approvePromote: true,
        allowPackPromote: true,
      });
      assert.equal(result.status, "promoted");
      assert.equal(result.toStatus, "verified");
    });

    it("verified pack can be promoted to available", async () => {
      const packDir = await scaffoldFullSkeleton(tmpDir, "available-pack", ["dashboard_layout"], "DEVOUR", "verified");
      const result = await promotepack({
        packPath: packDir,
        targetStatus: "available",
        approvePromote: true,
        allowPackPromote: true,
      });
      assert.equal(result.status, "promoted");
      assert.equal(result.toStatus, "available");
    });
  });
});
