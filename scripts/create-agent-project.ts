import { cp, mkdir, writeFile } from "node:fs/promises";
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
  "credential-manager"
];

function parseArgs() {
  const args = process.argv.slice(2);
  const target = args[0];
  const skillArg = args.find((arg) => arg.startsWith("--skills="));
  const skills = skillArg ? skillArg.replace("--skills=", "").split(",").map((s) => s.trim()).filter(Boolean) : defaultSkills;
  if (!target) {
    throw new Error("Usage: npm run create-agent -- <target-project-path> --skills skill-a,skill-b");
  }
  return { target: path.resolve(root, target), skills };
}

async function main() {
  const { target, skills } = parseArgs();

  await mkdir(target, { recursive: true });
  await mkdir(path.join(target, ".agents", "skills"), { recursive: true });
  await mkdir(path.join(target, "docs"), { recursive: true });
  await mkdir(path.join(target, "src"), { recursive: true });
  await mkdir(path.join(target, "supabase", "migrations"), { recursive: true });
  await mkdir(path.join(target, "templates"), { recursive: true });

  await cp(path.join(root, "templates", "target-repo-AGENTS.md"), path.join(target, "AGENTS.md"), { force: true });
  await cp(path.join(root, "templates", "env.example.template"), path.join(target, ".env.example"), { force: true });
  await cp(path.join(root, "templates"), path.join(target, "templates"), { recursive: true, force: true });

  for (const skill of skills) {
    const source = path.join(root, "skills", skill);
    if (!existsSync(source)) throw new Error(`Unknown skill: ${skill}`);
    await cp(source, path.join(target, ".agents", "skills", skill), { recursive: true, force: true });
  }

  await writeFile(path.join(target, ".gitignore"), ".env\n.env.local\n.env.production\n.env.*.local\nnode_modules/\ndist/\n*.log\n");
  await writeFile(path.join(target, "README.md"), "# HartOS Agent Project\n\nScaffolded from HartOS Agent Factory.\n\nStart with `templates/agent-intake.md`, then write architecture, data model, jobs, interface, security review, verification, and handover.\n");
  await writeFile(path.join(target, "docs", "HANDOVER.md"), "# Handover\n\nNo handover yet.\n");
  await writeFile(path.join(target, "src", ".gitkeep"), "");
  await writeFile(path.join(target, "supabase", "migrations", ".gitkeep"), "");

  console.log(`Created agent project at ${target}`);
  console.log(`Copied ${skills.length} skills.`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
