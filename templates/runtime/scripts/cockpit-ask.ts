/**
 * scripts/cockpit-ask.ts
 *
 * cockpit:ask — run one local Orchestrator request through the cockpit bridge
 * and persist the thread + report. Local, deterministic, no mutation, no
 * network. The cockpit recommends; it never executes.
 *
 * Usage:
 *   npm run cockpit:ask -- --request="Build me a tax specialist agent"
 */

import { askOrchestrator, makeMessageInput, CockpitRequestError } from "../src/cockpit/cockpit.js";

function parseArg(argv: string[], name: string): string | null {
  const arg = argv.find((a) => a.startsWith(`--${name}=`));
  if (!arg) return null;
  return arg.slice(`--${name}=`.length).trim();
}

const argv = process.argv.slice(2);
const request = parseArg(argv, "request");
const threadId = parseArg(argv, "thread") ?? undefined;

if (!request) {
  console.error('Usage: npm run cockpit:ask -- --request="<your request>"');
  process.exit(1);
}

const cwd = process.cwd();

try {
  const response = await askOrchestrator(makeMessageInput(request, threadId), { cwd });
  console.log("\nHartOS Cockpit — Ask HartOS: __AGENT_NAME__");
  console.log(`Thread: ${response.threadId}`);
  console.log(`Request: ${response.request}`);
  console.log(`Classification: ${response.classification.classification} (domain: ${response.classification.domain}, risk: ${response.classification.riskLevel})`);
  console.log(`Strategy: ${response.strategyReview ?? "n/a"}`);
  console.log(`CTO: ${response.ctoReview ?? "n/a"}`);
  console.log(`Capability gaps: ${response.capabilityGaps}`);
  console.log(`Build plan: ${response.buildPlanSummary}`);
  console.log(`Next recommended command: ${response.nextRecommendedCommand}`);
  console.log(`Reports: ${response.reportPaths.join(", ") || "(none)"}`);
  console.log(`Blocked actions: ${response.blockedActions.join(", ") || "none"}`);
  console.log("");
} catch (err) {
  if (err instanceof CockpitRequestError) {
    console.error(`Rejected: ${err.message}`);
    process.exit(1);
  }
  throw err;
}
