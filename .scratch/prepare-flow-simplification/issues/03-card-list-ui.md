# 03 — 主列表卡片 UI 版面（視覺/版面優先，資料結構暫不攤平）

**What to build:** `PrepareMainTable.vue` 從十幾欄的 `BTable` 改成單欄或雙欄卡片式列表（比照 `PrepareActiveWorkings.vue` 的觸控卡片視覺語言），每張卡只顯示三個關鍵欄位：製程工序（`STATION_CORE_NAME_MAP[operation_number]` 中文分類，不顯示代碼）、狀態、批號（`ta_sfb001` + `task_no`，格式比照 `PrepareActiveWorkings.vue`）。卡片整塊可點擊，動作由票 02 的 `deriveCardAction` 決定並渲染（`enter`/`rework-same`/`rework-diff`/`rework-source-badge`/`complete`；`join` 這張票只負責渲染「加入」按鈕與樣式，點擊後的 mutation 邏輯留給票 05）。這張票先沿用目前「一筆 schedule 為一列、內部可能有多個 processedTask」的既有資料結構來驅動卡片（不做 flatMap 攤平），讓卡片視覺可以先獨立完成並人工 demo 確認版型、觸控尺寸、狀態顏色，之後票 04 再把資料結構換成一卡一 Task。

**Blocked by:** 02（卡片動作依賴 `deriveCardAction` 的回傳型別與判斷結果）

- [x] `PrepareMainTable.vue` 內部從 `BTable` 改為 CSS grid/flex 卡片佈局，維持原有 props（`items`/`isPending`/`isFetching`/`hasUsers`）與既有 emits（`enter`/`sameRework`/`diffRework`）相容；新增 `joinExisting`（或同語意命名）emit（先只負責觸發，父層串接留給票 05）
- [x] 每張卡片渲染邏輯改呼叫 `deriveCardAction` 取得單一動作，取代原本 `functions`/`status`/`show_details` 欄位裡並排的四顆按鈕與狀態文字判斷
- [x] 卡片整塊可點擊觸發對應動作（不需精準點中小按鈕），完工卡片（`complete`）只顯示狀態文字、無按鈕；重工來源卡片（`rework-source-badge`）維持唯讀徽章、不可點擊
- [x] `currentPage`/`v-model:current-page`（`defineModel`）、`BasePagination`、`sticky-header`、`prepare-table-guard` 遮罩全部移除；`isFetching` 狀態改用卡片列表整體的簡單 loading 覆蓋
- [x] `PrepareTaskRowDetails.vue` 的呼叫（`show_details`/`_showDetails` 展開機制）從 `PrepareMainTable.vue` 移除；grep 後確認無其他頁面引用該元件，檔案本身一併刪除
- [x] `isStationView`（多工單同工序唯讀查閱）判斷邏輯與行為維持不動，不套用本次卡片化或任何 UI 變更
- [ ] 人工驗證：掃描一張工單後，卡片版型/觸控尺寸/狀態顏色符合預期；各狀態組合（可進站/可加入樣式/同站重工/不同站重工/重工來源/完工/皆不可）視覺正確對應 `deriveCardAction` 的回傳
