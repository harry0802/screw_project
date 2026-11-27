import { spawnSync } from "node:child_process";

import { setTimeout as sleep } from "node:timers/promises";

import { run, claudeCode, type RunOptions } from "@ai-hero/sandcastle";
import { docker } from "@ai-hero/sandcastle/sandboxes/docker";

import { attachDevReadonly, type DevReadonly } from "./dev-readonly.mts";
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
//
// Force a production → dev DB sync even if one ran in the last 12 hours (flag can go anywhere):
//   npx tsx .sandcastle/main.mts 12 --sync

const FORCE_SYNC_FLAG = "--sync";
const cliArgs = process.argv.slice(2);
const [targetIssue = "", iterationsArg] = cliArgs.filter((arg) => !arg.startsWith("--"));
const maxIterations = Number(iterationsArg) || 30;
const forceSync = cliArgs.includes(FORCE_SYNC_FLAG);

//* 只重試暫時性錯誤：連不上 API，或 agent 做完一張票卻沒結束（閒置逾時）；其他錯誤照樣直接停
//? agent 沒輸出完成訊號時 sandcastle 不會強制收尾，claude 做完不退出就只能等到閒置逾時
const RETRYABLE_ERROR_PATTERN =
  /EAI_AGAIN|ENOTFOUND|ECONNRESET|ETIMEDOUT|ECONNREFUSED|Can't reach the API server|Agent idle for/;
const RETRY_LIMIT = 3;
const RETRY_DELAY_MS = 60_000;

//* 這天以前結案的票不報 KPI
const GLPI_REPORT_SINCE = "2026-11-17";
const GLPI_SCRIPT = `${process.env.HOME}/.claude/skills/glpi-kpi/scripts/glpi-report.sh`;
//* 無人值守，只放行報工需要的指令；payload 寫在 /tmp 底下的 scratchpad
const GLPI_ALLOWED_TOOLS = [
  `Bash(${GLPI_SCRIPT}:*)`,
  "Bash(~/.claude/skills/glpi-kpi/scripts/glpi-report.sh:*)",
  "Bash(gh issue view:*)",
  "Bash(git log:*)",
  "Read",
  //* 檔案規則要用 Edit（涵蓋 Write）；// 開頭才是絕對路徑，單一 / 會被當成相對專案根目錄
  "Edit(//tmp/**)",
];

const TERMINAL_BELL = "\x07";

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
let devReadonly: DevReadonly | null = null;
try {
  devReadonly = oracle ? attachDevReadonly(oracle.network, { forceSync }) : null;
  const options: RunOptions = {
    agent: claudeCode("claude-opus-5-5", { effort: "medium" }),
    sandbox: docker({
      groups: [APACHE_GID],
      env: { ...LARAVEL_CACHE_ENV, ...oracle?.env, ...devReadonly?.env },
      ...(oracle && { network: oracle.network }),
    }),
    hooks: oracle
      ? { sandbox: { onSandboxReady: [{ command: LARAVEL_SETUP, timeoutMs: SETUP_TIMEOUT_MS }] } }
      : undefined,
    promptFile: "./.sandcastle/prompt.md",
    promptArgs: {
      TARGET_ISSUE: targetIssue,
      LARAVEL_TESTS: oracle ? "available" : "unavailable",
      DEV_READONLY: devReadonly ? "available" : "unavailable",
    },
    maxIterations,
  };
  await runWithRetry(options);
} finally {
  //! 先斷開開發庫，臨時 Oracle 的網路上還掛著它就刪不掉
  devReadonly?.detach();
  oracle?.stop();
  reportKpi();
  ringTerminalBell();
}

//* 暫時性錯誤就重開一輪：做到一半的改動還在 bind-mount 的 repo 裡，重開後 agent 會看到接著做
async function runWithRetry(options: RunOptions, attempt = 1): Promise<void> {
  try {
    await run(options);
  } catch (error) {
    const message = String((error as Error)?.message ?? error);
    if (attempt > RETRY_LIMIT || !RETRYABLE_ERROR_PATTERN.test(message)) throw error;
    console.warn(`暫時性錯誤，${RETRY_DELAY_MS / 1000} 秒後重開（第 ${attempt}/${RETRY_LIMIT} 次）：${message.split("\n")[0]}`);
    await sleep(RETRY_DELAY_MS);
    return runWithRetry(options, attempt + 1);
  }
}

//* 跑完（含出錯）響一聲，人在別的視窗也知道 AFK 結束了；聲音由使用者那端的終端機發出
function ringTerminalBell() {
  process.stdout.write(TERMINAL_BELL);
}

//* 報工在本機跑、不在沙盒：glpi-kpi 服務（localhost:5185）和 skill 都只在本機
//* 放在 finally：中途出錯也照報；pending 只列沒貼 glpi-reported 的已關票，一票一張、不會重報，上一輪漏報的也會補上
function reportKpi() {
  spawnSync("claude", ["-p", `/glpi-kpi --auto ${GLPI_REPORT_SINCE}`, "--allowedTools", ...GLPI_ALLOWED_TOOLS], {
    stdio: "inherit",
  });
}
