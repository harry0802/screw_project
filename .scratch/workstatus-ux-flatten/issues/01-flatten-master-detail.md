# 01 — 拉平巢狀結構為 master-detail

**What to build:** `WorkStatus.vue` 的 4 層巢狀 `BTable`（批次 → 拆單 → 工作 → 人員）改為「批次列表（主表格）+ 明細面板」兩層結構。主表格「工作明細」按鈕切換選取／收合同一筆批次（`selectedScheduleId`），選取時同步設定 `operationNumber` 並觸發 `getMechines()`。明細面板（`BCard`）內含兩個互相平行、不再互相巢狀的表格：「拆單狀態」（含補報工按鈕）與「工作紀錄」（含改時間／刪除按鈕）。人員時間從獨立巢狀表格改成工作紀錄表格裡一欄唯讀文字（`work_personals` 姓名以頓號 `、` join），完整編輯仍在既有改時間 Modal 內不變。拆單只有 1 筆時，主表格上直接可改狀態，不需進明細面板。

新增 `attachWorkMeta(schedule)` 資料整形函式：把每個 work 的 machine 代碼轉成 multiselect 需要的物件，並把所屬拆單的 `task_no`／`ta_sfb001`／`task_id` 複製到每個 work 物件上，讓工作紀錄表格不需巢狀查詢就能顯示所屬拆單；初始查詢與選取批次後都要呼叫。

順手修正：`onWorkDetailsChange` 原本用 `switch` 依 `operationNumber` 決定欄位，`B01`/`E01`/`F01` 沒有 `break` 意外落到 `C01` 的欄位設定（現象一致但屬無意的 fallthrough），改用明確的 `WORK_FIELDS_BY_OPERATION` map；`getMechines()` 裡 `case "E01":` 缺少 `break`，導致 E01 站別的機台篩選條件被 `H01` 蓋掉（應為 `E;E1`），補上 `break`。這兩處都在本張票改動的同一段欄位／機台篩選邏輯範圍內，一併修正。

**Blocked by:** None — 可直接開始

**Status:** done（commit `2248188`，mes repo）

- [x] 主表格「工作明細」按鈕可切換選取／收合單一批次，選取列有視覺高亮（`tbody-tr-class`）
- [x] 選取批次後，明細面板顯示「拆單狀態」「工作紀錄」兩個平行表格，不需逐層展開 checkbox
- [x] 補報工按鈕在拆單狀態表格的每一列直接可見；改時間／刪除按鈕在工作紀錄表格的每一列直接可見
- [x] 工作紀錄表格有「人員」欄，顯示唯讀的姓名清單（頓號分隔）
- [x] 拆單只有 1 筆的批次，主表格該列可直接改狀態，不需點開明細面板
- [x] `WORK_FIELDS_BY_OPERATION` map 取代原本 fallthrough 的 `switch`，各站別欄位跟修正前行為一致
- [x] `getMechines()` 的 `E01` 機台篩選條件修正為 `E;E1`（不再被 `H01` 蓋掉），並補上 `break`
- [x] `npm run lint` 通過
