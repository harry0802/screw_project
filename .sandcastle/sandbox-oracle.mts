// 沙盒專用的臨時 Oracle：每次 sandcastle 開工起一顆、收工刪掉，讓 agent 能跑 laravel 的 PHPUnit。
// 研究依據：docs/research/sandcastle-沙盒跑PHPUnit與Oracle.md
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";

//! alias 必須是 docker-webapp-db，AppServiceProvider 的 migrate 守衛只認這個 host
const DB_ALIAS = "docker-webapp-db";
//* 跟正式庫同為 11g，新版才有的 SQL 寫法在沙盒就會報錯，不會拖到正式機才壞
const ORACLE_IMAGE = "gvenzl/oracle-xe:11-slim-faststart";
const ORACLE_PORT = "1521";
const ORACLE_SERVICE = "XE";
//! XE 11g 的 SGA 走 /dev/shm，docker 預設 64MB 開不起來
const ORACLE_SHM_SIZE = "1g";
const NAME_PREFIX = "sandcastle-oracle-";
const READY_TIMEOUT_MS = 5 * 60_000;
const READY_POLL_MS = 3_000;
const HEALTHY = "healthy";
//* 正式機與其他外部 DB 一律指到無效 host，agent 就算讀到 laravel/.env 的帳密也連不出去（淺擋）
const BLOCKED_HOST = "blocked.invalid";
const BLOCKED_HOST_KEYS = [
  "DB_TIPTOP_HOST",
  "DB_TIPTOP_TEST_HOST",
  "DB_WEBAPP_PROD_HOST",
  "DB_HR_HOST",
  "DB_WIP_HOST",
  "DB_CONMAS_HOST",
  "DB_OLD_ERP_HOST",
  "DB_TRIGGER_ROTARY_PART_HOST",
] as const;

export const SETUP_TIMEOUT_MS = 15 * 60_000;

//* 有先後順序的步驟要串成一條（同一個 hook 點的多條指令會並行）；每次迭代都會重跑，每一步都必須冪等
export const LARAVEL_SETUP = [
  "cd laravel",
  "composer install --no-interaction --no-progress",
  "php artisan app:setup-hr-tw-schema",
  //* 改外部系統（沙盒連不到）的 migration 先記成已跑，不然 migrate 會卡在連線失敗
  "php artisan app:skip-external-migrations",
  "php artisan migrate --database=webapp --force",
  "php artisan app:setup-hr-tw-schema --after-migrate",
  //* 空庫補上 Feature test 預設存在的使用者、排程、排班主檔
  "php artisan db:seed --class=SandcastleBaselineSeeder --force",
].join(" && ");

export interface SandboxOracle {
  network: string;
  env: Record<string, string>;
  stop: () => void;
}

//* 字母開頭、純英數，避開 Oracle 密碼的特殊字元問題
function randomPassword(prefix: string): string {
  return `${prefix}${randomBytes(12).toString("hex")}`;
}

function docker(args: string[], env?: NodeJS.ProcessEnv): string {
  return execFileSync("docker", args, { encoding: "utf8", env }).trim();
}

function quietDocker(args: string[]) {
  try {
    execFileSync("docker", args, { stdio: "ignore" });
  } catch {
    // 已經不存在就算了
  }
}

//* Ctrl+C 時 finally 不一定跑得到，開工前先清掉上一輪殘留
function removeLeftovers() {
  const containers = docker(["ps", "-aq", "--filter", `name=^${NAME_PREFIX}`]);
  if (containers) quietDocker(["rm", "-f", "-v", ...containers.split("\n")]);
  const networks = docker(["network", "ls", "-q", "--filter", `name=^${NAME_PREFIX}`]);
  if (!networks) return;
  //* 上一輪若沒跑到收工，開發庫還掛在這張網路上，不先斷開就刪不掉
  networks.split("\n").forEach((network) => {
    const attached = docker(["network", "inspect", "-f", "{{range $id, $c := .Containers}}{{$id}} {{end}}", network]);
    attached.split(" ").filter(Boolean).forEach((container) => quietDocker(["network", "disconnect", "-f", network, container]));
  });
  quietDocker(["network", "rm", ...networks.split("\n")]);
}

async function waitHealthy(name: string) {
  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (docker(["inspect", "-f", "{{.State.Health.Status}}", name]) === HEALTHY) return;
    await sleep(READY_POLL_MS);
  }
  throw new Error(`臨時 Oracle ${name} 在 ${READY_TIMEOUT_MS / 1000} 秒內沒有 healthy`);
}

function buildEnv(passwords: { system: string; webapp: string; hrTw: string }) {
  const oracle = (prefix: string, username: string, password: string) => ({
    [`${prefix}_HOST`]: DB_ALIAS,
    [`${prefix}_PORT`]: ORACLE_PORT,
    [`${prefix}_SERVICE_NAME`]: ORACLE_SERVICE,
    [`${prefix}_USERNAME`]: username,
    [`${prefix}_PASSWORD`]: password,
  });
  return {
    //* 對齊 docker-dev：.env.docker 的 DB_CONNECTION=webapp 會蓋掉 phpunit.xml 的 sqlite
    DB_CONNECTION: "webapp",
    ...oracle("DB_WEBAPP", "webapp", passwords.webapp),
    ...oracle("DB_HR_TW_LOCAL", "HR_TW", passwords.hrTw),
    ...oracle("DB_ORACLE_ADMIN_LOCAL", "system", passwords.system),
    //! 共用的 storage/logs 被 uid 1000 建檔後，docker-dev 的 php-fpm 會 chmod 失敗回 500
    LOG_CHANNEL: "null",
    ...Object.fromEntries(BLOCKED_HOST_KEYS.map((key) => [key, BLOCKED_HOST])),
  };
}

//! 沙盒絕不能接 docker-dev 的 devnet：那邊的 docker-webapp-db 是開發資料庫，migrate 會寫進去
export async function startSandboxOracle(): Promise<SandboxOracle> {
  removeLeftovers();
  const name = `${NAME_PREFIX}${randomBytes(4).toString("hex")}`;
  const passwords = {
    system: randomPassword("S"),
    webapp: randomPassword("W"),
    hrTw: randomPassword("H"),
  };
  const stop = () => {
    quietDocker(["rm", "-f", "-v", name]);
    quietDocker(["network", "rm", name]);
  };

  docker(["network", "create", name]);
  try {
    // -e NAME 不帶值：密碼從 docker CLI 自己的環境變數取，不會出現在主機 ps 的參數裡
    docker(
      [
        "run", "-d", "--name", name,
        "--network", name, "--network-alias", DB_ALIAS, "--shm-size", ORACLE_SHM_SIZE,
        "-e", "ORACLE_PASSWORD", "-e", "APP_USER=webapp", "-e", "APP_USER_PASSWORD",
        "--health-cmd", "healthcheck.sh", "--health-interval", "5s",
        "--health-timeout", "5s", "--health-retries", "60",
        ORACLE_IMAGE,
      ],
      { ...process.env, ORACLE_PASSWORD: passwords.system, APP_USER_PASSWORD: passwords.webapp }
    );
    await waitHealthy(name);
  } catch (error) {
    stop();
    throw error;
  }

  return { network: name, env: buildEnv(passwords), stop };
}
