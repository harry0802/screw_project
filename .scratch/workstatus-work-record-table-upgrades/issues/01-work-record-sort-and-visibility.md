# 01 — 工作紀錄表格：進站/出站時間排序 + 欄位顯示/隱藏

**What to build:** 工作紀錄表格（`workGroupsFor` 依拆單分組的小 `BTable`）新增兩個獨立的表格互動：

1. 「進站時間」「出站時間」表頭可點擊排序、來回切換遞增/遞減，視覺比照主表格既有的 `mainSortOrderFor`/`.sort-indicator`（chevron 指示）。排序狀態存在每個 `BTable` 自己的本地 state，不進 `useResizableColumns`、不寫 `localStorage`，重新展開明細（換一個拆單再展開回來）排序就重置。其餘欄位（機台、人員、數量、精抽工單/爐號）不可排序。
2. 工作紀錄表格新增「顯示欄位」入口，跟既有「重設欄位」按鈕同排，點擊開啟勾選面板可勾選要顯示/隱藏的欄位。延伸 `useResizableColumns` composable：欄位定義新增 `lockedVisible` 旗標（`functions` 刪除按鈕、`seq` 序號設為 `true`，不開放隱藏）；composable 內部狀態與 `localStorage` 持久化結構新增每個欄位的 `hidden` 布林值；回傳新增 `visibleFields`（computed，排除 `hidden` 為真、但 `lockedVisible` 一律顯示）與 `toggleFieldVisibility(key)`（對 `lockedVisible` 欄位呼叫無效果）。狀態依 `tableKey` 記憶，下次展開維持上次配置；按「重設欄位」（`resetColumns()`）連帶清掉顯示設定，不需額外處理。

兩者範圍都只限工作紀錄表格，不動主表格（製程清單）的排序或欄位顯示邏輯，不新增主表格對應 UI。

**Blocked by:** None — can start immediately

**Status:** ready-for-agent

- [ ] 工作紀錄表格「進站時間」「出站時間」表頭可點擊排序，支援遞增/遞減切換，視覺與主表格排序箭頭一致
- [ ] 其餘工作紀錄欄位（機台、人員、數量、精抽工單/爐號等）不出現排序互動
- [ ] 排序狀態不持久化、不透過 `workColumnsFor`／`tableKey` 共用，每個工作紀錄小表格排序互相獨立
- [ ] 工作紀錄卡片標頭新增「顯示欄位」按鈕（與「重設欄位」同排），可勾選/取消勾選非鎖定欄位
- [ ] `functions`（刪除按鈕）與 `seq`（序號）欄位無法被隱藏
- [ ] 欄位顯示/隱藏狀態依 `tableKey` 存 `localStorage`，重新整理頁面後維持
- [ ] 按「重設欄位」會同時清掉欄位顯示/隱藏設定，回到全部顯示
- [ ] 主表格（`DEFAULT_MAIN_FIELDS`／`mainBodyFields`）的欄位配置與排序不受影響，未新增對應 UI
- [ ] `useResizableColumns.test.js` 新增 `describe("useResizableColumns - visibility")`，涵蓋：`toggleFieldVisibility` 切換後 `visibleFields` 正確排除該欄、`lockedVisible` 欄位呼叫 `toggleFieldVisibility` 無效果仍可見、`resetColumns()` 後顯示狀態回到全部可見、重新 `useResizableColumns()`（模擬重整頁面）能從 `localStorage` 還原先前隱藏狀態
