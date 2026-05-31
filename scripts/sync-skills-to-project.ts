import { cp, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const defaultSkills = [
  "agent-factory",
  "system-architect",
  "supabase-rpc-builder",
  "trigger-job-builder",
  "telegram-command-builder",
  "verification-loop",
  "security-review",
  "handover-writer",
  "incident-repair",
  "credential-manager"
];

function parseArgs() {
  const args = process.argv.slice(2);
  const target = args[0];
  const skillArg = args.find((arg) => arg.startsWith("--skills="));
  const skills = skillArg ? skillArg.replace("--skills=", "").split(",").map((s) => s.trim()).filter(Boolean) : defaultSkills;
  if (!target) {
    throw new Error("Usage: npm run sync-skills -- <target-repo-path> --skills skill-a,skill-b");
  }
  return { target: path.resolve(root, target), skills };
}

async function main() {
  const { target, skills } = parseArgs();
  const targetSkillsDir = path.join(target, ".agents", "skills");
  await mkdir(targetSkillsDir, { recursive: true });

  for (const skill of skills) {
    const source = path.join(root, "skills", skill);
    if (!existsSync(source)) throw new Error(`Unknown skill: ${skill}`);
    await cp(source, path.join(targetSkillsDir, skill), { recursive: true, force: true });
  }

  console.log(`Synced ${skills.length} skills to ${targetSkillsDir}`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
