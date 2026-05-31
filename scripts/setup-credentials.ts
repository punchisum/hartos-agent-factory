import { appendFile, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const requiredEnvNames = [
  "SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "TRIGGER_SECRET_KEY",
  "TELEGRAM_BOT_TOKEN",
  "TELEGRAM_ALLOWED_USER_IDS"
];

async function ensureGitignored() {
  const gitignorePath = path.join(root, ".gitignore");
  const current = existsSync(gitignorePath) ? await readFile(gitignorePath, "utf8") : "";
  const lines = new Set(current.split(/\r?\n/).map((line) => line.trim()));
  if (!lines.has(".env.local")) {
    await appendFile(gitignorePath, `${current.endsWith("\n") || current.length === 0 ? "" : "\n"}.env.local\n`);
  }
}

function promptHidden(label: string): Promise<string> {
  return new Promise((resolve) => {
    const stdin = process.stdin;
    const stdout = process.stdout;
    let value = "";

    stdout.write(`${label}: `);
    stdin.setRawMode?.(true);
    stdin.resume();
    stdin.setEncoding("utf8");

    const onData = (char: string) => {
      if (char === "\u0003") process.exit(130);
      if (char === "\r" || char === "\n") {
        stdout.write("\n");
        stdin.setRawMode?.(false);
        stdin.pause();
        stdin.off("data", onData);
        resolve(value.trim());
        return;
      }
      if (char === "\u007f" || char === "\b") {
        value = value.slice(0, -1);
        return;
      }
      value += char;
    };

    stdin.on("data", onData);
  });
}

async function main() {
  await ensureGitignored();

  const lines: string[] = [];
  for (const name of requiredEnvNames) {
    const value = await promptHidden(name);
    if (value) lines.push(`${name}=${value}`);
  }

  await writeFile(path.join(root, ".env.local"), `${lines.join("\n")}\n`, { mode: 0o600 });
  const missing = requiredEnvNames.filter((name) => !lines.some((line) => line.startsWith(`${name}=`)));

  console.log(".env.local written.");
  if (missing.length > 0) {
    console.log(`Missing values: ${missing.join(", ")}`);
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
