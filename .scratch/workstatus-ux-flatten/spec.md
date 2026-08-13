Status: ready-for-agent

# WorkStatus 維護頁：拉平巢狀結構、局部刷新取代整包重抓

Scope: `mes/src/views/maintain/WorkStatus.vue`。不新增／修改任何 Laravel 端點——沿用既有的 `GET /work/prepare`（列表）與 `GET /work/prepare/{id}`（單筆，`PrepareController::show`）。

## Problem Statement

`WorkStatus.vue`（`workstatus-backfill-amendment` 已完成的補報工／改時間功能所在頁面）目前是 4 層巢狀 `BTable`（批次 → 拆單 → 工作 → 人員），使用者要點開 3 層 checkbox 展開才能看到「補報工」按鈕；主表格 16 欄橫向超出視窗、巢狀展開後垂直高度不斷疊加超出頁面；更嚴重的是，任何一個欄位的寫入操作（改狀態、改數量、補報工、改時間、刪除）成功後，前端都會呼叫 `getPrepare()` 整包重新查詢工單資料並整個覆蓋 `resources.items`，導致所有展開狀態被強制收合、捲動位置跳回頂端——使用者形容為「每次修改都會重整畫面」。這三個問題讓熟悉流程的維護人員也覺得操作麻煩、效率低。

## Solution

把 4 層巢狀攤平成「批次列表 + 明細面板」的 master-detail 兩層結構：主表格點「工作明細」後，在表格下方開一個面板，面板內用兩個互相平行（不再互相巢狀）的表格分別顯示「拆單狀態」與「工作紀錄」，補報工／改時間／刪除等操作按鈕都直接可見，不用再逐層展開。人員時間從獨立的第三層巢狀表格改成「工作紀錄」表格裡的一欄唯讀文字（完整編輯仍在既有的改時間 Modal 內）。同時把「整包重抓」改成「局部刷新」：每個寫入操作成功後只呼叫 `GET /work/prepare/{id}` 重新取得被改動的那一筆批次資料，直接替換 `resources.items` 對應索引，其餘列的資料、展開狀態、捲動位置完全不受影響。主表格另外把 5 個「累計 xxx」統計欄位合併成一欄，並比照 `mes/CLAUDE.md` 既有慣例加上橫向捲動容器與 sticky header，處理欄位過寬與整頁過長兩種超版情況。

## User Stories

1. As a 後台維護人員, I want 點一次「工作明細」就同時看到這個批次底下所有拆單狀態與工作紀錄, so that 我不用再逐層點開 checkbox 才找得到要改的東西
2. As a 後台維護人員, I want 補報工按鈕直接顯示在拆單那一列, so that 我不用先展開工作、再展開人員才找得到這個按鈕
3. As a 後台維護人員, I want 改時間、刪除按鈕直接顯示在工作紀錄那一列, so that 我不用再多點一層展開
4. As a 後台維護人員, I want 明細面板一次顯示這個批次的完整拆單與工作資訊，不用逐層展開, so that 操作步驟更少、更不容易漏看資料
5. As a 後台維護人員, I want 主表格欄位精簡、次要的累計統計數字收在同一欄, so that 表格不會橫向超出畫面、看資料時不用一直橫向捲動
6. As a 後台維護人員, I want 明細面板的表格有各自獨立的捲動範圍（不是整頁一路往下長）, so that 頁面高度可控，找操作按鈕不用一直往下捲
7. As a 後台維護人員, I want 改一個欄位（狀態、數量、機台）存檔後，畫面只更新我剛剛改的那一筆批次, so that 其他列的展開狀態、我原本的捲動位置都不會被打斷
8. As a 後台維護人員, I want 補報工／改時間送出成功後，明細面板留在原地並顯示最新資料, so that 我不用重新查詢、重新點開才能繼續下一筆操作
9. As a 後台維護人員, I want 拆單只有 1 筆時，主表格上就能直接改狀態（不用進明細面板）, so that 最常見的單拆單情境維持原本的快速操作路徑
10. As a 後台維護人員, I want 換一個工單重新查詢時，先前展開的明細面板自動收起, so that 不會看到跟目前查詢結果對不上的舊資料
11. As a 系統維護者, I want 局部刷新用的是既有的 `GET /work/prepare/{id}` 單筆端點, so that 不需要新增或修改任何後端 API，風險與範圍都最小

## Implementation Decisions

- **資訊架構**：4 層巢狀 `BTable`（批次 → 拆單 → 工作 → 人員）改為「批次列表（主表格）+ 明細面板（`BCard`，內含拆單狀態表格、工作紀錄表格兩個平行表格）」。人員時間拿掉獨立巢狀表格，改成工作紀錄表格裡一欄純文字（`work_personals` 姓名以頓號 `、` join），完整編輯維持在既有改時間 Modal 內不變。
- **選取狀態**：新增 `selectedScheduleId` ref。主表格「工作明細」按鈕切換選取／收合同一筆（`selectSchedule`），選取時同步設定 `operationNumber` 並觸發 `getMechines()`。主表格用 `tbody-tr-class` 高亮目前選取列。
- **欄位精簡**：主表格從 16 欄減到 12 欄，`net_weight_sum`／`ok_qty_sum`／`small_drum_sum`／`medium_drum_sum`／`large_drum_sum` 5 欄合併成一欄「累計統計」（多行文字呈現）。
- **局部刷新取代整包重抓**：新增 `refreshSchedule(scheduleId)`，呼叫既有的 `GET /work/prepare/{id}`（回傳單一物件，shape 與列表項目一致），成功後用陣列索引賦值取代 `resources.items` 對應那一筆（Vue 3 原生支援，不需要 `splice`）。`patchTask`、`setWork`、`deleteWork`、`submitBackfill`、`submitTimeEdit` 成功後改呼叫 `refreshSchedule(scheduleId)`，不再呼叫 `getPrepare()`。`patchSchedule`（單位重欄位）維持原樣不觸發刷新，因為該端點不影響巢狀的拆單／工作資料、也不回傳可用的更新結果。`getPrepare()`（查詢按鈕觸發的整包查詢）維持不變，且新增查詢成功後重置 `selectedScheduleId = null`，避免明細面板停留在跟新查詢結果對不上的舊資料。
- **`attachWorkMeta(schedule)`**：新增的資料整形函式，把每個 work 的 machine 代碼轉換成 multiselect 需要的物件（`machineObject`），並把所屬拆單的 `task_no`／`ta_sfb001`／`task_id` 往下複製到每個 work 物件上，讓工作紀錄表格不需要巢狀查詢就能顯示所屬拆單。初始查詢、選取批次（等 `getMechines()` 完成後）、`refreshSchedule` 完成後都要呼叫。
- **工作紀錄欄位依作業編號變化**：原本 `onWorkDetailsChange` 用 `switch` 依 `operationNumber` 決定欄位，其中 `B01`/`E01`/`F01` 沒有 `break` 意外落到 `C01` 的欄位設定（現象上結果一致，但寫法是不小心的 fallthrough）。改用明確的 `WORK_FIELDS_BY_OPERATION` map（`A01` 一組欄位，其餘站別共用一組），行為與原本一致但不再依賴無意的 fallthrough。
- **順手修正**：`getMechines()` 裡 `case "E01":` 缺少 `break`，導致 E01 站別的機台篩選條件被 `H01` 的 `H01;H02` 蓋掉（應為 `E;E1`）。這個 bug 在本次改動的範圍內（同一支檔案、同一段機台篩選邏輯），一併補上 `break` 修正。
- **樣式**：明細面板套用 `max-height: 45vh; overflow-y: auto`（`.detail-panel`），主表格與明細面板內的表格都包一層 `.table-scroll-wrap { overflow-x: auto }`；`thead th` 套用 `mes/CLAUDE.md` 記載的既有 sticky header 樣式慣例。

## Testing Decisions

- 沿用 `workstatus-backfill-amendment` spec 已定案的決策：`mes/` 沒有前端測試框架、這次不引入 Vitest 或任何元件測試工具。
- 純前端互動/版面調整（無新增後端行為），**唯一驗證方式是人工瀏覽器操作**：查詢工單 → 點「工作明細」→ 在拆單狀態表格改狀態、在工作紀錄表格改數量／機台 → 補報工 → 改時間，逐一確認：(a) 畫面不再整頁收合、其他列展開狀態與捲動位置不受影響，(b) 表格不再橫向超出視窗，(c) 明細面板高度有上限、不會把頁面撐到無限長，(d) 單拆單批次仍可在主表格直接改狀態。
- `npm run lint`／`npm run build` 作為最低限度的靜態檢查（型別/語法錯誤、`no-fallthrough` 等），不能取代上述人工驗證。

## Out of Scope

- 任何 Laravel 後端變更——局部刷新沿用既有的 `GET /work/prepare/{id}`，沒有新增或修改任何端點、驗證規則、資料庫欄位。
- `workstatus-backfill-amendment` spec 已完成的補報工／改時間業務邏輯本身（欄位驗證、時間重疊檢查、`work_amendments` 留痕）——這次只動前端呈現方式與資料刷新策略，不動這些既有規則。
- `mes/` 前端測試基礎設施的建立——維持既有決定，不引入 Vitest 或元件測試工具。
- 批號查詢功能（`workstatus-backfill-amendment` issue 02，尚未開工）——與本次 UI 重排無關，不在這次範圍內處理。

## Further Notes

- 這是 `workstatus-backfill-amendment` 功能上線後的 UX 打磨延伸，問題與需求透過 `/grilling` 逐一確認（四層巢狀太深、補報工按鈕藏太深、橫向與垂直都超版、每次修改都整頁收合／捲動跳掉）。
- `GET /work/prepare/{id}`（`PrepareController::show`）已存在且 shape 與列表項目一致（單一物件而非陣列），是局部刷新機制的關鍵前提，執行前建議先確認這支端點仍維持相同 shape。
- 實作已有一版完整草稿（未 commit），可作為這份 spec 落地時的起點，但仍建議照這份 spec 重新檢視一次範圍與命名，不要照抄草稿的每一行。
