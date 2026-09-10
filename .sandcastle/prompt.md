# ISSUES

Issues live in a single GitHub repo: `$GITHUB_ISSUES_REPO`. This repo tracks work across all three frontend projects (`laravel/`, `mes/`, `work/`) — each issue is labeled with its context (`context:laravel`, `context:mes`, or `context:work`); that label tells you which project the task belongs to.

Here are the open issues:
!`gh issue list --repo "$GITHUB_ISSUES_REPO" --state open --json number,title,body,comments,labels`

To view a single issue: `gh issue view <number> --repo "$GITHUB_ISSUES_REPO"`
To close an issue: `gh issue close <number> --repo "$GITHUB_ISSUES_REPO"`
To comment on an issue: `gh issue comment <number> --repo "$GITHUB_ISSUES_REPO" --body "<comment text>"`

# ENVIRONMENT LIMITS — READ BEFORE PICKING A TASK

This sandbox has no PHP/Composer/Oracle client of its own — but it *can* drive the host's Docker daemon (Docker-outside-of-Docker: `.sandcastle/main.mts` bind-mounts `/var/run/docker.sock`, `.sandcastle/Dockerfile` installs the `docker`/`docker compose` CLI). That means `context:laravel` work is reachable **only through the root `docker-compose.yml` stack**, and only for code that touches the `webapp` connection.

**Why this specific carve-out and not "laravel is fine now"**: per `README.md`'s "DB 連線策略" table, `webapp` runs entirely inside a local, disposable `docker-webapp-db` (Oracle Free) container — no factory/internal network needed. `tiptop`/`hr`/`wip`/`conmas`/`old_erp` are the opposite: they reuse real production credentials over the internal network, which this sandbox cannot reach and must not be given credentials for. So:

- An issue whose changes are confined to `webapp`-backed code (the `daily_schedules`/`zones`/`shift_presets`/`schedule_templates`/`attendance_exceptions`/`roles`/`task_tags`/`departments` tables and anything built on them — this is true of essentially all `staff-schedule` work) is **in reach**.
- An issue that needs `tiptop`/`hr`/`wip`/`conmas`/`old_erp` (read or write) is **out of reach** — skip it, do not attempt to source real credentials for it.
- When unsure which an issue needs, check which DB connection(s) the migrations/queries it touches actually use — don't guess from the issue title alone.

**How to bring the backend up, for an in-reach issue:**

```bash
# from the repo root (where docker-compose.yml lives)
export COMPOSE_PROJECT_NAME=sandcastle-$(date +%s)   # avoid clashing with anyone's own local docker-test session
[ -f laravel/.env.docker ] || cp laravel/.env.example laravel/.env.docker  # gitignored, won't exist yet in a fresh sandbox
grep -q WEBAPP_DB_ORACLE_PASSWORD laravel/.env.docker || echo "WEBAPP_DB_ORACLE_PASSWORD=sandcastle_local" >> laravel/.env.docker
grep -q WEBAPP_DB_APP_PASSWORD laravel/.env.docker || echo "WEBAPP_DB_APP_PASSWORD=sandcastle_local" >> laravel/.env.docker
docker compose up -d docker-webapp-db laravel-app   # skip edge-nginx/work-dev/mes-dev, not needed for backend tests
# docker-webapp-db's healthcheck can take a couple of minutes on first boot (Oracle Free) — poll, don't assume it's instant:
docker compose ps docker-webapp-db   # wait for "healthy" before running tests
docker compose exec laravel-app php artisan test   # or --filter for a narrower run
docker compose down -v   # tear down before you finish this iteration — don't leave it running for the next one
```

If `docker compose up` fails with a socket permission error, that's the placeholder `docker` group GID in `.sandcastle/Dockerfile` not matching this host's real one — note that in your commit/issue comment rather than trying to fix the Dockerfile yourself mid-task (that's infra work, not the ticket you picked).

**This whole path is new and not yet proven end-to-end** — if it fails in a way that isn't the GID issue above, don't sink the iteration into debugging the Docker/Compose plumbing itself; leave a clear comment on the issue describing exactly what failed and fall back to skipping `context:laravel` issues for this run, same as before.

**`context:mes`/`context:work` issues remain the reliable path** — frontend-only, verified with `pnpm run test`/`pnpm run typecheck`, no backend required thanks to MSW mocks. If a `context:mes`/`context:work` issue is blocked by an unfinished `context:laravel` issue (check the issue body's "Blocked by" references), skip it too and move to the next candidate.

If, after filtering by the above, there is no eligible open issue left to work on, treat this the same as an empty issue list (see COMPLETION SIGNAL below).

# TASK SELECTION

TARGET_ISSUE: {{TARGET_ISSUE}}

If `TARGET_ISSUE` above is non-empty (an issue number, e.g. `12`), skip the priority list entirely — view that single issue with the view command above and work on it, UNLESS it needs a non-`webapp` connection (`tiptop`/`hr`/`wip`/`conmas`/`old_erp`) per ENVIRONMENT LIMITS above, in which case stop and explain in your final output that this issue is out of reach in this sandbox rather than attempting it.

Otherwise, pick the next task from the issues that survive the ENVIRONMENT LIMITS filter above. Prioritize tasks in this order:

1. Critical bugfixes
2. Development infrastructure
   Getting development infrastructure like tests and types and dev scripts ready is an important precursor to building features.
3. Tracer bullets for new features
   Tracer bullets are small slices of functionality that go through all layers of the system, allowing you to test and validate your approach early. This helps in identifying potential issues and ensures that the overall architecture is sound before investing significant time in development.
   TL;DR - build a tiny, end-to-end slice of the feature first, then expand it out.
4. Polish and quick wins
5. Refactors

# EXPLORATION

Explore the repo. Use the issue's `context:*` label to know whether the task belongs to `laravel/`, `mes/`, or `work/`.

# IMPLEMENTATION

Complete the task.

# FEEDBACK LOOPS

`mes/` and `work/` are independent frontend projects, each with its own package.json. There is no root-level test/typecheck script — always `cd` into the project(s) your changes touched before running anything.

Before committing, for each project you modified:

- `mes/` or `work/` — run `pnpm run test` and `pnpm run typecheck` inside that directory.
- `laravel/` — bring up `docker-webapp-db`/`laravel-app` and run `docker compose exec laravel-app php artisan test` as described in ENVIRONMENT LIMITS above. Only meaningful for changes confined to the `webapp` connection; anything touching `tiptop`/`hr`/`wip`/`conmas`/`old_erp` is out of reach here and you should not have picked that issue in the first place.

# COMMIT

Make a git commit. The commit message must:

1. Include key decisions made
2. Include files changed
3. Blockers or notes for next iteration

# THE ISSUE

If the task is complete, close the original GitHub issue (using the close command above).
If the task is not complete, leave a comment on the GitHub issue with what was done (using the comment command above).

# COMPLETION SIGNAL

The open-issues list above was fetched at the START of this iteration, before you did any work. Look at it now, before doing anything else:

- If it is EMPTY (no open issues to work on), do nothing else and output `<promise>COMPLETE</promise>` (this is sandcastle's completion signal — using different wording here will not stop the loop).
- If it is NOT empty, pick and complete exactly one task as instructed below, then just stop normally. Do NOT output `<promise>COMPLETE</promise>` in this case, even though the task you picked is now done — finishing your one task is not the same as "all tasks are complete." Other open issues (including any you're blocked by, or blocked on) may still remain for the next iteration to pick up. The next iteration will re-fetch the issue list and decide for itself.

# FINAL RULES

ONLY WORK ON A SINGLE TASK. If you receive a multi-phase plan, only work on a single phase of that plan.

Never output the completion signal just because you personally finished your one task — see COMPLETION SIGNAL above for the actual rule.
