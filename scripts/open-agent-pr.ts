/**
 * scripts/open-agent-pr.ts — Phase 4.1: the missing git/gh automation.
 *
 * After `scaffold()` writes a new agent's source tree, this initializes git, commits it,
 * creates the GitHub repo via `gh`, and pushes — then surfaces the URL for review. Before
 * this, the README told the human to do all of that by hand (the audit's "no gh/octokit
 * call" gap). Every side effect goes through an injected `run`, so it's unit-testable and
 * the human stays in the loop (gh handles auth; nothing is forced). `dryRun` prints the
 * plan without executing.
 */

import { spawn } from "node:child_process";

export interface CommandResult { code: number; stdout: string; stderr: string; }
export type RunCommand = (cmd: string, args: string[], cwd: string) => Promise<CommandResult>;

const defaultRun: RunCommand = (cmd, args, cwd) =>
  new Promise((resolve) => {
    const p = spawn(cmd, args, { cwd, shell: false });
    let stdout = "";
    let stderr = "";
    p.stdout.on("data", (d) => (stdout += String(d)));
    p.stderr.on("data", (d) => (stderr += String(d)));
    p.on("close", (code) => resolve({ code: code ?? 1, stdout, stderr }));
    p.on("error", (e) => resolve({ code: 1, stdout, stderr: e instanceof Error ? e.message : "spawn error" }));
  });

export interface OpenPrOptions {
  /** The scaffolded agent directory (the new repo's working tree). */
  target: string;
  /** The agent / repo name. */
  agentName: string;
  branch?: string;
  visibility?: "private" | "public";
  /** Only plan the commands; perform no side effects. */
  dryRun?: boolean;
}

export interface OpenPrResult {
  ran: boolean;
  steps: { cmd: string; code: number }[];
  repoUrl: string | null;
  note: string;
}

/** Build the deterministic command plan (also what dry-run prints). */
export function planCommands(opts: OpenPrOptions): { cmd: string; args: string[] }[] {
  const branch = opts.branch ?? "scaffold/initial";
  const visibility = opts.visibility ?? "private";
  return [
    { cmd: "git", args: ["init", "-b", branch] },
    { cmd: "git", args: ["add", "-A"] },
    { cmd: "git", args: ["commit", "-m", `Scaffold ${opts.agentName} (HartOS Agent Factory)`] },
    { cmd: "gh", args: ["repo", "create", opts.agentName, `--${visibility}`, "--source=.", "--push"] },
  ];
}

/** Initialize git → commit → create the GitHub repo + push, via the injected runner. */
export async function openAgentPullRequest(opts: OpenPrOptions, run: RunCommand = defaultRun): Promise<OpenPrResult> {
  const plan = planCommands(opts);
  const steps: { cmd: string; code: number }[] = [];

  for (const { cmd, args } of plan) {
    if (opts.dryRun) {
      steps.push({ cmd: `${cmd} ${args.join(" ")}`, code: 0 });
      continue;
    }
    const r = await run(cmd, args, opts.target);
    steps.push({ cmd: `${cmd} ${args.join(" ")}`, code: r.code });
    // `gh repo create` is the step that needs auth + can fail; surface it clearly + stop.
    if (r.code !== 0) {
      return { ran: true, steps, repoUrl: null, note: `failed at: ${cmd} ${args[0]} (${(r.stderr || "is gh authenticated?").slice(0, 140)})` };
    }
  }

  if (opts.dryRun) return { ran: false, steps, repoUrl: null, note: "dry-run — no commands executed" };

  const view = await run("gh", ["repo", "view", "--json", "url", "-q", ".url"], opts.target);
  const repoUrl = view.code === 0 ? view.stdout.trim() || null : null;
  return { ran: true, steps, repoUrl, note: repoUrl ? "repo created + pushed for review" : "created (url unavailable)" };
}
