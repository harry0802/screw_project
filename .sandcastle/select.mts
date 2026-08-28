import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import * as p from "@clack/prompts";

// Interactive picker for `.sandcastle/main.mts`.
// Run with: npx tsx .sandcastle/select.mts

interface GithubIssue {
  number: number;
  title: string;
  labels: Array<{ name: string }>;
}

function loadEnv(): void {
  const lines = readFileSync(".sandcastle/.env", "utf-8").split("\n");
  for (const line of lines) {
    const match = /^([A-Z_]+)=(.*)$/.exec(line.trim());
    if (!match) continue;
    const [, key, value] = match;
    process.env[key] ??= value;
  }
}

async function fetchOpenIssues(): Promise<GithubIssue[]> {
  const url = `https://api.github.com/repos/${process.env.GITHUB_ISSUES_REPO}/issues?state=open`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      Accept: "application/vnd.github+json",
    },
  });
  if (!res.ok)
    throw new Error(
      `${process.env.GITHUB_ISSUES_REPO}: ${res.status} ${res.statusText}`,
    );
  const issues: GithubIssue[] = await res.json();
  // GitHub's issues endpoint also returns pull requests — filter those out.
  return issues.filter((issue) => !("pull_request" in issue));
}

function contextLabel(issue: GithubIssue): string {
  const label = issue.labels.find((l) => l.name.startsWith("context:"));
  return label ? label.name.replace("context:", "") : "?";
}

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
