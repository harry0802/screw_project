# 13 — 更新規範文件

**What to build:** 把與舊架構綁定的規範文件同步改寫成 Nuxt UI + Tailwind 的寫法，讓之後的 AI 協作或新人開發不會照著已失效的 Bootstrap/PrimeVue/BVN 規範寫程式。

**Blocked by:** 12 — 全站像素級視覺回歸總驗收

**Status:** ready-for-agent

- [ ] `work/.claude/rules/primevue.md` 改寫為 Nuxt UI 客製化準則（沿用「行為交給框架、視覺自己刻」心智模型，對象從 PrimeVue PT 改成 Nuxt UI 的 `app.config.ts`/slot props）
- [ ] `work/.claude/rules/design-system-colors.md` 新增 Nuxt UI `--ui-*` token 映射章節，SSOT 仍是 `_primitives.scss`
- [ ] `work/.claude/rules/i18n.md` 的 CSS 排版防禦章節中寫死的 `.btn`、`.badge` 等 class 選擇器改為 Nuxt UI 對應 class 名稱
- [ ] `work/.claude/rules/frontend-dev-v2.md`（研究發現此檔寫死「UI 選型順序：BVN → PrimeVue → 原生 HTML」）更新為 Nuxt UI 優先順序
- [ ] `work/.claude/rules/architecture.md`（研究發現此檔寫死「禁止直接 import primevue/*」等邊界規則）更新為對應 Nuxt UI 的邊界規則
- [ ] 五份文件互相引用處（若有）保持一致，不遺留互相矛盾的敘述
