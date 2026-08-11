---
name: docker-dev-workflow
description: Runs this repo's three-stage docker-dev-to-prod workflow (pull main into feature/docker-setup safely, run the read-only dev-only-file health check, then walk DEPLOY-SAFETY-HANDBOOK.md's merge/deploy checklist). Use when the user wants to sync feature/docker-setup with main without losing local schema/docker/env, wants a maintenance/health-check pass on the dev-only protection mechanism, or wants to safely merge/deploy docker-test changes toward production.
---

# Docker Dev Workflow

Three sequential stages. Each stage ends before the next starts, and **you must always wait for the user's explicit go-ahead before starting the next stage** — even if their reply to the current stage's report sounds like approval to continue, treat it as resolving that stage only, not as permission for the next one, unless they say so explicitly. Do not skip ahead, and do not silently combine stages.

## Stage 1 — Pull `origin/main` into `feature/docker-setup` without losing local-only stuff

Local schema, docker config, and `.env.docker` must never be silently overwritten by a merge. Use the existing protection tooling instead of a plain `git merge`.

```sh
cd laravel
./scripts/install-hooks.sh      # only if first clone, or .githooks/* changed since last run
./scripts/safe-merge.sh origin/main
```

This auto-protects everything listed in `laravel/.merge-protect` (dev-only sandbox commands, docker files, sandbox migrations) during the merge, and prints only the conflicts that genuinely need a human decision (usually `.env.example`, `config/database.php`). Resolve those, `git add`, then `git commit --no-edit`.

Full mechanics: `laravel/scripts/README.md` section A.

Report to the user what `safe-merge.sh` printed (protected files restored, remaining conflicts and how you resolved them), then **stop and wait for explicit go-ahead** before starting Stage 2.

## Stage 2 — Read-only maintenance health check, then stop and wait

Run the health check defined in `laravel/scripts/ai-maintenance-prompt.md` verbatim — it is a fixed, read-only checklist (hook install state, `.merge-protect` coverage, glob pathspec limits, `safe-merge.sh`/`restore-protected.sh` logic, `safe-pull.sh` config scan, doc consistency).

Rules:
- Read-only. Do not modify `.merge-protect`, hooks, or any script during this stage, even if you spot something to fix.
- Produce the report in the exact structured format specified in that file.
- **Stop after presenting the report.** Wait for the user's explicit reply on which suggestions (if any) to act on. Once those follow-ups are settled, that only resolves Stage 2 — still wait for a separate explicit go-ahead before starting Stage 3.

## Stage 3 — Safe merge/deploy checklist (only after explicit go-ahead)

Once the user explicitly tells you to proceed to Stage 3, walk `DEPLOY-SAFETY-HANDBOOK.md` 第五節「安全合併／部署檢查清單」item by item, in order:

1. **階段一**（合併前，清乾淨危險項目）— confirm dangerous commands are guarded or in `.merge-protect`; confirm `.env.docker`/test secrets are gitignored.
2. **階段二**（跟正式環境核對）— check prod `git status` is clean, confirm any `env()` keys are covered, flag nginx/permission/PHP-extension changes for manual review.
3. **階段三**（實際合併）— confirm docker testing done, PR/review done, merge via `git cherry-pick` (never a full branch merge — dev-only files must stay out of `main`), record prod's current commit hash, run `./laravel/scripts/safe-pull.sh main` on prod, decide migration execution manually (never auto-run).
4. **階段四**（拉下來之後）— verify prod via the existing baseline check (e.g. curl), know the rollback command using the recorded commit hash if something breaks.

For each checklist item: state what you checked/did and the result. Anything requiring a destructive or production-affecting action (running `safe-pull.sh` on prod, `git cherry-pick` onto `main`, running `migrate --force`, any rollback) requires explicit user confirmation before you execute it — per this repo's standing rule, never push/merge/deploy without being asked. Do not skip a checklist item; if one doesn't apply, say why.

## Notes

- Stage 1 only ever touches `feature/docker-setup`. Stage 3 is the only stage that touches `main` or production, and only via cherry-pick / `safe-pull.sh`, never a raw `git merge`/`git push --force`/`reset --hard`.
- If any stage's script reports a real conflict or failure, stop and surface it — don't work around it by bypassing hooks (`--no-verify`) or force operations.
