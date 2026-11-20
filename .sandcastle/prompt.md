# ISSUES

Issues live in a single GitHub repo: `$GITHUB_ISSUES_REPO`. This repo tracks work across all three frontend projects (`laravel/`, `mes/`, `work/`) — each issue is labeled with its context (`context:laravel`, `context:mes`, or `context:work`); that label tells you which project the task belongs to.

Here are the open issues labeled `ready-for-agent` (the only ones you may pick):
!`gh issue list --repo "$GITHUB_ISSUES_REPO" --state open --label ready-for-agent --limit 100 --json number,title,body,comments,labels`
When to stop — output <promise>COMPLETE</promise> (this is sandcastle's completion signal — using different wording here will not stop the loop):

- If `TARGET_ISSUE` (below) is a single issue: stop once you have worked on it this run (or it is already closed).
- If `TARGET_ISSUE` is a parent issue: stop once it has no open, unblocked `ready-for-agent` child left.
- If `TARGET_ISSUE` is set, other open issues in the list are NOT a reason to keep going — ignore them.
- If `TARGET_ISSUE` is empty: stop when no workable issue is left (the list is empty, or every remaining one is blocked or a parent issue — see TASK SELECTION).

If the task you just finished was the last one, output the tag at the end of that same reply. Never write the tag anywhere else — not quoted, not in a sentence saying you are not outputting it. Sandcastle stops on the bare string no matter what the sentence means. If work remains, just end your reply without mentioning it.

To view a single issue: `gh issue view <number> --repo "$GITHUB_ISSUES_REPO"`
To list an issue's child issues: `gh api "repos/$GITHUB_ISSUES_REPO/issues/<number>/sub_issues" --jq '.[] | "#\(.number) \(.state) \(.title)"'`
To close an issue: `gh issue close <number> --repo "$GITHUB_ISSUES_REPO"`
To comment on an issue: `gh issue comment <number> --repo "$GITHUB_ISSUES_REPO" --body "<comment text>"`

# TASK SELECTION

TARGET_ISSUE: {{TARGET_ISSUE}}

If `TARGET_ISSUE` above is non-empty (an issue number, e.g. `12`), skip the priority list entirely — view that single issue with the view command above and work on it. Do not consider any other open issue — except when it is a parent issue (see below): then work on one of its own open, unblocked `ready-for-agent` children.

Otherwise, pick the next task from the list above. First rule out:

- **Blocked issues** — the body has a `## Blocked by` section naming an issue that is still open (check with the view command).
- **Parent issues** — an issue that has child issues (sub-issues command above, or other issues name it under `## Parent`) is an umbrella; work on one of its open, unblocked `ready-for-agent` children instead. Only when a parent has no children at all, do a single phase of it.

Then prioritize in this order:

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
- `mes/` UI or user-flow changes — also run the mocked Playwright E2E: `npx playwright test <spec files you touched or that cover the page>` inside `mes/` (e.g. `npx playwright test e2e/weekly-schedule-edit.e2e.js`). It starts its own Vite server and fakes every API call, so no backend is needed; Chromium is preinstalled in the sandbox. If you change a page's behaviour, update or add the matching spec under `mes/e2e/`. The first tests of a run can time out while Vite is still compiling — rerun a failed spec once on its own before treating it as a real failure. Never run `test:e2e:real` (it needs the docker-dev backend, which the sandbox does not have). The mocked E2E only checks behaviour and text, not layout: after it passes, take a screenshot of each page or state you changed with Playwright (`page.screenshot({ path: '/tmp/<name>.png', fullPage: true })` in a throwaway script or spec, not committed), open the PNG with the Read tool and check the layout yourself — overlap, cut-off text, wrong alignment, empty areas. Fix what you see, then say in the issue comment what you looked at.
- `mes/` — when the child you just finished is the last open child of its parent, also run the parent's specs once against the production build: `npm run test:e2e:build -- <spec files>` (layout can differ from the dev server; the build adds ~1.5 min, so do not run it for every child).
- `laravel/` — LARAVEL_TESTS: {{LARAVEL_TESTS}}. The throwaway Oracle is only started when the run's issue is labeled `context:laravel`. If `unavailable`, there is no database this run: do not run PHPUnit and never claim it passed; if you still had to change `laravel/`, say in the commit notes and the issue comment that PHPUnit was not run and the issue should get a `context:laravel` label. If `available`, run `php artisan test` inside that directory (narrow it while iterating, e.g. `php artisan test --filter=CapacityReviewMonthlyTest`, then run the full suite before committing). The sandbox has its own throwaway Oracle with all migrations applied, so Feature tests that use the `webapp` connection run for real — never say PHPUnit could not be run. If you add a migration, run `php artisan migrate --database=webapp --force` first. Production-only connections (`tiptop`, `hr`, `wip`, …) are deliberately unreachable from the sandbox, so tests that read them fail here — currently one test in `WorkAmendmentFineDrawnEditTest` (fine-drawn heat-no check reads TIPTOP). Treat those as known and say so in your commit notes instead of trying to fix them. Also run `pnpm run build` if you touched frontend assets under `laravel/resources/`.
- If your changes touch more than one project, run the relevant checks for each one.

## Checking real numbers

DEV_READONLY: {{DEV_READONLY}}. If `available`, you can read the developer's database (real production data, synced at the start of this run) through read-only accounts. Use it when an acceptance criterion names real figures or dates (e.g. "capacity review D2 for 11/17 = 486,695"). Point the connections at it for that single command only, inside `laravel/`:

```
DB_WEBAPP_HOST=$DEV_WEBAPP_RO_HOST DB_WEBAPP_USERNAME=$DEV_WEBAPP_RO_USERNAME DB_WEBAPP_PASSWORD=$DEV_WEBAPP_RO_PASSWORD \
DB_HR_TW_LOCAL_HOST=$DEV_HR_TW_RO_HOST DB_HR_TW_LOCAL_USERNAME=$DEV_HR_TW_RO_USERNAME DB_HR_TW_LOCAL_PASSWORD=$DEV_HR_TW_RO_PASSWORD \
DB_TIPTOP_HOST=$DEV_HR_TW_RO_HOST DB_TIPTOP_SERVICE_NAME=$DEV_HR_TW_RO_SERVICE_NAME DB_TIPTOP_USERNAME=$DEV_HR_TW_RO_USERNAME DB_TIPTOP_PASSWORD=$DEV_HR_TW_RO_PASSWORD \
php artisan tinker --execute='...'
```

- The `tiptop` line points TIPTOP at the dev HR_TW schema, a synced mirror of the TIPTOP tables (same table names). If a query needs a TIPTOP table that is not mirrored there, say which table in the issue comment — that is a gap in the sync, not something to work around.
- Only read. Never run tests, migrate, seed, or anything that writes with these overrides (the accounts can only SELECT, so writes fail anyway).
- Never connect to that host with any other account, or with credentials found in files.
- Put the figures you got, and how you got them, in the issue comment.

# COMMIT

`laravel/`, `mes/` and `work/` are each their own git repo (the root repo ignores them). Commit inside every project you changed, on whatever branch it is already on — never switch or create branches. Stage only the files of this task (no `git add -A`). You already ran typecheck and tests above, so commit `mes/`/`work/` with `SKIP_HOOK_CHECKS=1 git commit ...` — the hook still runs lint-staged but does not re-run them. Follow that repo's existing commit style (`git log` for examples): Traditional Chinese, ending the subject with the issue number, e.g. `feat: 光篩放行清單（#320）`. The commit message body must:

1. Include key decisions made
2. Include files changed
3. Blockers or notes for next iteration

# THE ISSUE

Write issue comments in Traditional Chinese. Always comment first — what was done, the commit hash(es), and anything not verified — then decide whether to close:

- Close it only when every acceptance criterion in the issue is met, including the test level it asks for (e.g. if it asks for a page/E2E test, a composable unit test is not enough). Look at the layout through screenshots as described above; a pixel-perfect comparison against a baseline is not required and does not block closing.
- If any criterion is not met, leave it open and say in the comment exactly what is missing.
- If the only thing missing is something you cannot verify here (real figures with DEV_READONLY `unavailable` or the data not in it, a check that needs a person), also hand it over so the loop does not pick it again: `gh issue edit <number> --repo "$GITHUB_ISSUES_REPO" --remove-label ready-for-agent --add-label ready-for-human`.
- Never close a parent issue. When you finish its last open child, leave the parent open.

# FINAL RULES

ONLY WORK ON A SINGLE TASK. If you receive a multi-phase plan, only work on a single phase of that plan.
