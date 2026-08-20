# 07 — 低風險模組替換：queryDetail

**What to build:** `queryDetail` 模組下純 Bootstrap utility class（`row`/`col-`/`d-flex`/`btn-` 等）的畫面改用 Tailwind class 與（若適用）已重建好的 `BaseXxx` 元件，作為第一個練手模組驗證整套遷移流程。畫面排版、顏色、間距、觸控範圍必須與遷移前 pixel 級一致，無任何業務邏輯變更。

**Blocked by:** 02、03、04、05、06 — design-system 批次 A-E 全部完成

**Status:** ready-for-agent

- [ ] `QueryDetailAlertBoard.vue`、`QueryDetailAreaBoard.vue`、`QueryDetailOperationGroup.vue`、`QueryDetailStationReportBoard.vue`、`QueryDetailStationReportTable.vue`、`QueryDetailTaskRow.vue`、`QueryDetailWorkLogGrid.vue`、`QueryDetailWorkLogTable.vue` 全數移除 Bootstrap utility class，改用 Tailwind class
- [ ] 排版、顏色、間距、44px 觸控邊界、focus ring 與遷移前並排比對一致
- [ ] i18n 泰文/越南文長字串在改版後排版未跑版
- [ ] 當天在實機/平板上跑過一次 queryDetail 操作流程驗證
- [ ] `npm run lint` / `npm run build` 通過
