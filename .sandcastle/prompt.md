# ISSUES

Issues live in a single GitHub repo: `$GITHUB_ISSUES_REPO`. This repo tracks work across all three frontend projects (`laravel/`, `mes/`, `work/`) — each issue is labeled with its context (`context:laravel`, `context:mes`, or `context:work`); that label tells you which project the task belongs to.

Here are the open issues:
!`gh issue list --repo "$GITHUB_ISSUES_REPO" --state open --json number,title,body,comments,labels`
If all tasks are complete, output <promise>COMPLETE</promise> (this is sandcastle's completion signal — using different wording here will not stop the loop).

To view a single issue: `gh issue view <number> --repo "$GITHUB_ISSUES_REPO"`
To close an issue: `gh issue close <number> --repo "$GITHUB_ISSUES_REPO"`
To comment on an issue: `gh issue comment <number> --repo "$GITHUB_ISSUES_REPO" --body "<comment text>"`

# TASK SELECTION

TARGET_ISSUE: {{TARGET_ISSUE}}

If `TARGET_ISSUE` above is non-empty (an issue number, e.g. `12`), skip the priority list entirely — view that single issue with the view command above and work on it. Do not consider any other open issue.

Otherwise, pick the next task. Prioritize tasks in this order:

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

This repo has three independent frontend projects, each with its own package.json: `laravel/`, `mes/`, `work/`. There is no root-level test/typecheck script — always `cd` into the project(s) your changes touched before running anything.

Before committing, for each project you modified:

- `mes/` or `work/` — run `pnpm run test` and `pnpm run typecheck` inside that directory.
- `mes/` UI or user-flow changes — also run the mocked Playwright E2E: `npx playwright test <spec files you touched or that cover the page>` inside `mes/` (e.g. `npx playwright test e2e/weekly-schedule-edit.e2e.js`). It starts its own Vite server and fakes every API call, so no backend is needed; Chromium is preinstalled in the sandbox. If you change a page's behaviour, update or add the matching spec under `mes/e2e/`. The first tests of a run can time out while Vite is still compiling — rerun a failed spec once on its own before treating it as a real failure. Never run `test:e2e:real` (it needs the docker-dev backend, which the sandbox does not have).
- `laravel/` — LARAVEL_TESTS: {{LARAVEL_TESTS}}. The throwaway Oracle is only started when the run's issue is labeled `context:laravel`. If `unavailable`, there is no database this run: do not run PHPUnit and never claim it passed; if you still had to change `laravel/`, say in the commit notes and the issue comment that PHPUnit was not run and the issue should get a `context:laravel` label. If `available`, run `php artisan test` inside that directory (narrow it while iterating, e.g. `php artisan test --filter=CapacityReviewMonthlyTest`, then run the full suite before committing). The sandbox has its own throwaway Oracle with all migrations applied, so Feature tests that use the `webapp` connection run for real — never say PHPUnit could not be run. If you add a migration, run `php artisan migrate --database=webapp --force` first. Production-only connections (`tiptop`, `hr`, `wip`, …) are deliberately unreachable from the sandbox, so tests that read them fail here — currently one test in `WorkAmendmentFineDrawnEditTest` (fine-drawn heat-no check reads TIPTOP). Treat those as known and say so in your commit notes instead of trying to fix them. Also run `pnpm run build` if you touched frontend assets under `laravel/resources/`.
- If your changes touch more than one project, run the relevant checks for each one.

# COMMIT

Make a git commit. The commit message must:

1. Include key decisions made
2. Include files changed
3. Blockers or notes for next iteration

# THE ISSUE

If the task is complete, close the original GitHub issue (using the close command above).
If the task is not complete, leave a comment on the GitHub issue with what was done (using the comment command above).

# FINAL RULES

ONLY WORK ON A SINGLE TASK. If you receive a multi-phase plan, only work on a single phase of that plan.
