---
name: do-work
description: Execute one unit of work in this repo end-to-end — plan, implement, run the typecheck/test feedback loop, commit, then update the GitHub issue. Use when the user asks to implement a feature, fix a bug, or work a GitHub issue, and wants it carried through to a finished commit rather than just a patch.
---

# Do Work

A single unit of work, taken from plan to committed code and an updated issue. Five phases, in order. Do not skip or reorder them.

## 0. Locate the context

This repo has no root `package.json`. `mes/`, `work/` and `laravel/` are each their own git repo with their own scripts. Determine which app(s) the work touches from the issue's `context:*` label, the request, or the files involved.

| App        | Typecheck        | Tests                                                                                     |
| ---------- | ---------------- | ----------------------------------------------------------------------------------------- |
| `mes/`     | `pnpm typecheck` | `pnpm run test`; UI/flow changes also `npx playwright test <spec>` (mocked API, no backend) |
| `work/`    | `pnpm typecheck` | `pnpm run test`                                                                           |
| `laravel/` | —                | `docker exec screw_project-laravel-app-1 php artisan test [--filter=...]` (host has no php) |

Run `pnpm` from inside the app directory (`cd mes && pnpm typecheck`). If a typecheck error is in a file you didn't touch, it's pre-existing — don't chase it.

## 1. Plan

- If the work has a GitHub issue, read it (`gh issue view <n>`; setup in `docs/agents/issue-tracker.md`). If it is a parent issue (has sub-issues), the unit of work is one of its open, unblocked children, not the parent.
- Check domain docs per `docs/agents/domain.md` if the work touches unfamiliar domain concepts.
- Identify the files you expect to touch and the smallest change that satisfies the requirement — no speculative abstraction, no unrelated cleanup.
- State the plan to the user in a few sentences. For a non-trivial or ambiguous change, use plan mode first.

## 2. Implement

- Follow `.claude/rules/` (they apply automatically to the files they cover).
- Keep the diff scoped to the plan. If the work turns out bigger, say so and re-scope rather than silently expanding.

## 3. Feedback loop

If the change touched an API contract, update OpenAPI and regenerate frontend types first (`.claude/rules/openapi-contract.md`).

Run the checks from the table for every affected app. Fix failures and re-run until clean. If this unit is the last open child of a parent issue and touched `mes/` UI, also run the parent's E2E specs once against the production build: `npm run test:e2e:build -- <specs>` (layout can differ from dev; build adds ~1.5 min, so not per child). When a test fails, trust the test first (`.claude/rules/vitest-testing-principle.md`). Do not commit with a red run.

## 4. Commit

- Commit inside each app repo you changed, on its current branch. Before committing, check that branch and `git worktree list`; if work has diverged onto another branch, raise it instead of adding to the split.
- Review `git status` / `git diff`; stage only this unit's files (no `git add -A`).
- Step 3 already ran typecheck and tests, so commit `mes/`/`work/` with `SKIP_HOOK_CHECKS=1 git commit ...` — the hook still runs lint-staged but skips re-running them.
- Message in that repo's style (`git log`): Traditional Chinese, why over what, issue number at the end of the subject, e.g. `feat: 光篩放行清單（#320）`.
- Do not push unless the user asks.

## 5. Update the issue

Without asking first: comment on the issue (commit hash, what changed, anything not verified), then close it if every acceptance criterion is met — including the test level it asks for. Visual checks not done by eye don't block closing; list them in the comment. If any criterion is missing, leave it open and say what's missing. Never close a parent issue.
