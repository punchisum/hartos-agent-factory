/**
 * src/cockpit/cockpit-orchestrator-bridge.ts
 *
 * Routes an "Ask HartOS" message into the existing LOCAL Orchestrator and
 * returns a structured cockpit response. It calls Orchestrator source functions
 * directly (no blind shelling out), validates input, and persists local thread
 * + report files.
 *
 * Hard boundaries: no network, no provider/Supabase/pack mutation, no deploys.
 * The cockpit recommends; it NEVER executes a dangerous action.
 */

import path from "node:path";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import type {
  CockpitMessageInput,
  CockpitOrchestratorResponse,
  CockpitThread,
  CockpitThreadEntry,
} from "./cockpit-types.js";
import type { OrchestratorResult } from "../hartos/orchestrator-types.js";
import { runOrchestrator, DEFAULT_REPORTS_DIR } from "../hartos/orchestrator.js";
import { ACTION_STATES } from "../command-center/action-contract.js";
import { LlmGateway } from "../llm/llm-gateway.js";
import {
  validateRequest,
  createRequestId,
  createThreadId,
  DEFAULT_MODE,
} from "./cockpit-state.js";
import {
  DEFAULT_COCKPIT_REPORTS_DIR,
  DEFAULT_COCKPIT_THREADS_DIR,
  writeThreadReport,
  writeThreadFile,
  writeMessageFile,
} from "./cockpit-report.js";
import type { ActionId } from "../command-center/command-center-types.js";

export interface BridgeOptions {
  cwd?: string;
  /** Default true. When false, no files are written (tests). */
  write?: boolean;
  threadId?: string;
}

export class CockpitRequestError extends Error {}

function actionsInState(state: string): ActionId[] {
  return (Object.keys(ACTION_STATES) as ActionId[]).filter((a) => ACTION_STATES[a] === state).sort();
}

function summarizeStrategy(result: OrchestratorResult): string | null {
  if (!result.strategy) return null;
  return `${result.strategy.verdict} — ${result.strategy.reason}`;
}

function summarizeCto(result: OrchestratorResult): string | null {
  if (!result.cto) return null;
  return `${result.cto.technicalVerdict} (missing: ${result.cto.missingCapabilities.join(", ") || "none"})`;
}

function summarizeGaps(result: OrchestratorResult): string {
  if (!result.gap) return "no capabilities tracked for this request";
  const usable = result.gap.usableCapabilities.length;
  const missing = result.gap.missingCapabilities.length;
  const planning = result.gap.planningOnlyCapabilities.length;
  return `${usable} usable, ${planning} planning-only, ${missing} missing`;
}

function summarizeBuildPlan(result: OrchestratorResult): string {
  if (!result.buildPlan) return "no build plan (request did not require one)";
  const phases = result.buildPlan.phaseBreakdown.length;
  return `${phases} phase(s); do-not-build: ${result.buildPlan.doNotBuild.length} item(s)`;
}

function deriveNextCommand(result: OrchestratorResult): string {
  if (result.gap && result.gap.missingCapabilities.length > 0) {
    return "npm run beezulbub:capability-list";
  }
  if (result.buildPlan) {
    return "npm run hartos:handover";
  }
  return 'npm run hartos:orchestrate -- --request="<your request>"';
}

async function loadThread(threadsDir: string, threadId: string): Promise<CockpitThread | null> {
  const filePath = path.join(threadsDir, `${threadId}.json`);
  if (!existsSync(filePath)) return null;
  try {
    return JSON.parse(await readFile(filePath, "utf8")) as CockpitThread;
  } catch {
    return null;
  }
}

/**
 * Run one local Orchestrator request and return a structured cockpit response.
 * Throws CockpitRequestError on invalid input (empty/oversized/secret-looking).
 */
export async function askOrchestrator(
  input: CockpitMessageInput,
  options: BridgeOptions = {}
): Promise<CockpitOrchestratorResponse> {
  const validation = validateRequest(input.request);
  if (!validation.ok || !validation.value) {
    throw new CockpitRequestError(validation.error ?? "Invalid request.");
  }
  const request = validation.value;

  const cwd = options.cwd ?? process.cwd();
  const shouldWrite = options.write !== false;
  const now = new Date();
  const requestId = createRequestId(now);
  const threadId = options.threadId ?? input.threadId ?? createThreadId(now);

  const hartosReportsDir = path.join(cwd, DEFAULT_REPORTS_DIR);

  // Call the existing local Orchestrator directly. It writes its own report
  // (recommendations only) and never mutates anything.
  const result = await runOrchestrator(request, {
    cwd,
    reportsDir: hartosReportsDir,
    writeReport: shouldWrite,
  });

  const reportPaths: string[] = [];
  if (result.reportPath) reportPaths.push(path.relative(cwd, result.reportPath));

  const response: CockpitOrchestratorResponse = {
    requestId,
    threadId,
    createdAt: now.toISOString(),
    request,
    classification: {
      classification: result.classification.classification,
      domain: result.classification.domain,
      riskLevel: result.classification.riskLevel,
      buildTarget: result.classification.buildTarget,
      recommendedSpecialist: result.classification.recommendedSpecialist,
    },
    strategyReview: summarizeStrategy(result),
    ctoReview: summarizeCto(result),
    capabilityGaps: summarizeGaps(result),
    buildPlanSummary: summarizeBuildPlan(result),
    handoverPath: null,
    reportPaths,
    nextRecommendedCommand: deriveNextCommand(result),
    blockedActions: actionsInState("forbidden"),
    approvalRequiredActions: actionsInState("approval_required"),
    llmSummary: null,
    llmProvider: null,
    llmMode: null,
  };

  // Optional LLM contextualization (Phase 11I). Goes through the governed
  // gateway — deterministic fallback when no provider is configured. It only
  // SUMMARIZES the deterministic facts; it never mutates or executes anything.
  try {
    const gateway = new LlmGateway({ cwd });
    const llm = await gateway.classifyAndContextualize(request, {
      classification: result.classification.classification,
      domain: result.classification.domain,
      riskLevel: result.classification.riskLevel,
      recommendedSpecialist: result.classification.recommendedSpecialist,
      capabilityGaps: response.capabilityGaps,
    });
    response.llmSummary = llm.output.summary;
    response.llmProvider = llm.provider;
    response.llmMode = llm.mode;
  } catch {
    // LLM is strictly optional; never let it break a local read-only run.
  }

  if (shouldWrite) {
    const threadsDir = path.join(cwd, DEFAULT_COCKPIT_THREADS_DIR);
    const reportsDir = path.join(cwd, DEFAULT_COCKPIT_REPORTS_DIR);

    const existing = await loadThread(threadsDir, threadId);
    const entry: CockpitThreadEntry = { requestId, request, createdAt: response.createdAt, response };
    const thread: CockpitThread = existing
      ? { ...existing, updatedAt: response.createdAt, entries: [...existing.entries, entry] }
      : { threadId, createdAt: response.createdAt, updatedAt: response.createdAt, entries: [entry] };

    await writeThreadFile(threadsDir, thread);
    await writeMessageFile(threadsDir, response);
    const { mdPath } = await writeThreadReport(reportsDir, response, now);
    response.reportPaths.push(path.relative(cwd, mdPath));
  }

  return response;
}

/** Build a CockpitMessageInput from a raw request string. */
export function makeMessageInput(request: string, threadId?: string, now: Date = new Date()): CockpitMessageInput {
  return {
    request,
    source: "cockpit",
    createdAt: now.toISOString(),
    mode: DEFAULT_MODE,
    ...(threadId ? { threadId } : {}),
  };
}
