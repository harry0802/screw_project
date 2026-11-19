// 讓沙盒核對真實數字：開工先把正式資料增量同步進開發庫，再發一組只能 SELECT 的帳號、把開發庫接到這輪的沙盒網路。
// 測試照樣跑臨時 Oracle；開發庫只拿來查，帳號本身沒有寫入權限。
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";

const DEV_APP_CONTAINER = "screw_project-laravel-app-1";
const DEV_DB_CONTAINER = "screw_project-docker-webapp-db-1";
//! 不能叫 docker-webapp-db：沙盒裡那個名字是臨時 Oracle，migrate 守衛只認它
const DEV_DB_ALIAS = "dev-webapp-ro";
const ORACLE_PORT = "1521";
const ORACLE_SERVICE = "XE";
//* 這段時間內同步過（含手動跑的）就不再同步；要最新資料就帶 --sync
const SYNC_FRESH_HOURS = 12;
const HOUR_MS = 60 * 60_000;
//* sync_states.updated_at 是 Laravel 寫的台灣時間（不帶時區），DB 時鐘是 UTC
const APP_TZ_OFFSET = "+08:00";

const READONLY_ACCOUNTS = [
  { envPrefix: "DEV_WEBAPP_RO", user: "WEBAPP_RO", owner: "WEBAPP" },
  { envPrefix: "DEV_HR_TW_RO", user: "HR_TW_RO", owner: "HR_TW" },
] as const;

type ReadonlyAccount = (typeof READONLY_ACCOUNTS)[number];

export interface DevReadonly {
  env: Record<string, string>;
  detach: () => void;
}

function quietDocker(args: string[]) {
  try {
    execFileSync("docker", args, { stdio: "ignore" });
  } catch {
    // 已經斷開或不存在就算了
  }
}

function isRunning(container: string): boolean {
  try {
    return execFileSync("docker", ["inspect", "-f", "{{.State.Running}}", container], { encoding: "utf8" }).trim() === "true";
  } catch {
    return false;
  }
}

function lastSyncedAt(): Date | null {
  const stamp = runSysdba(
    "set heading off feedback off pagesize 0\nselect to_char(max(updated_at), 'YYYY-MM-DD\"T\"HH24:MI:SS') from webapp.sync_states;"
  );
  return stamp ? new Date(`${stamp}${APP_TZ_OFFSET}`) : null;
}

//* 同步失敗不擋開工：資料舊一點只影響核數字，agent 核不到會轉 ready-for-human
function syncFromProd(force: boolean, now = Date.now()) {
  const last = lastSyncedAt();
  if (!force && last && now - last.getTime() < SYNC_FRESH_HOURS * HOUR_MS) {
    console.log(`開發庫 ${last.toISOString()}（UTC）同步過，不到 ${SYNC_FRESH_HOURS} 小時，略過同步（要強制同步就帶 --sync）`);
    return;
  }
  if (!isRunning(DEV_APP_CONTAINER)) {
    console.warn(`${DEV_APP_CONTAINER} 沒在跑，略過正式資料同步，開發庫維持現有資料`);
    return;
  }
  try {
    execFileSync("docker", ["exec", DEV_APP_CONTAINER, "php", "artisan", "app:sync-webapp-from-prod", "--force"], { stdio: "inherit" });
  } catch (error) {
    console.warn(`正式資料同步失敗，開發庫維持現有資料：${(error as Error).message}`);
  }
}

//* 每次都重設密碼、補授權：同步或 migration 新增的表也要讀得到；登入時切 CURRENT_SCHEMA，程式不用帶 schema 前綴
//* 兩個帳號都讀得到兩邊：webapp 的查詢會直接寫 HR_TW.SFB_FILE 這種跨 schema 的表
const READABLE_OWNERS = READONLY_ACCOUNTS.map(({ owner }) => `'${owner}'`).join(", ");

function accountSql({ user, owner }: ReadonlyAccount, password: string): string {
  return `
declare n number; begin
  select count(*) into n from dba_users where username = '${user}';
  if n = 0 then execute immediate 'create user ${user} identified by "${password}"'; end if;
end;
/
alter user ${user} identified by "${password}" account unlock;
grant create session to ${user};
begin
  for o in (select owner, object_name from dba_objects
            where owner in (${READABLE_OWNERS}) and object_type in ('TABLE', 'VIEW') and object_name not like 'BIN$%') loop
    begin
      execute immediate 'grant select on "' || o.owner || '"."' || o.object_name || '" to ${user}';
    exception when others then null;
    end;
  end loop;
end;
/
create or replace trigger sys.${user}_logon after logon on database
begin
  if sys_context('USERENV', 'SESSION_USER') = '${user}' then
    execute immediate 'alter session set current_schema = ${owner}';
  end if;
end;
/`;
}

//* SQL 走 stdin，密碼不會出現在主機 ps 的參數裡
function runSysdba(sql: string): string {
  return execFileSync("docker", ["exec", "-i", DEV_DB_CONTAINER, "sqlplus", "-s", "/", "as", "sysdba"], {
    input: `whenever sqlerror exit failure\n${sql}\nexit\n`,
    encoding: "utf8",
    stdio: ["pipe", "pipe", "inherit"],
  }).trim();
}

function accountEnv({ envPrefix, user }: ReadonlyAccount, password: string): Record<string, string> {
  return {
    [`${envPrefix}_HOST`]: DEV_DB_ALIAS,
    [`${envPrefix}_PORT`]: ORACLE_PORT,
    [`${envPrefix}_SERVICE_NAME`]: ORACLE_SERVICE,
    [`${envPrefix}_USERNAME`]: user,
    [`${envPrefix}_PASSWORD`]: password,
  };
}

//* 收工把帳號鎖起來、斷開網路；Ctrl+C 沒跑到的話，下一輪開工會換新密碼，殘留網路由 sandbox-oracle 清掉
export function attachDevReadonly(network: string, { forceSync = false } = {}): DevReadonly | null {
  if (!isRunning(DEV_DB_CONTAINER)) {
    console.warn(`${DEV_DB_CONTAINER} 沒在跑，這輪沙盒查不到開發庫的真實資料`);
    return null;
  }
  syncFromProd(forceSync);

  const passwords = READONLY_ACCOUNTS.map(() => `R${randomBytes(12).toString("hex")}`);
  runSysdba(READONLY_ACCOUNTS.map((account, i) => accountSql(account, passwords[i])).join("\n"));
  execFileSync("docker", ["network", "connect", "--alias", DEV_DB_ALIAS, network, DEV_DB_CONTAINER]);

  const detach = () => {
    quietDocker(["network", "disconnect", "-f", network, DEV_DB_CONTAINER]);
    try {
      runSysdba(READONLY_ACCOUNTS.map(({ user }) => `alter user ${user} account lock;`).join("\n"));
    } catch {
      // 鎖不到也沒關係，下一輪會換密碼
    }
  };
  const env = Object.assign({}, ...READONLY_ACCOUNTS.map((account, i) => accountEnv(account, passwords[i])));
  return { env, detach };
}
