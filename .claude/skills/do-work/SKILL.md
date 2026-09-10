---
name: do-work
description: Execute one unit of work in this repo end-to-end — plan, implement, run the typecheck/test feedback loop, then commit. Use when the user asks to implement a feature, fix a bug, or work an issue from .scratch/, and wants it carried through to a finished commit rather than just a patch.
---

# Do Work

A single unit of work, taken from plan to committed code. Four phases, in order. Do not skip or reorder them.

## 0. Locate the context

This repo has no root `package.json` — each top-level app (`mes/`, `work/`, `laravel/`) has its own `package.json` and scripts. Before anything else, determine which app(s) the work touches from the request or the files involved.

| App        | `typecheck`        | `test`                                                      |
| ---------- | ------------------ | ----------------------------------------------------------- |
| `mes/`     | `vue-tsc --noEmit` | `vitest run`                                                |
| `work/`    | `vue-tsc --noEmit` | `vitest run`                                                |
| `laravel/` | none               | none (use `php artisan test` / `composer` scripts if asked) |

`work/`'s `typecheck` script was only just added and has never been run clean — it currently surfaces pre-existing type errors unrelated to any given change. Don't assume every failure there was caused by your edit; check whether the error is in a file you actually touched before trying to fix it.

Run `pnpm` commands from inside the relevant app directory (`cd mes && pnpm typecheck`), not the repo root. If a script doesn't exist for that app, skip it — don't invent one.

If the work spans multiple apps, repeat phases 2–3 per app before moving to phase 4.

## 1. Plan

Before writing code:

- If the work has a ticket under `.scratch/<feature-slug>/issues/`, read it (see `docs/agents/issue-tracker.md`). Otherwise state the unit of work in a sentence or two.
- Check for domain docs per `docs/agents/domain.md` (`CONTEXT-MAP.md`, `<context>/CONTEXT.md`, `<context>/docs/adr/`) if the work touches unfamiliar domain concepts. Proceed silently if they don't exist.
- Identify the files you expect to touch and the smallest change that satisfies the requirement — no speculative abstraction, no unrelated cleanup (see `.claude/rules/core-coding-style.md`).
- State the plan to the user in a few sentences before implementing. For a non-trivial or ambiguous change, use plan mode (`ExitPlanMode`) to get explicit sign-off first; for a small, unambiguous change, a brief statement is enough.
- For backend (`laravel/`) work: break the plan into an ordered slice checklist, one line per behavior, e.g. `- [ ] rejects negative quantity`. Each slice becomes one Red-Green-Refactor cycle in phase 2. This checklist _is_ the tracer-bullet breakdown — work it top to bottom, one unchecked box at a time.

## 2. Implement

- Write the code, following this repo's rule files under `.claude/rules/` (Vue style, constants, async/domain patterns, composable design) — these apply automatically to any file they cover.
- Keep the diff scoped to the plan from phase 1. If you discover the unit of work is bigger than planned, say so and re-scope rather than silently expanding the diff.

### Backend code: Red-Green-Refactor

Applies only to `laravel/` (or other backend code with a real test suite) — frontend has no test setup yet.

Work the phase 1 slice checklist top to bottom, one box at a time: Red (one failing test) → Green (minimum code to pass it) → Refactor (clean up, stay green) → check the box → next slice.

Gate before phase 3: checklist fully checked off, each box a clean RGR cycle. An unchecked box with code already written, or a box that swallowed several behaviors, means stop and split it back out.

## 3. Feedback loop

Run, per affected app, from that app's directory:

```bash
cd mes && pnpm typecheck && pnpm run test
# or, for work/ (no typecheck script):
cd work && pnpm run test
```

1. `pnpm typecheck` (if the script exists for that app)
2. `pnpm run test` (if the script exists for that app)

Fix failures and re-run until both are clean. Per `.claude/rules/vitest-testing-principle.md`, when a test fails, trust the test first — fix the implementation unless the test is asserting implementation detail or the underlying intent has genuinely changed, in which case update the test and say why.

Do not proceed to commit with a red typecheck or test run.

## 4. Commit

Once typecheck and test are clean for every affected app:

- `git status` / `git diff` to review exactly what's staged before committing — don't `git add -A`; stage the files that belong to this unit of work.
- Write a commit message describing why, in this repo's existing commit style (`git log` for recent examples).
- Commit. Do not push unless the user explicitly asks.
