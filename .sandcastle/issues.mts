import { readFileSync } from "node:fs";

export interface GithubIssue {
  number: number;
  title: string;
  labels: Array<{ name: string }>;
}

const CONTEXT_PREFIX = "context:";
const LARAVEL_CONTEXT = `${CONTEXT_PREFIX}laravel`;
//* GitHub 預設一頁 30 筆，開著的票超過就會漏看
const ISSUES_PER_PAGE = 100;

export function loadEnv(): void {
  const lines = readFileSync(".sandcastle/.env", "utf-8").split("\n");
  for (const line of lines) {
    const match = /^([A-Z_]+)=(.*)$/.exec(line.trim());
    if (!match) continue;
    const [, key, value] = match;
    process.env[key] ??= value;
  }
}

async function githubGet<T>(path: string): Promise<T> {
  const url = `https://api.github.com/repos/${process.env.GITHUB_ISSUES_REPO}${path}`;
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
  return res.json();
}

export async function fetchOpenIssues(): Promise<GithubIssue[]> {
  const issues = await githubGet<GithubIssue[]>(
    `/issues?state=open&per_page=${ISSUES_PER_PAGE}`,
  );
  // GitHub's issues endpoint also returns pull requests — filter those out.
  return issues.filter((issue) => !("pull_request" in issue));
}

export function contextLabel(issue: GithubIssue): string {
  const label = issue.labels.find((l) => l.name.startsWith(CONTEXT_PREFIX));
  return label ? label.name.replace(CONTEXT_PREFIX, "") : "?";
}

//* 指定的是母票時，agent 實際做的是子票，所以子票的 label 也要算
async function fetchTargetWithChildren(targetIssue: string): Promise<GithubIssue[]> {
  const [target, children] = await Promise.all([
    githubGet<GithubIssue>(`/issues/${targetIssue}`),
    githubGet<GithubIssue[]>(`/issues/${targetIssue}/sub_issues?per_page=${ISSUES_PER_PAGE}`),
  ]);
  return [target, ...children];
}

/**
 * 這次 sandcastle 會不會碰到 laravel：指定票就看那張和它子票的 label（開著或已關都算，重驗舊票也要有後端）；
 * 自動挑票則只要還有開著的 laravel 票就算會（agent 可能挑到它）。查不到 label 時保守回 true，寧可多起一顆 Oracle。
 */
export async function needsLaravelTests(targetIssue: string): Promise<boolean> {
  try {
    loadEnv();
    const candidates = targetIssue
      ? await fetchTargetWithChildren(targetIssue)
      : await fetchOpenIssues();
    return candidates.some((issue) => issue.labels.some((l) => l.name === LARAVEL_CONTEXT));
  } catch (error) {
    console.warn(`查不到 issue label，照樣啟動臨時 Oracle：${(error as Error).message}`);
    return true;
  }
}
