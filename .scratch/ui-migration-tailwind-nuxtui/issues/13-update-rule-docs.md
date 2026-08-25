# 13 — 更新規範文件

**What to build:** 把與舊架構綁定的規範文件同步改寫成 Nuxt UI + Tailwind 的寫法，讓之後的 AI 協作或新人開發不會照著已失效的 Bootstrap/PrimeVue/BVN 規範寫程式。

**Blocked by:** 12 — 全站像素級視覺回歸總驗收

**Status:** done

**與票 12/11 現況對齊：** SelfCheck 尚未停用，`bootstrap`/`bootstrap-vue-next`/`_component-patches.scss` 仍並存（票 11 partially-blocked）。五份文件改寫時**不是**把 PrimeVue/Bootstrap/BVN 全數刪除改寫，而是：主線規範（globs 涵蓋的一般模組）改為 Nuxt UI 寫法，並在每份文件明確標註「SelfCheck 例外」段落，說明該模組仍用舊技術棧、舊規則對它不適用，直到 SelfCheck 停用後才能整份拔除。

- [x] `work/.claude/rules/primevue.md` 改寫為 Nuxt UI 客製化準則（沿用「行為交給框架、視覺自己刻」心智模型，對象從 PrimeVue PT preset 改成 Nuxt UI 的 `:ui` slot prop / `app.config.ts`）；檔案開頭新增 SelfCheck 例外提示；`data-p-overlay-visible` 改為 Reka UI 的 `data-state="open"`；新增「color prop 固定 neutral」規則（實際踩過的 Bootstrap class 撞名問題）與「fragment 根節點元件 `:deep()`/`:global()` 例外」章節
- [x] `work/.claude/rules/design-system-colors.md` 新增「Nuxt UI `--ui-*` Token 映射」章節（`scale-color()` 衍生色階、neutral 對齊 slate 的例外、`app.config.ts` 的角色），SSOT 仍是 `_primitives.scss`；`_component-patches.scss` 段落補充「現況（SelfCheck 尚未停用）」說明其作用範圍已限縮為 SelfCheck + 裸標籤防線
- [x] `work/.claude/rules/i18n.md` 修正「CSS 排版防禦」章節——**發現原文件描述有誤**：原文寫「`App.vue` 的非 scoped `<style>` 已內建 `:lang(th)`/`.btn`/`.badge` 防線」，但目前 `App.vue` 的 `<style>` 只剩 `body` 層級 `overflow-wrap`，`:lang(th)` 與 class 選擇器折行防線實際在 `_component-patches.scss`（票 12 稽核時發現）。已改寫為正確位置，並新增「Nuxt UI 元件用自訂 `cn-*` class，不在 Bootstrap 選擇器命中範圍內，需自行補三行折行防禦」的規則（`BaseButton.vue` 已依此修復並作為範例，見票 12）
- [x] `work/.claude/rules/frontend-dev-v2.md`（原「UI 選型順序：BVN → PrimeVue → 原生 HTML」）更新為「Nuxt UI → 原生 HTML + Tailwind」；技術棧、BaseXxx 元件邊界、VeeValidate 橋接、「禁止事項」的 import 限制與 z-index token 均同步改寫；檔案開頭新增 SelfCheck 例外區塊
- [x] `work/.claude/rules/architecture.md`（原「禁止直接 import primevue/\*」等邊界規則）更新為 Nuxt UI 對應邊界規則；資料夾結構圖移除已不存在的 `presets/bootstrap.ts`（票 11 已刪除該檔），新增 `nuxt-ui.css`；新增完整「SelfCheck 例外」段落（本檔案其餘章節不適用於 `selfCheck/` 內部）；「樣式覆寫」章節主線改 Nuxt UI `:ui`/`_primitives.scss` z-index token，SelfCheck 的 BVN/`_component-patches.scss` 寫法移入例外說明
- [x] 五份文件互相引用處保持一致，不遺留互相矛盾的敘述 — 逐一 grep 確認全部 PrimeVue/Bootstrap/BVN 殘留字樣均已改寫或明確標註為 SelfCheck 專屬；`architecture.md` ↔ `primevue.md` ↔ `frontend-dev-v2.md` 互相引用路徑正確

**已知範圍外殘留（未動）：** `work/.agents/skills/design-taste-frontend/SKILL.md` 第 625、895 行仍引用 `primevue.md` 舊版 PrimeVue 規則摘要，非本票列出的 5 份文件，未同步修改；若之後要用這份 skill 文件，需另外處理。
