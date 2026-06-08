/**
 * Phase 4.1 — open-agent-pr. The Factory's missing git/gh automation: after scaffold(),
 * init git, commit, `gh repo create --push`, surface the URL. Every side effect goes
 * through an injected runner, so these assertions are pure (no fs/network/spawn): they
 * pin the exact command sequence, the dry-run (plan-only) path, the failure-stop, and
 * the URL capture.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";
import {
  planCommands,
  openAgentPullRequest,
  type RunCommand,
  type CommandResult,
} from "../scripts/open-agent-pr.js";

/** A scripted runner: returns a queued result per call and records what it was asked to run. */
function scriptedRun(results: CommandResult[]): {
  run: RunCommand;
  calls: { cmd: string; args: string[]; cwd: string }[];
} {
  const calls: { cmd: string; args: string[]; cwd: string }[] = [];
  let i = 0;
  const run: RunCommand = async (cmd, args, cwd) => {
    calls.push({ cmd, args, cwd });
    return results[i++] ?? { code: 0, stdout: "", stderr: "" };
  };
  return { run, calls };
}

const ok: CommandResult = { code: 0, stdout: "", stderr: "" };

describe("Phase 4.1 — planCommands", () => {
  test("emits the deterministic git init -> add -> commit -> gh repo create --push sequence", () => {
    const plan = planCommands({ target: "/tmp/x", agentName: "invoice-agent" });
    assert.deepEqual(
      plan.map((s) => `${s.cmd} ${s.args.join(" ")}`),
      [
        "git init -b scaffold/initial",
        "git add -A",
        "git commit -m Scaffold invoice-agent (HartOS Agent Factory)",
        "gh repo create invoice-agent --private --source=. --push",
      ],
    );
  });

  test("honors a custom branch + public visibility", () => {
    const plan = planCommands({ target: "/tmp/x", agentName: "ops", branch: "main", visibility: "public" });
    assert.equal(plan[0]!.args.join(" "), "init -b main");
    assert.ok(plan[3]!.args.includes("--public"));
  });
});

describe("Phase 4.1 — openAgentPullRequest", () => {
  test("dry-run plans every step but executes nothing", async () => {
    const { run, calls } = scriptedRun([]);
    const r = await openAgentPullRequest({ target: "/tmp/x", agentName: "a", dryRun: true }, run);
    assert.equal(r.ran, false);
    assert.equal(calls.length, 0, "no command should actually run in dry-run");
    assert.equal(r.steps.length, 4);
    assert.equal(r.repoUrl, null);
    assert.match(r.note, /dry-run/);
  });

  test("runs the full sequence in order, then captures the repo URL", async () => {
    // 4 plan steps all succeed, then `gh repo view` returns the URL.
    const { run, calls } = scriptedRun([ok, ok, ok, ok, { code: 0, stdout: "https://github.com/h/invoice-agent\n", stderr: "" }]);
    const r = await openAgentPullRequest({ target: "/repo", agentName: "invoice-agent" }, run);
    assert.equal(r.ran, true);
    assert.equal(r.repoUrl, "https://github.com/h/invoice-agent");
    assert.equal(r.steps.length, 4);
    assert.ok(r.steps.every((s) => s.code === 0));
    // every command ran in the scaffolded target dir, in order, ending with the URL probe
    assert.equal(calls.length, 5);
    assert.ok(calls.every((c) => c.cwd === "/repo"));
    assert.deepEqual(calls[0], { cmd: "git", args: ["init", "-b", "scaffold/initial"], cwd: "/repo" });
    assert.deepEqual(calls[4]!.args, ["repo", "view", "--json", "url", "-q", ".url"]);
  });

  test("stops at the first failing command and surfaces it (gh not authenticated)", async () => {
    // git init/add/commit succeed; `gh repo create` fails.
    const { run, calls } = scriptedRun([ok, ok, ok, { code: 1, stdout: "", stderr: "gh: not logged in" }]);
    const r = await openAgentPullRequest({ target: "/repo", agentName: "a" }, run);
    assert.equal(r.ran, true);
    assert.equal(r.repoUrl, null);
    assert.equal(r.steps.length, 4, "should stop AT the failing step, not continue");
    assert.equal(r.steps[3]!.code, 1);
    assert.match(r.note, /failed at: gh repo/);
    assert.match(r.note, /not logged in/);
    assert.equal(calls.length, 4, "must not probe for a URL after a failure");
  });

  test("a created repo whose URL probe fails still reports success (url unavailable)", async () => {
    const { run } = scriptedRun([ok, ok, ok, ok, { code: 1, stdout: "", stderr: "no view" }]);
    const r = await openAgentPullRequest({ target: "/repo", agentName: "a" }, run);
    assert.equal(r.ran, true);
    assert.equal(r.repoUrl, null);
    assert.match(r.note, /url unavailable/);
  });
});
