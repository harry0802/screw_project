---
name: docker-dev-workflow
description: Runs this repo's test-gated docker-dev-to-prod workflow — Stage 1 (analyze via the read-only dev-only-file health check, execute the protected pull of main into feature/docker-setup, then verify no protected/dev-only file was broken) followed by Stage 2 (walk DEPLOY-SAFETY-HANDBOOK.md's merge/deploy checklist toward main/production). Each sub-stage must pass its own test before the next starts. Use when the user wants to sync feature/docker-setup with main without losing local schema/docker/env, wants a maintenance/health-check pass on the dev-only protection mechanism, or wants to safely merge/deploy docker-test changes toward production.
---

# Docker Dev Workflow

Three sequential stages. Each stage ends before the next starts, and **you must always wait for the user's explicit go-ahead before starting the next stage** — even if their reply to the current stage's report sounds like approval to continue, treat it as resolving that stage only, not as permission for the next one, unless they say so explicitly. Do not skip ahead, and do not silently combine stages.

## Stage 1 — Pull `origin/main` into `feature/docker-setup` without losing local-only stuff

Local schema, docker config, and `.env.docker` must never be silently overwritten by a merge. This stage has three sub-stages, each gated on the previous one passing its own test — do not advance to the next sub-stage until the current one is verified safe. Each sub-stage's result must be reported to the user before moving to the next.

### 1a. 分析 — read-only health check before touching anything

Run the health check defined in `laravel/scripts/ai-maintenance-prompt.md` verbatim — it is a fixed, read-only checklist (hook install state, `.merge-protect` coverage, glob pathspec limits, `safe-merge.sh`/`restore-protected.sh` logic, `safe-pull.sh` config scan, doc consistency).

Rules:
- Read-only. Do not modify `.merge-protect`, hooks, or any script during this sub-stage, even if you spot something to fix.
- Produce the report in the exact structured format specified in that file.
- **Test gate**: hooks must be installed and match `.githooks/*` (item 1 of the checklist), and `.merge-protect` must have no zombie entries pointing at files that no longer exist. If either fails, stop and fix/report before proceeding — pulling with a broken/stale protection list risks silently deleting dev-only files.
- Present the report, then **stop and wait for explicit go-ahead** before starting 1b.

### 1b. 執行 — run the protected merge

```sh
cd laravel
./scripts/install-hooks.sh      # only if first clone, or .githooks/* changed since last run
./scripts/safe-merge.sh origin/main
```

This auto-protects everything listed in `laravel/.merge-protect` (dev-only sandbox commands, docker files, sandbox migrations) during the merge, and prints only the conflicts that genuinely need a human decision (usually `.env.example`, `config/database.php`). Resolve those, `git add`, then `git commit --no-edit`.

Full mechanics: `laravel/scripts/README.md` section A.

Report what `safe-merge.sh` printed (protected files restored, remaining conflicts and how you resolved them), then proceed directly to 1c — the merge is not considered done until 1c's test passes.

### 1c. 測試 — verify no protected/dev-only file was broken by the pull

After the merge commit lands, confirm nothing in `.merge-protect` was silently lost or altered:

```sh
cd laravel
git status                                  # must be clean, no stray unmerged/missing paths
while read -r path; do [ -e "$path" ] || echo "MISSING: $path"; done < .merge-protect
git diff HEAD~1 -- $(cat .merge-protect) 2>/dev/null   # protected files should show no unexpected diff from the pull
docker compose config >/dev/null && echo "compose config OK"   # docker/env files still parse
```

Also spot-check that the sandbox still boots cleanly (`docker compose up -d` if not already running, then `docker compose ps`) so a bad merge doesn't surface only at container start.

**Test gate**: if anything under `.merge-protect` is missing, unexpectedly diffed, or the sandbox fails to start, stop — do not proceed. Use `./scripts/restore-protected.sh` to recover, or `git status`/`git log` to investigate; never `git reset --hard`/`push --force` to paper over it without the user's explicit sign-off.

Report the verification result, then **stop and wait for explicit go-ahead** before starting Stage 2. `feature/docker-setup` and its sandbox are the only things touched in Stage 1 — nothing here reaches `main` or production.

## Stage 2 — Safe merge/deploy checklist (only after explicit go-ahead)

Once the user explicitly tells you to proceed to Stage 2, walk `DEPLOY-SAFETY-HANDBOOK.md` 第九節「安全合併／部署檢查清單」item by item, in order. Each of its four 階段 is itself a test gate — do not move to the next 階段 until the current one's checks pass:

1. **階段一**（合併前，清乾淨危險項目）— confirm dangerous commands are guarded or in `.merge-protect`; confirm `.env.docker`/test secrets are gitignored.
2. **階段二**（跟正式環境核對）— check prod `git status` is clean, confirm any `env()` keys are covered, flag nginx/permission/PHP-extension changes for manual review.
3. **階段三**（實際合併）— first settle the scope: **有沒有忘記合併的**. `feature/docker-setup` vs `main` is not enough — backend work often sits on a local-only dev branch (not pushed, not merged into docker-setup) while the matching mes/work frontend is already on their `main` and possibly live. Check every laravel branch (local + remote, especially the one currently checked out) for non-protected content `main` lacks, then check whether `mes`/`work` `origin/main` already ship features that call it (same issue numbers, endpoints, query params). Anything the live frontend depends on is in scope; say what is left out and why. Compare by content, not commit subjects (main receives squashed batches): dry-run the picks onto `origin/main` in a throwaway worktree and diff non-protected files against the source branch. Then confirm docker testing done, PR/review done, merge via `git cherry-pick` (never a full branch merge — dev-only files must stay out of `main`), record prod's current commit hash, run `./laravel/scripts/safe-pull.sh main` on prod, decide migration execution manually (never auto-run).
4. **階段四**（拉下來之後）— verify prod via the existing baseline check (e.g. curl), know the rollback command using the recorded commit hash if something breaks.

For each checklist item: state what you checked/did and the result. Anything requiring a destructive or production-affecting action (running `safe-pull.sh` on prod, `git cherry-pick` onto `main`, running `migrate --force`, any rollback) requires explicit user confirmation before you execute it — per this repo's standing rule, never push/merge/deploy without being asked. Do not skip a checklist item; if one doesn't apply, say why.

## Notes

- Stage 1 (1a/1b/1c) only ever touches `feature/docker-setup` and its sandbox — nothing there reaches `main` or production. Stage 2 is the only stage that touches `main` or production, and only via cherry-pick / `safe-pull.sh`, never a raw `git merge`/`git push --force`/`reset --hard`.
- If any sub-stage's script or test reports a real conflict, failure, or missing/broken protected file, stop and surface it — don't work around it by bypassing hooks (`--no-verify`) or force operations.
- The isolation goal throughout: files that must never leave `feature/docker-setup` (sandbox-only tools, `.env.docker`) and files that must never enter it unverified (a bad pull from `origin/main`) both get caught by a test before the next stage starts, not after.
