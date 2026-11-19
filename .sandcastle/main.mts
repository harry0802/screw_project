import { spawnSync } from "node:child_process";

import { run, claudeCode } from "@ai-hero/sandcastle";
import { docker } from "@ai-hero/sandcastle/sandboxes/docker";

import { needsLaravelTests } from "./issues.mts";
import { LARAVEL_SETUP, SETUP_TIMEOUT_MS, startSandboxOracle } from "./sandbox-oracle.mts";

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

//! 沙盒是 bind-mount 本機 repo，bootstrap/cache 跟 dev 容器共用一份。沙盒 composer install 帶 dev 套件（如 Pail），
//! 寫進共用的套件清單後，dev 容器（--no-dev）開機就找不到 PailServiceProvider；所以沙盒的 Laravel 快取一律寫到容器內的 /tmp。
const LARAVEL_CACHE_ENV = {
  APP_PACKAGES_CACHE: "/tmp/laravel-cache-packages.php",
  APP_SERVICES_CACHE: "/tmp/laravel-cache-services.php",
  APP_CONFIG_CACHE: "/tmp/laravel-cache-config.php",
  APP_ROUTES_CACHE: "/tmp/laravel-cache-routes.php",
  APP_EVENTS_CACHE: "/tmp/laravel-cache-events.php",
};

//* 臨時 Oracle（XE 11g）吃約 1GB RAM、開工多等約 20 秒，只有會碰 laravel 的票才起
//* 起在 run() 外面：sandcastle 每次迭代都重建沙盒，臨時 Oracle 跨迭代共用；它沒有收工 hook，所以自己收
const oracle = (await needsLaravelTests(targetIssue)) ? await startSandboxOracle() : null;
try {
  await run({
    agent: claudeCode("claude-opus-5-5", { effort: "medium" }),
    sandbox: docker({
      groups: [APACHE_GID],
      env: { ...LARAVEL_CACHE_ENV, ...oracle?.env },
      ...(oracle && { network: oracle.network }),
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

//* 報工在本機跑、不在沙盒：glpi-kpi 服務（localhost:5185）和 skill 都只在本機，且送單前要人確認
//* skill 的 pending 只列還沒貼 glpi-reported 的已關票，這輪關了幾張都一次報完
spawnSync("claude", ["/glpi-kpi"], { stdio: "inherit" });
