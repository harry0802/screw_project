Status: ready-for-agent

# 工作紀錄表格：時間排序、欄位顯示/隱藏、精抽工單/爐號事後編輯

Scope: `mes/src/views/maintain/WorkStatus.vue` 展開明細（`#row-details`）後的「工作紀錄」表格（`workGroupsFor` 依拆單分組產生的一組或多組小 `BTable`）新增三個獨立但相關的功能；精抽工單/爐號編輯需要 `laravel/` 新增一支後端端點。**不動**主表格（製程清單）、不動補報工 Modal、不動時間/機台/數量既有的行內編輯機制。

## Problem Statement

生管、現場廠務用「工作紀錄」表格回溯一個拆單的完整報工歷史時，遇到三個具體卡點：

1. 紀錄依後端回傳順序排列，找不到「照時間先後看」的方式，拆單報工次數一多（尤其補報工事後補登、順序可能跟時間不一致）就很難判斷哪筆在前哪筆在後。
2. A01 站的工作紀錄欄位（進出站時間、精抽工單、精抽爐號、起訖數量、生產毛重、小中大桶、機器、人員）多達 10+ 欄，使用者當下往往只關心其中幾欄，但表格沒有「只看我要的欄位」的方式，畫面顯得雜亂。
3. 精抽工單、精抽爐號這兩個欄位建立當下（補報工／正常報工）填錯或事後需要更新，目前完全沒有編輯入口——連後端都沒有對應的 API，只能整筆刪除重報。

## Solution

1. 工作紀錄表格的「進站時間」「出站時間」兩欄開放排序（比照主表格已有的排序互動與視覺語言），其餘欄位不開放——時間是唯一對這張表有明確排序意義的維度。排序狀態不持久化、且每個工作紀錄小表格各自獨立，不透過現有依 `tableKey`（依作業編號）共用的欄位配置 composable，避免同作業編號、不同拆單的表格互相干擾彼此的排序。
2. 工作紀錄表格新增「顯示欄位」入口（跟既有「重設欄位」按鈕同排），可勾選要顯示的欄位；狀態比照欄寬/欄序存 `localStorage`（依 `tableKey` 記憶），下次回來維持上次的欄位配置，按「重設欄位」可以一併清掉。操作型欄位（`functions` 刪除按鈕）與序號欄（`seq`）鎖定必顯示，不開放隱藏。範圍只做工作紀錄表，不動主表格。
3. 精抽工單、精抽爐號兩欄改成可編輯：儲存格平常顯示解析後的文字（沿用已修好的 `formatFineDrawnList`），hover 或點擊出現鉛筆 icon，點擊後該儲存格內容原地切換成跟補報工 Modal 同款的複選 multiselect；點擊外部或按小巧的「確認」都會觸發存檔。只有「已結案」（`end_time` 有值）的紀錄能編輯，進行中的不行，跟現有時間修正規則一致。後端新增一支比照 `updateWorkTime` 骨架的端點，驗證爐號合法性、寫入 `work_amendments` 留痕。

## User Stories

1. As a 生管人員, I want 工作紀錄表格能依進站或出站時間排序, so that 我能照時間先後理解一個拆單的完整生產歷程，不用自己在腦中重新排序
2. As a 生管人員, I want 排序方向可以來回切換（遞增/遞減）, so that 我可以選擇「先看最早的」還是「先看最新的」
3. As a 生管人員, I want 每次重新展開明細時排序狀態不會被記住, so that 我不會因為上次查別的拆單留下的排序方向，誤以為這次的資料本來就是亂的
4. As a 生管人員, I want 排序只提供進站/出站時間兩個維度, so that 我不會被機台、人員、數量這些對「排序」沒有明確意義的欄位選項干擾
5. As a 現場廠務主管, I want 工作紀錄表格可以自訂要顯示哪些欄位, so that 我平常只看我在意的那幾欄，畫面不會因為 A01 站十幾個欄位而顯得雜亂
6. As a 現場廠務主管, I want 欄位顯示/隱藏的設定會被記住, so that 我不用每次展開明細都重新勾選一次
7. As a 現場廠務主管, I want 按「重設欄位」可以連欄位顯示/隱藏一起復原, so that 我在設定亂掉或想從頭開始時只需要按一顆按鈕
8. As a 生管人員, I want 「刪除」跟「序號」欄位不能被隱藏, so that 我不會不小心把唯一的刪除入口或列的定位參考藏起來，導致找不到怎麼操作
9. As a 生管人員, I want 欄位顯示/隱藏只影響工作紀錄表格，不影響上面的製程清單主表格, so that 兩張表格的欄位配置互不干擾，我調整其中一個不會意外改到另一個
10. As a 生管人員, I want 精抽工單填錯時可以直接在表格上修正, so that 不用整筆刪掉工作紀錄重新補報工一次
11. As a 生管人員, I want 精抽爐號填錯時可以直接在表格上修正, so that 不用整筆刪掉工作紀錄重新補報工一次
12. As a 生管人員, I want 精抽工單/爐號平常以純文字顯示、只有需要編輯時才切換成可勾選的下拉選單, so that 表格平常保持乾淨，不會因為每一列都常駐一個下拉選單元件而顯得擁擠
13. As a 生管人員, I want 只有已結案（有出站時間）的工作紀錄可以編輯精抽工單/爐號, so that 我不會誤改一筆現場還在進行中、資料尚未定案的紀錄
14. As a 生管人員, I want 修改精抽爐號時系統會即時檢查這個爐號是否屬於這張工單的合法清單, so that 我不會因為手誤或記錯把不存在的爐號寫進去，事後才發現資料對不起來
15. As a 生管人員, I want 爐號驗證失敗時錯誤訊息直接顯示在編輯的地方, so that 我能馬上知道是哪個爐號不合法並當場修正，不用在幾秒內看懂一閃即逝的提示
16. As a 專案維護者, I want 精抽工單/爐號的每次修改都寫入 `work_amendments` 留下誰在何時改了什麼、舊值新值, so that 未來料件追溯有問題時，能回溯這筆 Work 的精抽爐號紀錄是否被事後更動過
17. As a 開發者, I want 精抽工單/爐號編輯的後端規則（已結案限定、爐號合法性驗證）比照既有 `updateWorkTime` 的骨架實作, so that 這支新端點的行為模式跟現有的時間修正端點一致，維護者不用學一套新的心智模型
18. As a 開發者, I want 欄位顯示/隱藏的持久化邏輯延伸既有的 `useResizableColumns` composable，而不是新增一套平行的狀態管理, so that 同一張表格的「欄位配置類」偏好（順序、寬度、顯示與否）統一在一個地方讀寫，不會有兩份 localStorage 邏輯互相不同步
19. As a 生管人員, I want 精抽工單/爐號的下拉選單跟補報工 Modal 裡同名欄位用同一套元件與搜尋互動, so that 我不用在同一頁面學兩種不同的選取方式

## Implementation Decisions

**時間排序**
- 進站時間、出站時間兩個欄位定義加上 `sortable: true`（影響 `WORK_FIELDS_PREFIX`，連帶套用到 `DEFAULT_WORK_FIELDS` 與 `WORK_FIELDS_BY_OPERATION.A01`）。
- 排序狀態存在每個工作紀錄 `BTable` 實例自己的本地狀態，不透過 `workColumnsFor`（依 `work-${operation_number}` 快取、同作業編號共用）也不寫 `localStorage`。
- 排序欄位的表頭視覺（chevron 指示、`#head()` 客製箭頭）比照主表格既有的 `mainSortOrderFor` / `.sort-indicator` 做法，維持同一套視覺語言。
- 其餘欄位（機台、人員、數量、精抽工單/爐號）不開放排序。

**欄位顯示/隱藏**
- 延伸 `useResizableColumns` composable：欄位定義新增 `lockedVisible` 旗標（`functions`、`seq` 設為 `true`），composable 內部狀態與 `localStorage` 持久化結構新增每個欄位的 `hidden` 布林值，回傳新增 `visibleFields`（computed，過濾掉 `hidden` 為真、但 `lockedVisible` 一律顯示）與 `toggleFieldVisibility(key)`（拒絕對 `lockedVisible` 欄位生效）。
- `resetColumns()` 沿用現有邏輯（清空整個 `localStorage` 條目）即可連帶重置顯示狀態，不需要額外處理。
- 只套用到工作紀錄表格；主表格（`DEFAULT_MAIN_FIELDS` / `mainBodyFields`）不受影響、不新增對應 UI。
- 每個工作紀錄卡片標頭（`task-work-group-header` 旁）新增「顯示欄位」按鈕，跟既有「重設欄位」按鈕同排，點擊開啟勾選面板，列出該表格所有非鎖定欄位供勾選。

**精抽工單/爐號事後編輯**
- 後端（`laravel/`）：`WorkAmendmentController` 新增 `updateFineDrawn(Request $request, string $work)`，路由 `PATCH work-amendment/work/{work}/fine-drawn`，放在既有 `work-amendment` 路由群組內。
  - Validation：`fine_drawn_work_orders`／`fine_drawn_heat_nos` 皆為 `nullable|array` + 每項 `string`，與 `backfill` 現有規則一致。
  - 讀取既有 Work；不存在回 404；`end_time` 為 `null`（進行中）一律 422 拒絕，訊息比照 `updateWorkTime` 的「進行中的報工無法修改時間」語氣。
  - 若送出的 `fine_drawn_heat_nos` 非空，重用既有 `assertFineDrawnHeatNosValid($work->task_id, ...)` 做合法性驗證，比對邏輯與 `backfill` 完全一致（依這筆 Work 所屬 Task 反查工單號碼）。
  - 只針對請求中實際帶到、且值與現存 JSON 字串不同的欄位寫入 `work_amendments`（`action` 新增一個獨立值 `fine_drawn_edit`，與既有 `backfill`／`time_range_edit` 區分），`target_type` 沿用 `work`。
  - 更新成功後回傳 `showWork($work)`（沿用既有私有方法），前端拿到的資料形狀與其他端點一致。
- 前端（`mes/`）：
  - `#cell(fine_drawn_work_orders)` / `#cell(fine_drawn_heat_nos)` 兩個既有的顯示用 cell 模板擴充成「顯示/編輯」雙態：預設渲染 `formatFineDrawnList()` 文字 + hover 才淡入的鉛筆 icon；點擊後該儲存格內容原地換成 multiselect（`:multiple="true" :close-on-select="false"`，比照補報工 Modal 裡同名欄位的設定），不使用 Popover 或額外浮動容器——沿用機台欄「儲存格內建 multiselect + teleport 下拉」已驗證過的技術路線，避免二層浮動元件互相干擾 click-outside 判斷。
  - `row.item.end_time` 為空（進行中）時不顯示鉛筆 icon、儲存格維持純文字顯示且不可點擊進入編輯，比照現有 `start_time`/`end_time` 輸入框 `:disabled` + `:title` 的處理方式給出原因提示。
  - 存檔時機：點擊編輯區塊外部（含切到別欄）視為隱含確認並送出 PATCH；編輯區塊內另外提供一顆小「確認」按鈕明確送出，兩種觸發方式皆有效。
  - 送出成功：呼叫既有 `refreshSchedule` 更新資料、`highlightWork` 高亮該列，跟 `setWork`/`updateWorkTime` 現有的成功回饋模式一致。
  - 送出失敗（後端 422，通常是爐號不合法）：編輯區塊不關閉，錯誤訊息（`error.response?.data?.message`）就地顯示在編輯區塊內，不用畫面右上角的 toast——這是驗證型錯誤，需要使用者停留原地修正，跟補報工 Modal 的 `errorMessage` / `BAlert` 是同一種處理邏輯，跟機台/數量欄位存檔失敗才用 toast 的模式不同（那些是操作型錯誤，重試即可）。
  - 不需要像補報工 Modal 一樣在送出前多打一次 `available-heat-no` 做前端預檢——這裡只有單一 PATCH 請求，後端 422 的回應已經足夠當下回饋，沒有補報工那種「先驗證、再送出主要請求」的兩段式流程。

## Testing Decisions

- 只測試「外部可觀察的行為」，比照專案既有的 vitest 慣例（`.claude/rules/vitest-testing-principle.md`）與 `mes/src/components/useResizableColumns.test.js` 這份既有測試同一套風格：不斷言私有實作、不斷言 DOM 結構細節，只斷言回傳的 state/function 產出的可觀察結果。
- **欄位顯示/隱藏**（`useResizableColumns` 的延伸）：延用 `useResizableColumns.test.js` 同一份檔案（同一個 seam），比照現有 `describe("useResizableColumns - reorder")` 的組織方式新增 `describe("useResizableColumns - visibility")`。至少涵蓋：`toggleFieldVisibility` 切換後 `visibleFields` 正確排除該欄、`lockedVisible` 欄位呼叫 `toggleFieldVisibility` 無效果仍然可見、`resetColumns()` 後顯示狀態回到全部可見、重新 `useResizableColumns()`（模擬重新整理頁面）能從 `localStorage` 還原先前的隱藏狀態。
- **精抽工單/爐號編輯**（後端）：Laravel Feature test，新檔案比照既有 `tests/Feature/Api/Work/WorkAmendmentTimeEditTest.php` 的 seam 與寫法（同一個 `WorkAmendmentController`，同樣用 `DatabaseTransactions` + 建立 closed/in-progress 兩種 Work fixture）。至少涵蓋：已結案 Work 可成功更新並回傳新值、進行中 Work 回 422、送出不合法爐號回 422 且不寫入、成功更新時 `work_amendments` 確實新增對應 `action=fine_drawn_edit` 紀錄、只有實際變動的欄位才寫入 amendment（送出跟現存值相同的資料不留痕）。
- **排序**：不新增自動化測試。排序完全委派給 `BTable` 內建的 `sortable` 機制（比對既有主表格排序，同樣沒有自動化測試），行為靠肉眼驗證即可。
- **前端編輯互動（點擊切換顯示/編輯、hover 顯示鉛筆 icon、Popover 式存檔時機）**：不新增自動化測試，比照專案既有慣例（補報工 Modal、人員編輯 Modal 等既有互動也都沒有元件層級測試）——`mes/` 目前只在 composable 層級寫測試，UI 互動屬人工驗證範圍。

## Out of Scope

- 主表格（製程清單）的欄位顯示/隱藏——這次明確只做工作紀錄表格。
- 排序功能擴及進站/出站時間以外的欄位（機台、人員、數量、精抽工單/爐號皆不可排序）。
- 把時間/機台/數量既有的行內編輯改成 Modal 或其他互動模式——這次的精抽工單/爐號編輯刻意不影響這幾個已上線、驗證過的既有欄位。
- 精抽工單/爐號編輯的稽核歷程前端檢視 UI——沿用 `work/CONTEXT.md` 既有的刻意決策，只寫入 `work_amendments` 供事後查證，不提供任何畫面讓使用者查看異動歷史。
- 新增 `BPopover` 或任何新的浮動容器元件——技術路線已定案改用儲存格內容切換（原地顯示/編輯雙態），不引入這個專案目前完全沒用過的元件。
- 進行中（`end_time IS NULL`）Work 的精抽工單/爐號編輯——一律不可編輯，沒有例外或繞過方式。
- 精抽工單（`fine_drawn_work_orders`）的合法性驗證——只有精抽爐號有 ERP 合法清單比對，精抽工單維持現況（自動完成建議、非強制驗證），這次不新增。

## Further Notes

- 本次規劃透過 `/grill-with-docs` 逐輪確認，過程中一個關鍵轉折：使用者原本提議把精抽工單/爐號編輯直接併入補報工 Modal、擴充成通用的「編輯」功能（涵蓋時間/機台/數量），但考量到現有時間/機台/數量欄位是刻意設計成行內編輯（已有專門票券與大量註解說明原因），且補報工 Modal 現有的驗證邏輯（「新紀錄是否與進行中 Work 撞時段」）不能直接套用在「編輯既有紀錄」上，最終定案維持行內編輯的技術路線、只是加上顯示/編輯雙態切換，範圍不擴及其他欄位。
- 另一個轉折：使用者最初設想用 `BPopover` 呈現編輯介面，但這個專案目前完全沒有使用過 `BPopover`，而 `vue-multiselect` 的下拉選項是用 `:use-teleport="true"` 搬移到 `<body>` 渲染的，Popover 自己的 click-outside 判斷容易誤判「點在被搬移的選項上」為「點在外面」而提早關閉/存檔。改用儲存格內容原地切換（沿用機台欄已驗證過的做法）可以達成幾乎相同的視覺效果，同時避開這個雙層浮動元件的已知風險，也不需要引入新元件。
- `mes/CONTEXT.md` 這次對話中已建立（先前是空白），定義了「已結案」「精抽工單」「精抽爐號」三個詞彙，與 `work/CONTEXT.md` 的既有語彙（Work、Task、報工記錄）互相參照，供之後的功能沿用同一套詞彙，避免各自造詞。
- 稽核 `action` 值 `fine_drawn_edit` 是這次新提出的命名，跟既有 `backfill`／`time_range_edit` 同一套風格（動詞化的動作描述），供後續如果要在資料庫層級查詢/篩選各類異動時有一致的字典值可用。

## Comments
