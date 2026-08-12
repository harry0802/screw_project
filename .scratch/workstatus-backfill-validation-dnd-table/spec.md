Status: ready-for-agent

# WorkStatus 補報工表單驗證與表格 DnD/欄寬/Tooltip

Scope: `mes/src/views/maintain/WorkStatus.vue`（唯一異動檔案，另外會拆出幾個新的 composable 檔案，見下方 Implementation Decisions）。不動後端（`laravel/`）任何檔案。新增 `mes/` 專案的 Vitest 測試基礎設施（`mes/vitest.config.js`、`mes/package.json` 的 `test` script 與 `vitest`/`jsdom` devDependencies 已完成安裝，見 Further Notes）。

## Problem Statement

`WorkStatus.vue` 的補報工（backfill）Modal 目前有三個問題：(1) 精抽工單／爐號欄位沒有預設值，也沒有檢查輸入的爐號是不是真的屬於這張工單；(2) 起訖時間沒有預設值，使用者要自己算銜接時間，且前端完全沒有攔阻「填入未來時間」或「跟現場正在進行的報工重疊」這兩種會被後端 422 擋下、但使用者要送出才會發現的錯誤；(3) 表單完全沒有結構化驗證，機台欄位甚至可以留空送出。另外，頁面上的三個表格（批次主表、拆單狀態表、工作紀錄表）欄位固定死、欄寬固定死，資料量大、欄位多時使用者無法依自己的需求調整版面；工作紀錄表裡的「拆單」欄在單一拆單情境下會重複顯示同一個值，是多餘資訊。

## Solution

補報工 Modal 改為：開啟時依這個拆單（task）「最近一筆已完成」的 work 記錄自動預帶起訖時間（銜接上一筆的 `end_time`）與精抽工單／爐號（僅 A01 站別），使用者可修改；爐號欄位改成複選下拉，選項來源固定是 Tiptop 回傳的「這張工單合法爐號清單」，結構上就不可能選到不合法的值。整個表單改用 `zod` 定義 schema 做前端驗證，錯誤訊息顯示在既有的頂部 `BAlert`。機台欄位改用可手動輸入的 multiselect（`vue-multiselect` `taggable`），因為機台清單可能很長，允許使用者直接打比選容易。

三個表格新增欄位順序拖曳（`vuedraggable`）與欄寬拖拉（自製輕量 composable）能力，欄位太窄時內容自動截斷並用 `title` 屬性顯示完整內容，排列狀態存 localStorage（依表格 + `operation_number` 分 key），並提供「重設欄位」按鈕。工作紀錄表的「拆單」欄整個拿掉。

## User Stories

1. As a 後台維護人員, I want 開啟補報工 Modal 時系統自動帶入起訖時間（銜接這個拆單上一筆已完成報工的結束時間，若完全沒有前筆記錄則帶目前時間）, so that 我不用自己回頭查上一筆報工結束在幾點
2. As a 後台維護人員, I want A01（打頭）站別的補報工 Modal 自動帶入這個拆單最近一筆已完成報工的精抽工單／爐號, so that 我不用每次都重新輸入跟上一筆一樣的資料
3. As a 後台維護人員, I want 爐號欄位只能從「這張工單」在 Tiptop 登記的合法爐號清單裡複選, so that 我不會不小心填入一個跟這張工單對不起來的爐號
4. As a 後台維護人員, I want 爐號清單為空或還沒查到資料時能看到明確提示, so that 我知道不是系統壞了、還是這張工單本來就查不到爐號
5. As a 後台維護人員, I want 精抽工單欄位可以留空（不像爐號是必填）, so that 現場常見「沒有精抽工單號碼、只有爐號」的情況也能正常補報工
6. As a 後台維護人員, I want 補報工的結束時間不能晚於目前系統時間, so that 我不會送出一筆「未來」的報工被後端 422 擋下才發現
7. As a 後台維護人員, I want 如果這個拆單目前有一筆「進行中」（尚未報工結束）的 work，補報工的結束時間不能晚於那筆進行中 work 的開始時間, so that 我在前端就能發現時間重疊，不用等後端回錯誤才知道
8. As a 後台維護人員, I want 機台、起訖時間、至少一名人員為補報工的必填欄位, so that 系統不會讓我送出一筆缺少關鍵資訊的報工紀錄
9. As a 後台維護人員, I want 機台欄位可以直接手動輸入（不強制從下拉選單挑選）, so that 機台清單很長的時候我可以直接打字，不用在落落長的清單裡找
10. As a 後台維護人員, I want 表單驗證失敗時，錯誤訊息顯示在 Modal 頂部（跟現有「改時間」「編輯人員」兩個 Modal 一致的位置與樣式）, so that 我不用適應一個新的錯誤呈現方式
11. As a 後台維護人員, I want 主表、拆單狀態表、工作紀錄表這三個表格的欄位順序都可以拖曳調整, so that 我可以把自己常看的欄位排在前面
12. As a 後台維護人員, I want 這三個表格的欄寬都可以用滑鼠拖拉調整, so that 資料密度高的欄位（例如生產重量）可以拉寬看清楚，不重要的欄位可以縮窄
13. As a 後台維護人員, I want 欄位內容太窄被截斷時，滑鼠移上去能看到完整內容（tooltip）, so that 我不會因為欄位太窄而看不到真正的資料
14. As a 後台維護人員, I want 我調整過的欄位順序與寬度，重新整理頁面後還在, so that 我不用每次登入都重新調整一次版面
15. As a 後台維護人員, I want 工作紀錄表在不同作業（`operation_number`）下的欄位排列各自獨立記憶, so that A01 跟其他站別的欄位排列習慣不會互相覆蓋
16. As a 後台維護人員, I want 表格上有一個「重設欄位」按鈕可以恢復預設排列, so that 我不小心拖亂之後不用清瀏覽器資料才能救回來
17. As a 後台維護人員, I want 工作紀錄表不再顯示「拆單」欄, so that 我不會在單一拆單的情境下看到同一個值重複出現在每一列
18. As a QA/測試撰寫者, I want 補報工的預設值計算邏輯（找出「最近一筆已完成 work」）、爐號合法性比對邏輯、zod schema 驗證規則都拆成獨立、可被 Vitest 單元測試涵蓋的 composable/函式, so that 之後改動這些規則時能立刻發現破壞，不用整個 Modal 手動點過一遍

## Implementation Decisions

- **新增 `mes/` 專案的 Vitest 測試基礎設施**（已完成，非本次實作待辦）：`mes/vitest.config.js`（`environment: "jsdom"`, `globals: true`，`@` alias 對齊 `vite.config.js`）、`mes/package.json` 新增 `"test": "vitest run"` script 與 `vitest`/`jsdom` devDependencies。未安裝 `@vue/test-utils`——這次要測試的邏輯全部是不依賴元件掛載的 composable/純函式，可直接呼叫測試，不需要掛載元件。
- **精抽工單／爐號預設值邏輯**：新增一個 composable（例如 `useBackfillDefaults` 或直接是純函式 `findLastCompletedWork(tasksWorks)`），輸入該拆單（task）的 `works` 陣列，回傳「依 `end_time` 排序最新的一筆已完成（`end_time` 不為 null）work」，取其 `fine_drawn_work_orders`／`fine_drawn_heat_nos`（JSON 字串需 parse，仿照 `work/` repo 的 `parseJsonField` 防護寫法）與 `end_time` 作為新表單的預設 `start_time`。**不做**「進行中 REWORK 優先」的判斷（`work/` 那邊的 `activeRework ?? lastCompleted` 邏輯裡的 `activeRework` 分支這次不搬過來，因為重工規則還未定案）。若拆單完全沒有已完成 work，起訖時間退回帶目前時間，精抽工單/爐號留空。
- **爐號合法性清單**：開啟 A01 站別的補報工 Modal 時，呼叫既有的 `GET /tiptop/available-heat-no?work-order-no={sfb01}`（`sfb01` 從 schedule 資料取得），結果作為 `vue-multiselect` 的 `multiple: true` 選項來源。比對邏輯（其實只是拿它當 options，不需要額外比對函式，因為選單本身就限制只能選清單內的值）；但仍拆出一個小的 `isHeatNoAllowed(heatNo, heatNoList)`（case-insensitive）純函式供 Vitest 測試涵蓋這條規則本身的正確性，即使 UI 層是靠 multiselect 的選項限制來保證。清單為空時在欄位下方顯示提示文字（例如「查無這張工單的合法爐號」）。
- **zod schema**（新檔或直接寫在 `WorkStatus.vue` 內的 `<script setup>`，不建立共用 `validation/` 目錄）：
  - `machine`: `z.string().min(1)` — 必填，所有作業共用（因為 `machine` 出現在所有已知 `BACKFILL_FIELDS_BY_OPERATION` 分組）
  - `start_time` / `end_time`: 必填 date，`end_time > start_time`
  - `end_time <= now()`
  - 若該 task 有進行中 work（`end_time IS NULL`），`end_time <= 該筆進行中 work 的 start_time`
  - `personnel`: 陣列，`min(1)`
  - `fine_drawn_heat_nos`（A01 限定）: 陣列 `min(1)`（必填）
  - `fine_drawn_work_orders`（A01 限定）: 陣列，可為空（非必填）
  - 其餘數量類欄位（`start_quantity`/`end_quantity`/`ok_quantity`/`gross_production_weight`/`small_drum`/`medium_drum`/`large_drum`）維持現況為選填數字，不在這次必填規則範圍內
  - 這個 schema 拆成一個獨立的建構函式（例如 `buildBackfillSchema({ operationNumber, inProgressStartTime })`），因為「A01 限定必填」與「進行中 work 時間上限」都是執行期才知道的動態規則，schema 需要依這养參數組裝，這個函式本身也是 Vitest 的測試對象
  - 驗證失敗時，取 zod error 的第一條訊息塞進既有的 `backfillModal.errorMessage`，顯示在現有的頂部 `BAlert`（沿用現有樣式，不新增 inline per-field 錯誤 UI）
- **人員不記錄個別進出站時間**（issue 03 實作途中追加的決策，原始 spec 未涵蓋）：這組人員是同組作業，補報工只需要知道「這張單子」（這筆補報工紀錄）的起訖時間，不需要每個人各自的進站/出站時間。因此補報工 Modal 的人員表格拿掉「進站時間」「出站時間」兩欄，`addPersonnel` 不再複製表單時間到每個人員項目，送出 payload 的 `personnel` 只帶 `user_id`（後端 `WorkAmendmentController::backfill()` 的 `personnel.*.start_time`/`personnel.*.end_time` 本來就是 `nullable`，不用改後端）。範圍限定在補報工 Modal；「改時間」`timeEditModal`／「編輯人員」`personnelEditModal` 這兩個維護既有 work 個別人員時間的獨立功能不受影響、未調整。
- **機台欄位**：`vue-multiselect` 加上 `:taggable="true"`、`@tag` handler（把使用者輸入的新值加進選項並選取），`:multiple="false"` 維持單選，選項來源維持現有 `machinesFor(schedule)`（依作業別分類，不額外處理/格式化顯示文字）
- **表格 DnD + 欄寬拖拉 composable**：新增一個共用 composable（例如 `useResizableColumns(tableKey, defaultFields)`），三個表格（主表 `fields`、拆單狀態表 `taskFields`、工作紀錄表依 `operation_number` 動態的欄位組）各自呼叫一份實例：
  - 欄位順序：`vuedraggable` 包住 `<th>` 群組，`v-model` 綁定欄位陣列順序，拖曳結束後寫回 composable 內部狀態並存 localStorage
  - 欄寬：監聽欄位邊界的 `mousedown` → `mousemove`（調整該欄 `width` px 值，存在 `<col>` 或直接用 inline style）→ `mouseup` 結束，結束後寫入 localStorage
  - localStorage key：`workstatus-cols-{tableKey}`，工作紀錄表的 `tableKey` 需併入 `operation_number`（例如 `work-A01`、`work-default`），因為不同作業的欄位組合不同（見 `WORK_FIELDS_BY_OPERATION`），排列不該互相覆蓋
  - 提供 `resetColumns()` 方法清除該表格對應的 localStorage 並回復傳入的 `defaultFields`，UI 上是表格右上角一顆「重設欄位」按鈕
  - 欄位資料的持久化/還原、reset 邏輯是純狀態操作（不牽涉真實 DOM 拖曳事件模擬），是這次 Vitest 覆蓋的重點；實際 mousedown/mousemove 的拖曳互動邏輯用人工驗證
- **欄位截斷 + tooltip**：太窄的儲存格內容用 CSS `text-overflow: ellipsis` 搭配既有的 `title` 屬性慣例（沿用 codebase 現有模式，不引入 `BTooltip`），套用在所有非功能性文字欄位
- **工作紀錄表拆單欄**：`workFieldsFor()` 移除 `includeTaskNo` 參數與相關過濾邏輯，`task_no` 一律不進入回傳的欄位陣列（不管 `workGroupsFor()` 回傳單一 flat 分組或多個 task 分組），`WORK_FIELDS_PREFIX` 常數本身移除 `task_no` 這筆定義
- **後端不動**：`WorkAmendmentController::backfill()` 這次不新增爐號/機台的後端驗證（已於 grilling 階段決議：前端先做，後端範圍另外處理），也不新增接收 `fine_drawn_work_orders`/`fine_drawn_heat_nos` 的欄位——**注意**：這代表這次改動送出的爐號/精抽工單資料目前後端 `backfill` API 不會接收也不會寫入，純粹是前端 UI 先把驗證/預帶邏輯做好；若之後要讓這兩個欄位真正寫進 `works` 表，需要另外擴充 `WorkAmendmentController::backfill()` 的 validate 陣列與 insert 邏輯（不在這次範圍內）。

## Testing Decisions

好的測試只驗證對外可觀察的行為（輸入 → 回傳值），不驗證元件內部實作細節或 DOM 結構。

- **本次新增的測試基礎設施**：`mes/` 首次導入 Vitest（`mes/vitest.config.js`，`environment: jsdom`）。
- **Seam（唯一測試層級）**：從 `WorkStatus.vue` 拆出的純函式／composable，全部不依賴元件掛載，直接呼叫測試：
  - `findLastCompletedWork(works)`：涵蓋「有多筆已完成取最新」「全部未完成回傳 null」「空陣列回傳 null」「JSON 欄位 parse 失敗時容錯」
  - `isHeatNoAllowed(heatNo, heatNoList)`：涵蓋「完全比對」「大小寫不敏感」「清單為空」「輸入為 null/空字串」
  - `buildBackfillSchema({ operationNumber, inProgressStartTime })` 產生的 zod schema：涵蓋「A01 缺爐號應驗證失敗」「非 A01 不檢查爐號」「機台留空應驗證失敗」「`end_time` 晚於 `now` 應驗證失敗（需注入可控的 now，不直接呼叫 `Date.now()`）」「`end_time` 晚於 `inProgressStartTime` 應驗證失敗」「`personnel` 空陣列應驗證失敗」「合法輸入應驗證成功」
  - `useResizableColumns` 的狀態邏輯：涵蓋「reorder 後寫入並可從 localStorage 還原」「resize 後寫入並可還原」「resetColumns 清除 localStorage 並回復預設欄位」「不同 `tableKey` 互不影響」（用 vitest 的 `jsdom` 環境內建 `localStorage`，或視需要 mock）
- **前端 Modal/表格的 DOM 互動（開 Modal、拖曳、mousedown/mousemove 產生的視覺結果、`title` tooltip 是否正確顯示）不列入這次自動化測試範圍**，沒有安裝 `@vue/test-utils`／`@testing-library/vue`，這次不引入元件掛載測試；改用人工驗證：開補報工 Modal 確認預設值正確、爐號選單只能選到合法值且清單為空有提示、必填欄位留空無法送出且錯誤訊息正確顯示在頂部、機台欄位可手動輸入、三個表格的欄位可拖曳排序與拉寬、重整頁面後排列還在、不同作業的工作紀錄表排列互不覆蓋、「重設欄位」按鈕能恢復預設、工作紀錄表不再出現「拆單」欄。
- 若之後要擴大到元件層級測試（例如驗證 Modal 開啟時實際顯示的欄位），需要先評估是否安裝 `@vue/test-utils`——這次刻意不做，避免為了一次表單修正引入整套元件測試基礎設施。

## Out of Scope

- 後端 `WorkAmendmentController::backfill()` 的爐號/機台驗證與 `fine_drawn_work_orders`/`fine_drawn_heat_nos` 欄位接收——已決議這次只做前端，後端範圍留待之後處理。
- 補報工預帶邏輯裡的「進行中 REWORK 優先」判斷（`work/` repo 的 `activeRework` 分支）——重工規則尚未定案，這次不搬過來。
- 掃描槍輸入模式（`work/` repo 的 `useFineDrawnWorkOrder.ts` 掃描/手動雙模式）——`WorkStatus.vue` 是後台補登頁面，不需要掃描槍情境，只做手動 multiselect。
- 跨 `mes/`／`work/` 兩個獨立 repo 抽共用套件/composable——這次選擇直接在 `mes/` 複製一份等價邏輯，不做共用套件重構。
- 「拆單狀態」表格（`taskFields`，狀態切換／補報工按鈕）本身的結構——維持不變，只有工作紀錄表的 `task_no` 欄位被移除。
- 元件層級（`@vue/test-utils`）的自動化測試、Modal 實際渲染/互動的自動化測試。
- 表格框架的架構性替換（例如導入 TanStack Table）——已決議用輕量自製 composable，不做大規模表格框架遷移。

## Further Notes

- 這次的補報工爐號驗證/預帶邏輯，設計上直接參考 `work/src/modules/working/composables/useFineDrawnWorkOrder.ts` 與 `work/src/modules/working/composables/useWorkingForm.ts`（`initForStatus` 函式）裡已經跑在生產環境的規則，但**改寫成 `mes/` 自己的一份**（不 import 跨 repo），且拿掉掃描模式與 `activeRework` 判斷這兩塊，只保留「取最近一筆已完成 work 當預設」與「爐號比對」兩條核心規則。
- 爐號合法性資料來源 `GET /tiptop/available-heat-no` 的實際比對邏輯（依工單規格 join）在後端 SQL（`AvailableHeatNoController.php`）已經做完，前端只需要把回傳清單當作唯一合法選項來源即可，不需要重新實作比對規則本身。
- `WorkAmendmentController::backfill()` 現有的「`end_time` 不晚於 `now()`」「`end_time` 不晚於同 task 進行中 work 的 `start_time`」這兩條業務規則已經在後端存在（`laravel/app/Http/Controllers/Api/Work/WorkAmendmentController.php`），這次前端 zod 規則是「鏡射」這兩條既有規則以提前攔阻，不是新規則、也不用改後端。
- `mes/vitest.config.js` 的寫法參考 `work/vitest.config.ts`，但拿掉了 `work/` 專案特有的 `@vueuse/core` auto-import（`mes/` 沒有裝 VueUse），且用 `.js` 而非 `.ts`（`mes/` 是 plain JS 專案，`CLAUDE.md` 已明確說明）。
