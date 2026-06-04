/**
 * src/runtime/cloudflare-cockpit-worker.ts
 *
 * Cloudflare-compatible read-only cockpit Worker. This is a THIN adapter:
 *
 *   Cloudflare Request → adapter → existing cockpit render/validate logic → safe Response
 *
 * It reuses the local cockpit's render output (via a pre-built snapshot context),
 * the local request validation (cockpit-state), and the deterministic LLM path
 * (llm/providers/deterministic-provider). It NEVER reads the filesystem at
 * request time, NEVER mutates anything, NEVER executes an action, and NEVER
 * exposes env values. The local cockpit (cockpit-server.ts) is unchanged.
 *
 * Routes:
 *   GET  /                          → cockpit HTML (from the snapshot)
 *   GET  /health                    → { ok }
 *   GET  /api/state                 → cockpit state JSON (read-only)
 *   GET  /api/reports               → report list JSON (read-only)
 *   GET  /api/threads               → thread list JSON (read-only)
 *   GET  /api/debug/status          → safe, redacted metadata (presence only)
 *   POST /api/orchestrator/message  → validated, deterministic classification
 */

import { existsSync } from "node:fs";
import { readdir } from "node:fs/promises";
import path from "node:path";
import type { CloudflareCockpitEnv, CockpitWorkerContext } from "./cloudflare-cockpit-types.js";
import {
  jsonResponse,
  htmlResponse,
  safeError,
  notFound,
  methodNotAllowed,
  payloadTooLarge,
} from "./cloudflare-response.js";
import {
  ALLOWED_METHODS,
  ACTION_EXECUTION,
  MUTATION_ENDPOINTS,
  MAX_REQUEST_BODY_BYTES,
  corsHeaders,
} from "./cloudflare-security.js";
import { summarizeEnvPresence, resolveLlmNetworkGate } from "./cloudflare-env.js";
import { validateRequest } from "../cockpit/cockpit-state.js";
import { deterministicOutput } from "../llm/providers/deterministic-provider.js";
import { buildCockpitState } from "../cockpit/cockpit-read-model.js";
import { renderCockpitHtml } from "../cockpit/cockpit-renderer.js";

export const SUPPORTED_ROUTES = [
  "GET /",
  "GET /health",
  "GET /api/state",
  "GET /api/reports",
  "GET /api/threads",
  "GET /api/debug/status",
  "POST /api/orchestrator/message",
] as const;

const PLACEHOLDER_HTML =
  "<!doctype html><html><head><meta charset='utf-8'><title>HartOS Cockpit (hosted)</title></head>" +
  "<body><h1>HartOS Command Center — hosted (read-only)</h1>" +
  "<p>No snapshot is embedded in this Worker yet. Bake a snapshot at deploy time " +
  "(see CLOUDFLARE_HOSTED_COCKPIT.md). Local cockpit and /health remain available.</p></body></html>";

/**
 * Handle one hosted-cockpit request against a pre-built snapshot context.
 * Pure with respect to the request — tests call this directly with a mocked
 * Request + Env. No filesystem access happens here.
 */
export async function handleCockpitRequest(
  request: Request,
  env: CloudflareCockpitEnv,
  ctx: CockpitWorkerContext = {}
): Promise<Response> {
  const method = request.method.toUpperCase();
  const origin = request.headers.get("origin");
  const cors = corsHeaders(env, origin);

  if (!(ALLOWED_METHODS as readonly string[]).includes(method)) {
    return methodNotAllowed(cors);
  }

  const url = new URL(request.url);
  const pathname = url.pathname;

  // CORS preflight — default-denied unless an allowed origin is configured.
  if (method === "OPTIONS") {
    return new Response(null, { status: Object.keys(cors).length > 0 ? 204 : 403, headers: cors });
  }

  if (method === "GET") {
    if (pathname === "/" || pathname === "/index.html") {
      return htmlResponse(ctx.html ?? PLACEHOLDER_HTML, cors);
    }
    if (pathname === "/health") {
      return jsonResponse(200, { ok: true, mode: ctx.runtimeMode ?? "hosted", actionExecution: ACTION_EXECUTION }, cors);
    }
    if (pathname === "/api/state") {
      return jsonResponse(200, ctx.state ?? { hosted: true, note: "snapshot not embedded" }, cors);
    }
    if (pathname === "/api/reports") {
      return jsonResponse(200, { reports: ctx.reports ?? [] }, cors);
    }
    if (pathname === "/api/threads") {
      return jsonResponse(200, { threads: ctx.threads ?? [] }, cors);
    }
    if (pathname === "/api/debug/status") {
      // Safe, redacted metadata ONLY — presence, never values.
      return jsonResponse(
        200,
        {
          runtimeMode: ctx.runtimeMode ?? "hosted",
          routes: [...SUPPORTED_ROUTES],
          actionExecution: ACTION_EXECUTION,
          mutationEndpoints: MUTATION_ENDPOINTS,
          llmNetworkEnabled: resolveLlmNetworkGate(env),
          envPresence: summarizeEnvPresence(env),
          generatedAt: ctx.generatedAt ?? null,
        },
        cors
      );
    }
    return notFound(cors);
  }

  // POST — only the validated, read-only orchestrator message route.
  if (method === "POST") {
    if (pathname !== "/api/orchestrator/message") return notFound(cors);

    const raw = await request.text();
    if (raw.length > MAX_REQUEST_BODY_BYTES) return payloadTooLarge(cors);

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw.length > 0 ? raw : "{}");
    } catch {
      return safeError(400, "Invalid JSON body.", cors);
    }

    const requestText = (parsed as { request?: unknown }).request;
    const validation = validateRequest(requestText);
    if (!validation.ok || !validation.value) {
      return safeError(400, validation.error ?? "Invalid request.", cors);
    }

    // Deterministic, read-only classification (no fs, no network, no mutation).
    const out = deterministicOutput({
      type: "classify_and_contextualize",
      request: validation.value,
      context: { source: "cloudflare-cockpit" },
    });
    return jsonResponse(
      200,
      {
        ok: true,
        mode: "deterministic",
        provider: "deterministic",
        request: validation.value,
        intent: out.intent,
        domain: out.domain,
        recommendedSpecialist: out.recommendedSpecialist,
        riskLevel: out.riskLevel,
        nextAction: out.nextAction,
        summary: out.summary,
        actionExecution: ACTION_EXECUTION,
        mutationEndpoints: MUTATION_ENDPOINTS,
      },
      cors
    );
  }

  return methodNotAllowed(cors);
}

/**
 * Build a Worker context from the LOCAL cockpit read model. Runs in Node only
 * (dry-run scripts + tests). On a real Worker, a snapshot is baked at deploy
 * time instead — the Worker never calls this.
 */
export async function createCockpitWorkerContext(options: { cwd?: string } = {}): Promise<CockpitWorkerContext> {
  const cwd = options.cwd ?? process.cwd();
  const state = await buildCockpitState({ cwd });
  const html = renderCockpitHtml(state, { serverMode: true });
  let threads: string[] = [];
  const threadsDir = path.join(cwd, "cockpit-threads");
  if (existsSync(threadsDir)) {
    try {
      threads = (await readdir(threadsDir)).filter((f) => f.startsWith("thread-") && f.endsWith(".json")).sort().reverse();
    } catch {
      threads = [];
    }
  }
  return {
    state,
    html,
    reports: state.reports,
    threads,
    runtimeMode: "hosted",
    generatedAt: state.generatedAt,
  };
}

/**
 * Default export for Cloudflare. Serves a safe placeholder until a snapshot is
 * baked in at deploy time. /health always works. No filesystem access.
 */
export default {
  async fetch(request: Request, env: CloudflareCockpitEnv): Promise<Response> {
    return handleCockpitRequest(request, env, { runtimeMode: "hosted" });
  },
};
