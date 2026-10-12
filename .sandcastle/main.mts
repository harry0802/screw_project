import { run, claudeCode } from "@ai-hero/sandcastle";
import { docker } from "@ai-hero/sandcastle/sandboxes/docker";

import { needsLaravelTests } from "./issues.mts";
import { LARAVEL_SETUP, SETUP_TIMEOUT_MS, startSandboxOracle } from "./sandbox-oracle.mts";

// Blank template: customize this to build your own orchestration.
// Run this with: npx tsx .sandcastle/main.mts
// Or add to package.json scripts: "sandcastle": "npx tsx .sandcastle/main.mts"
//
// Pin a single issue instead of letting the agent pick by priority:
//   npx tsx .sandcastle/main.mts 12
//
// Override the iteration cap (default 30):
//   npx tsx .sandcastle/main.mts 12 5

const targetIssue = process.argv[2] ?? "";
const maxIterations = Number(process.argv[3]) || 30;

//* apache 的 gid：laravel/storage、bootstrap/cache 是 48:48 775，agent 要在這個群組才寫得進去
const APACHE_GID = 48;

//* 臨時 Oracle 吃約 2.4GB RAM、開工多等約 1 分鐘，只有會碰 laravel 的票才起
//* 起在 run() 外面：sandcastle 每次迭代都重建沙盒，臨時 Oracle 跨迭代共用；它沒有收工 hook，所以自己收
const oracle = (await needsLaravelTests(targetIssue)) ? await startSandboxOracle() : null;
try {
  await run({
    agent: claudeCode("claude-sonnet-5-5", { effort: "medium" }),
    sandbox: docker({
      groups: [APACHE_GID],
      ...(oracle && { network: oracle.network, env: oracle.env }),
    }),
    hooks: oracle
      ? { sandbox: { onSandboxReady: [{ command: LARAVEL_SETUP, timeoutMs: SETUP_TIMEOUT_MS }] } }
      : undefined,
    promptFile: "./.sandcastle/prompt.md",
    promptArgs: {
      TARGET_ISSUE: targetIssue,
      LARAVEL_TESTS: oracle ? "available" : "unavailable",
    },
    maxIterations,
  });
} finally {
  oracle?.stop();
}
