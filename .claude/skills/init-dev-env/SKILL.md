---
name: init-dev-env
description: Bootstraps this docker-test sandbox for a brand-new machine/user — clones laravel/work/mes, fills in .env files (auto-generates local sandbox passwords, flags which values must come from a human), runs docker compose up, then runs an automated health check against the running stack. Use when a new user says things like "初始化環境", "幫我把這個環境架起來", "新人上手", "setup this repo", "docker-test 環境檢測", or when onboarding onto this repo for the first time.
---

# Init Dev Env

New-machine bootstrap for `docker-test`, automating README.md's "新人上手" section plus a health check it doesn't cover. Three phases, in order — do not skip ahead on a failed test gate.

## Phase 0 — Preflight (read-only)

Check before touching anything:
- `git --version`, `docker --version`, `docker compose version` all succeed
- `docker info` succeeds (daemon reachable) — if not, stop, this is the user's environment to fix, not something to work around
- Not already inside `laravel/`/`work/`/`mes/`/`docker-webapp-db` container context — this runs from the `docker-test` scaffold repo root

Report what's missing and stop there; do not attempt to install Docker or start the daemon yourself.

## Phase 1 — Provision

1. **Clone the three app repos** if their directories don't already exist (skip + report if they do — never overwrite existing clones):
   ```sh
   git clone http://192.168.1.14:3000/jacky/laravel.git
   git clone http://192.168.1.14:3000/jacky/work.git
   git clone http://192.168.1.14:3000/jacky/mes.git
   ```

2. **Root `.env`** — `cp .env.example .env` if missing. Only holds `WEBAPP_DB_ORACLE_PASSWORD` / `WEBAPP_DB_APP_PASSWORD`, both local-sandbox-only (not secrets per README). If either is blank, generate a random value yourself (e.g. `openssl rand -hex 16`) and fill it in — don't ask the user to pick one.

3. **`laravel/.env.docker`** — `cp laravel/.env.example laravel/.env.docker` if missing. Its keys split into two groups:
   - **Sandbox-only, safe to auto-fill**: `WEBAPP_DB_ORACLE_PASSWORD`, `WEBAPP_DB_APP_PASSWORD` — generate random values same as step 2.
   - **Real upstream credentials, cannot be auto-filled**: `DB_TIPTOP_*`, `DB_TIPTOP_TEST_*`, `DB_HR_*`, `DB_WIP_*`, `DB_CONMAS_*`, `DB_OLD_ERP_*`. These are read-only connections to real systems — list every blank one and tell the user to get them from a DBA or the repo owner. Do not fabricate placeholder values for these; leave them blank and stop for user input before proceeding to Phase 2 if any are empty (a boot with blank upstream creds will just fail health checks later, wasting the user's time).

Report exactly what was created vs. already existed vs. still needs a human before moving on.

## Phase 2 — Boot + automated health check (test gate)

```sh
docker compose up -d
```

Then verify, don't just assume it worked:

```sh
docker compose ps                                            # every service should be Up/healthy, none Restarting/Exited
docker compose logs laravel-app --tail=50                    # scan for migration errors
docker compose exec laravel-app php artisan migrate:status --database=webapp   # webapp schema migrated
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8081/api/            # expect 2xx/3xx/404, not connection-refused/5xx
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8081/work/
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8081/mes/
```

**Test gate**: all containers `Up`, migration status shows no pending/failed webapp migrations, all three curl checks return a non-5xx/non-connection-refused code. If anything fails, don't retry blindly — read the specific container's logs (`docker compose logs <service>`) and report the actual error; common causes are blank DB creds from Phase 1 or a port already in use on the host (never touch ports 80/443/8080 per README's boundary rules).

Report a final pass/fail summary per check, plus the working URLs (`:8081/api`, `:8081/work/`, `:8081/mes/`) and the HMR command (`docker compose --profile dev up work-dev mes-dev laravel-app docker-webapp-db`) for daily dev use.

## Boundaries (from README.md — do not violate)

- Never touch `/usr/share/nginx/laravel` (production)
- Never bind ports 80/443/8080 (production ports)
- Never run `docker restart`/`docker system prune` globally — this host also runs an unrelated GlitchTip container
- Never run `php artisan migrate --database=webapp` against anything other than the local `docker-webapp-db` sandbox
