## 共用規範

@.claude/rules/core-coding-style.md
@.claude/rules/constants-and-magic-values.md
@.claude/rules/async-domain-rules.md
@.claude/rules/composable-design-patterns.md
@.claude/rules/vue-style-guide.md
@.claude/rules/vitest-testing-principle.md

## Agent skills

### Issue tracker

Issues live in a single personal GitHub repo (`$GITHUB_ISSUES_REPO`), covering all three contexts via `context:*` labels. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five canonical labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Multi-context: root `CONTEXT-MAP.md` points to per-context `CONTEXT.md` files in `laravel/`, `mes/`, `work/`. See `docs/agents/domain.md`.

不要用 ask user question 工具
