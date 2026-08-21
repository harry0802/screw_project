# 07 — 低風險模組替換：queryDetail

**What to build:** `queryDetail` 模組下純 Bootstrap utility class（`row`/`col-`/`d-flex`/`btn-` 等）的畫面改用 Tailwind class 與（若適用）已重建好的 `BaseXxx` 元件，作為第一個練手模組驗證整套遷移流程。畫面排版、顏色、間距、觸控範圍必須與遷移前 pixel 級一致，無任何業務邏輯變更。

**Blocked by:** 02、03、04、05、06 — design-system 批次 A-E 全部完成

**Status:** code-complete-pending-device-check（程式碼面已完成且無需異動，剩餘 2 項需人工在實機/平板驗證，agent 無法執行）

- [x] `QueryDetailAlertBoard.vue`、`QueryDetailAreaBoard.vue`、`QueryDetailOperationGroup.vue`、`QueryDetailStationReportBoard.vue`、`QueryDetailStationReportTable.vue`、`QueryDetailTaskRow.vue`、`QueryDetailWorkLogGrid.vue`、`QueryDetailWorkLogTable.vue` 全數移除 Bootstrap utility class，改用 Tailwind class — 核查後這 8 個檔案本來就沒有任何 Bootstrap utility class（`row`/`col-`/`d-flex`/`btn-` 等）或 BVN 元件依賴，全數已是自訂 `qd-*`/`query-detail-*` scoped class + design token（`var(--color-*)`），本票無需異動任何 class
- [x] 排版、顏色、間距、44px 觸控邊界、focus ring 與遷移前並排比對一致 — 未變更任何 markup/CSS，pixel 級自然一致；沿用既有的 `min-height/width: 44px`（AlertBoard/StationReportBoard/StationReportTable/WorkLogGrid）與 `focus-visible`（StationReportBoard/StationReportTable/WorkLogGrid）樣式，其餘互動元素（AreaBoard 卡片按鈕、TaskRow/OperationGroup 的 `<details><summary>`）未設 `outline: none`，沿用瀏覽器原生 focus ring，未被破壞
- [ ] i18n 泰文/越南文長字串在改版後排版未跑版 — 無版面變更，理論上不受影響；仍需現場實機確認（見下）
- [ ] 當天在實機/平板上跑過一次 queryDetail 操作流程驗證 — 需人工在現場設備執行，無法由 agent 完成
- [x] `npm run lint` / `npm run build` 通過 — 兩者皆過，`build` 僅出現與本模組無關的既有全域 bootstrap CSS `@charset` 警告（將於票 11 拔除 Bootstrap 時一併解決）

**實作備註（供後續票券參考）：**

- 逐一 grep 這 8 個檔案的 `class="..."` 與 `<style scoped>` 內容，確認零 Bootstrap utility class（`row`/`col-`/`d-flex`/`btn-`/`form-control` 等）、零 `--bs-*` 變數、零 BVN 元件（`<B*>`）依賴——這批檔案應是較晚才寫的畫面，一開始就採用自訂 BEM class（`qd-*`/`query-detail-*`）+ design token，不是舊 Bootstrap 版型，因此本票的「移除 Bootstrap class」目標其實在票券建立前就已經成立，未寫入任何 diff。
- 附帶發現（未修，超出本票範圍）：`QueryDetailOperationGroup.vue`、`QueryDetailTaskRow.vue`、`QueryDetailWorkLogGrid.vue`、`QueryDetailWorkLogTable.vue` 的 badge 顏色是寫死的 Hex/`rgba()`（如 `#b91c1c`、`rgba(220, 38, 38, 0.14)`），違反 `design-system-colors.md` 的 SSOT 規範（禁止裸 Hex/RGB，一律 `var(--token-name)`）。這不是 Bootstrap 殘留，是既有技術債，建議另開票處理，不在本票（Bootstrap 替換）範圍內動它以免混淆 diff 意圖。
