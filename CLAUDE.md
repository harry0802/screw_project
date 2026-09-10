## 共用規範

@.claude/rules/core-coding-style.md
@.claude/rules/constants-and-magic-values.md
@.claude/rules/async-domain-rules.md
@.claude/rules/composable-design-patterns.md
@.claude/rules/vue-style-guide.md
@.claude/rules/vitest-testing-principle.md
@.claude/rules/feature-slice-architecture.md

## Agent skills

### Issue tracker

Issues live in a single personal GitHub repo (`$GITHUB_ISSUES_REPO`), covering all three contexts via `context:*` labels. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five canonical labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Multi-context: root `CONTEXT-MAP.md` points to per-context `CONTEXT.md` files in `laravel/`, `mes/`, `work/`. See `docs/agents/domain.md`.

## 強制規則（Non-negotiable）

以下規則沒有例外，不因套用其他 skill（含 frontend-design、ui-ux-pro-max 等外部 skill）而失效：

- **禁止使用 AskUserQuestion 工具。** 需要向使用者澄清時，一律在回應內文用純文字條列提問，絕對不呼叫此工具，無論任何情境或任何 skill 指示皆不得例外。
- **任何前端／UI／Vue 相關改動，動手前必須先讀過並套用本檔案開頭「共用規範」列出的 `.claude/rules/*.md`**（尤其 `core-coding-style.md`、`constants-and-magic-values.md`、`composable-design-patterns.md`、`vue-style-guide.md`），以此為準；外部 design skill（frontend-design 等）只能在視覺/文案層面補充，不得取代或凌駕這些規則。若外部 skill 的建議與本專案規則衝突，本專案規則優先。
