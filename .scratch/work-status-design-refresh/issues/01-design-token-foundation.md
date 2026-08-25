# 01 — Token 基礎建設：擴充 design-tokens.css

**What to build:** 擴充 `mes/src/assets/design-tokens.css`，新增這次重繪要用到的語意色 token，讓後面幾張票可以直接引用共用變數，而不是各自寫死顏色。具體兩件事：

1. 新增狀態色 token，對應 `WorkStatus.vue` 現有 `statusClass()` 的語意：P（生產中）＝主色高亮（沿用 `--bs-primary`，不新增第二支藍）、I（已中斷）＝danger、Y（已完工）＝success、未生產＝secondary/中性灰。
2. 把現有寫死在 `WorkStatus.vue` `<style scoped>` 裡 `:root { --band-a ~ --band-e }` 的 5 色分類色帶（amber/violet/cyan/pink/stone，用於多拆單分組識別，刻意避開藍/紅/綠）搬進 `design-tokens.css` 集中管理，`WorkStatus.vue` 改成引用。

`[data-bs-theme="dark"]` 維持空白不填，深色模式不在這次範圍內。

這張票本身不改變任何頁面現有視覺（現有 `--band-*` 用法原封不動，只是換了定義位置），是後面票的地基，不是可獨立展示的功能。

**Blocked by:** None — can start immediately

**Status:** done

- [x] `design-tokens.css` 新增狀態色 token（P/I/Y/未生產 對應到現有 `statusClass()` 的語意色）
- [x] `design-tokens.css` 新增（或搬入）5 色分類色帶 token，值與現有 `--band-a~e` 完全一致
- [x] `WorkStatus.vue` 的 `:root { --band-* }` 區塊移除，改為引用 `design-tokens.css` 的 token，既有色帶視覺（拆單狀態表格、工作紀錄分組左側色條）零改變
- [x] `[data-bs-theme="dark"]` 區塊維持空白
