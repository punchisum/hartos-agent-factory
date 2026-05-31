import { readdir, readFile, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const root = process.cwd();

const requiredSkills = [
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

const requiredTemplates = [
  "agent-intake.md",
  "agent-architecture.md",
  "handover-template.md",
  "supabase-migration-template.sql",
  "trigger-job-template.ts",
  "telegram-command-template.ts",
  "env.example.template",
  "target-repo-AGENTS.md"
];

const ignoredDirs = new Set([".git", "node_modules", "dist"]);
const secretPatterns = [
  /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/,
  /sk-[A-Za-z0-9_-]{20,}/,
  /xox[baprs]-[A-Za-z0-9-]{20,}/,
  /gh[pousr]_[A-Za-z0-9_]{20,}/,
  /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/
];

function fail(message: string): never {
  console.error(`FAIL: ${message}`);
  process.exit(1);
}

async function walk(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    if (ignoredDirs.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...await walk(fullPath));
    } else {
      files.push(fullPath);
    }
  }

  return files;
}

async function main() {
  for (const skill of requiredSkills) {
    const skillDir = path.join(root, "skills", skill);
    const skillFile = path.join(skillDir, "SKILL.md");
    if (!existsSync(skillDir)) fail(`Missing skill folder: ${skill}`);
    if (!existsSync(skillFile)) fail(`Missing SKILL.md for: ${skill}`);

    const body = await readFile(skillFile, "utf8");
    if (!/^---\n[\s\S]*?\n---/.test(body)) fail(`Missing frontmatter: ${skill}`);
    if (!new RegExp(`name:\\s*${skill}`).test(body)) fail(`Missing name frontmatter: ${skill}`);
    if (!/description:\s*.+/.test(body)) fail(`Missing description frontmatter: ${skill}`);
  }

  for (const template of requiredTemplates) {
    if (!existsSync(path.join(root, "templates", template))) fail(`Missing template: ${template}`);
  }

  const gitignorePath = path.join(root, ".gitignore");
  if (!existsSync(gitignorePath)) fail("Missing .gitignore");
  const gitignore = await readFile(gitignorePath, "utf8");
  if (!gitignore.split(/\r?\n/).includes(".env.local")) fail(".env.local is not gitignored");

  const files = await walk(root);
  for (const file of files) {
    const info = await stat(file);
    if (info.size > 1024 * 1024) continue;
    const content = await readFile(file, "utf8");
    for (const pattern of secretPatterns) {
      if (pattern.test(content)) fail(`Secret-looking value found in ${path.relative(root, file)}`);
    }
  }

  console.log("Factory validation passed.");
  console.log(`Skills: ${requiredSkills.length}`);
  console.log(`Templates: ${requiredTemplates.length}`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
