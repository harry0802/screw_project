# 02 — 局部刷新取代整包重抓

**What to build:** 每個寫入操作（改狀態、改數量／機台、補報工、改時間、刪除）成功後，畫面只更新被改動的那一筆批次，其餘列的資料、展開狀態、捲動位置完全不受影響。新增 `refreshSchedule(scheduleId)`，呼叫既有的 `GET /work/prepare/{id}`（回傳單一物件，shape 與列表項目一致）取得該批次最新資料，用陣列索引賦值直接替換 `resources.items` 對應那一筆（Vue 3 原生支援，不需要 `splice`），並套用 `attachWorkMeta`。`patchTask`、`setWork`、`deleteWork`、`submitBackfill`、`submitTimeEdit` 成功後改呼叫 `refreshSchedule(scheduleId)`，不再呼叫 `getPrepare()`。`patchSchedule`（單位重欄位）維持原樣不觸發刷新，因為該端點不影響巢狀的拆單／工作資料、也不回傳可用的更新結果。

`getPrepare()`（查詢按鈕觸發的整包查詢）維持不變，但新增查詢成功後重置 `selectedScheduleId = null`，避免明細面板停留在跟新查詢結果對不上的舊資料。

**Blocked by:** 01 — 拉平巢狀結構為 master-detail（要有 `selectedScheduleId` 與明細面板結構才有刷新目標）

**Status:** done（commit `6a28575` 之前即已到位，mes repo；本票驗收時未再變更程式碼）

實作備註：01 完成後的後續 UX 調整把 `selectedScheduleId` 換成 BTable 原生的
`item._showDetails`／`#row-details`。驗收項目「換工單查詢後明細收起」改由
`getPrepare()` 整包替換 `resources.items` 為全新物件（不帶 `_showDetails`）
自然達成，不再有 `selectedScheduleId = null` 這行，但行為等價。

- [x] 在明細面板改狀態／改數量／改機台後，明細面板留在原地顯示最新資料，主表格其餘列與展開狀態不受影響
- [x] 補報工／改時間 Modal 送出成功後，Modal 關閉、明細面板留在原地並顯示最新資料，不需重新查詢
- [x] 刪除工作紀錄後，明細面板即時反映刪除結果
- [x] 上述任一操作成功後，都不再觸發整包 `getPrepare()`（可用瀏覽器 Network 面板確認只打 `GET /work/prepare/{id}`）
- [x] 換一個工單重新查詢（按查詢按鈕）後，先前展開的明細面板自動收起
- [x] `patchSchedule`（主表格單位重欄位）行為不變，不觸發 `refreshSchedule`
- [x] `npm run lint` 通過
