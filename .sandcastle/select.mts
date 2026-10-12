import { spawn } from "node:child_process";
import * as p from "@clack/prompts";

import { contextLabel, fetchOpenIssues, loadEnv } from "./issues.mts";

// Interactive picker for `.sandcastle/main.mts`.
// Run with: npx tsx .sandcastle/select.mts

function runSandcastle(target: string): void {
  const args = target
    ? [".sandcastle/main.mts", target]
    : [".sandcastle/main.mts"];
  const child = spawn("npx", ["tsx", ...args], { stdio: "inherit" });
  child.on("exit", (code) => process.exit(code ?? 0));
}

async function main(): Promise<void> {
  loadEnv();
  p.intro("sandcastle — pick a task");

  const spinner = p.spinner();
  spinner.start("Fetching open issues");
  const issues = await fetchOpenIssues();
  spinner.stop(`${issues.length} open issue(s)`);

  if (issues.length === 0) {
    p.outro("No open issues — nothing to pick.");
    return;
  }

  const choice = await p.select({
    message: "Which issue should the agent work on?",
    options: [
      { value: "", label: "Auto (let the agent pick by priority)" },
      ...issues.map((issue) => ({
        value: String(issue.number),
        label: `#${issue.number} [${contextLabel(issue)}] — ${issue.title}`,
      })),
    ],
  });

  if (p.isCancel(choice)) {
    p.cancel("Cancelled.");
    return;
  }

  p.outro(choice ? `Running on #${choice}` : "Running in auto mode");
  runSandcastle(choice);
}

main();
