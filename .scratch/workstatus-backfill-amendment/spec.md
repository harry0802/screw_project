Status: ready-for-agent

# WorkStatus 後台維護頁：補報工／批號搜尋／改報工時間／異動歷程

Scope: `mes/src/views/maintain/WorkStatus.vue`、`laravel/app/Http/Controllers/Api/Work/`（新增 `WorkAmendmentController.php`，修改 `PrepareController.php`）、`laravel/routes/api.php`、`laravel/database/migrations/`（新表 `work_amendments`）。`work/CONTEXT.md` 的「補報工」「報工修改歷程」詞條已在規劃階段寫入，不在本次實作範圍內重複異動。

## Problem Statement

`mes/` 的後台維護頁 `WorkStatus.vue` 目前只能查詢工單號碼、修改 Task 狀態/單位重/報工數量、刪除報工，沒有任何工具可以補救「現場忘記報工」或「現場報工時間打錯」這兩種常見的資料問題；查詢也只能用工單號碼，查不了批號；而且頁面上所有的寫入動作都沒有留下「是誰改的」紀錄，一旦資料被改錯，完全無法追溯。

## Solution

在 `WorkStatus.vue` 新增「補報工」與「改報工時間範圍」兩個功能：補報工讓後台人員針對已經結束但當初漏報的生產區間，手動建立一筆完整報工資料（機台、人員、起訖時間、生產數量與桶數，欄位依製程分類動態顯示），純粹補寫歷史資料、不影響現場現況；改報工時間範圍讓已結案的報工（Work 層級與底下每位人員各自的進出站時間）可以事後修正，進行中的報工不能改。查詢區塊新增批號輸入框，與既有工單號碼並列。這兩個新動作的每一次異動都會在背後記錄使用者、時間、改了哪個欄位與新舊值，不提供任何前端 UI 讓使用者查看這份紀錄——純粹是防禦性留痕，供之後真的出事時查證用。

## User Stories

1. As a 後台維護人員, I want 針對現場漏報的生產區間手動建立一筆完整報工資料（機台、人員、起訖時間、生產數量、桶數）, so that 我可以幫現場把遺漏的報工補上，讓生產紀錄完整
2. As a 後台維護人員, I want 補報工的欄位依製程分類（operation_number）動態顯示（例如只有 A01 才有精抽工單/爐號欄位）, so that 我看到的欄位跟現有 works 列表一致，不會被要求填不相關的資料
3. As a 後台維護人員, I want 補報工的起訖時間不能晚於系統當下時間, so that 我不會不小心建立一筆「未來」的報工，破壞資料的時間邏輯
4. As a 後台維護人員, I want 如果補報工的這個 Task 現在剛好有一筆進行中（尚未報工結束）的 Work，補報工的 end_time 不能晚於那筆進行中 Work 的 start_time, so that 補登的歷史區間不會跟現場正在跑的時段重疊、產生時間軸矛盾
5. As a 後台維護人員, I want 補報工完成後系統不會自動幫這個 Task 開一筆新的空白 Work, so that 補登動作純粹是寫歷史資料，不會意外影響現場目前的生產狀態
6. As a 後台維護人員, I want 在補報工的同一個畫面裡新增多名人員、每位人員可以有自己的進出站時間（預設帶入這筆補報工的起訖時間，可個別覆蓋）, so that 我能一次把當時實際在場的所有人員都記錄進去，不用分好幾次操作
7. As a 後台維護人員, I want 用工號或姓名輸入文字搜尋（autocomplete）的方式找到要加入的人員, so that 在人員很多的情況下我能快速找到人，不用在落落長的下拉選單裡找
8. As a 後台維護人員, I want 查詢區塊同時提供工單號碼與批號兩個輸入框，填哪個查哪個, so that 我不用先查到工單號碼才能用批號回頭找資料
9. As a 後台維護人員, I want 修改一筆已結案報工（Work 層級）的起訖時間, so that 我能修正現場當初打錯的報工時間
10. As a 後台維護人員, I want 修改一筆已結案報工底下、某位人員自己的進出站時間, so that 我能修正個別人員記錯的進出站時間，不用連整筆報工的時間都動
11. As a 後台維護人員, I want 「進行中」（尚未報工結束）的報工不能被修改時間（不管是 Work 層級還是人員層級）, so that 正在跑的生產區間不會被誤改，破壞即時看板的判讀
12. As a 系統維護者, I want 每次「補報工」與「改報工時間範圍」都在背後記錄下是誰做的、何時做的、改了哪個欄位、改前改後的值, so that 之後資料出問題時能查到真正的異動軌跡，不用一路排查猜測
13. As a 系統維護者, I want 這份異動紀錄的使用者身份是後端從認證 token 推斷（`auth()->id()`），不是採信前端 request body 裡的值, so that 這份紀錄真的能拿來稽核，不會被任何人簡單地偽造成別人做的
14. As a 系統維護者, I want 這份異動紀錄的使用者身份推斷需要的 `auth:sanctum` 中介層只套用在這次新增的 3 個路由上, so that 其餘 20 幾個既有 `/api/work/*` 路由（原本就沒有掛驗證）的行為完全不受影響，不會意外把某個現場流程擋在驗證門外
15. As a 使用者（現場或後台人員）, I want 這份異動紀錄不會在任何畫面上被看到, so that 這份稽核機制是純防禦性的，不會變成一個大家都在意、甚至互相猜忌的日常功能
16. As a 系統維護者, I want 這份異動紀錄只涵蓋「補報工」跟「改報工時間範圍」這兩個動作, so that 頁面上其他既有的寫入動作（改 Task 狀態、改單位重、改報工數量/桶數、刪除 works）維持現況、不被這次改動意外波及，範圍與資料量都可控
17. As a 後台維護人員, I want 批號查詢不影響既有工單號碼查詢的行為, so that 我原本熟悉的查詢方式不會被這次改動打壞
18. As a QA/測試撰寫者, I want 新的 3 個 HTTP 端點與 `batch_no` 查詢參數有 Feature test 覆蓋驗證規則、業務規則與資料寫入, so that 之後有人改動這塊邏輯時能立刻發現規則被破壞，不用等現場回報才發現

## Implementation Decisions

- **新表 `work_amendments`**：`id`、`action`（`backfill` | `time_range_edit`）、`target_type`（`work` | `work_personal`）、`target_id`、`field`（nullable，`time_range_edit` 用，值為 `start_time`/`end_time`；`backfill` 為 null）、`old_value`（nullable string）、`new_value`（text，`backfill` 存整包 payload 的 JSON snapshot，`time_range_edit` 存單一時間字串）、`user_id`（not nullable，來自 `auth()->id()`）、`created_at`。只增不改、無 `updated_at`。
- **新 Controller `WorkAmendmentController`**，三個動作：
  - `backfill`：驗證 `task_id`（required, exists）、`start_time`/`end_time`（required date，`end_time` 須晚於 `start_time`）、生產數量/桶數/機台（nullable）、`personnel` 陣列（每筆 `user_id` required+exists，`start_time`/`end_time` nullable，缺省時取用 Work 的起訖時間）。業務規則：`end_time` 不得晚於 `now()`；若該 `task_id` 目前有一筆 `works.end_time IS NULL` 的進行中紀錄，`end_time` 不得晚於那筆的 `start_time`。DB transaction 內：insert `works`（`created_by = auth()->id()`）→ 逐筆 insert `work_personals` → insert 一筆 `work_amendments`（`action=backfill`）。不連帶開新 Work。
  - `updateWorkTime`：修改指定 `work` 的 `start_time`/`end_time`（nullable，至少一個）。業務規則：目標 Work 的 `end_time` 若為 `NULL`（進行中）則拒絕（422）。對每個實際變更的欄位各 insert 一筆 `work_amendments`（`action=time_range_edit`, `target_type=work`），再更新 `works`。
  - `updateWorkPersonalTime`：邏輯同上，但業務規則檢查的是該 `work_personal` 所屬 `work.end_time` 是否已結案（需 join `works`），`target_type=work_personal`。
- **路由與驗證範圍**：在既有 `Route::prefix('work')->group()`（`routes/api.php`）內新增一個嵌套的 `auth:sanctum` 子群組，只包這 3 條新路由（`POST work-amendment/backfill`、`PATCH work-amendment/work/{work}`、`PATCH work-amendment/work-personal/{work_personal}`）。其餘既有 `/api/work/*` 路由（目前完全在 `auth:sanctum` 之外）不動、行為不變。`mes` 前端的 axios 攔截器本來就會替每個請求帶 Bearer token，這 3 條新路由套驗證不需要額外前端改動。
- **`PrepareController::index()` 新增 `batch_no`**：獨立於既有 `filter=field:value` 字串解析機制之外，用 `$request->validate(['batch_no' => 'nullable|string'])` + `->when($batchNo, fn($q) => $q->where('sfb_file.ta_sfb001', $batchNo))` 加進既有 query chain（`sfb_file` 這個 join 已經存在，不需改 join）。不修改 `filter=` 解析邏輯本身。
- **前端查詢區塊**：工單號碼、批號兩個獨立輸入框並列，共用一個查詢按鈕；`batch_no` 作為獨立 query param 送出，跟既有的 `filter=sfb01:` 機制互不影響、可同時或分別帶值。
- **前端補報工 Modal**：欄位依 `operationNumber` 動態顯示（沿用現有 works 列表欄位邏輯的同一套規則）；機台選擇沿用既有的 machine multiselect 設定；人員用單選 autocomplete（工號/姓名）搜尋＋「新增人員」按鈕加入清單，清單內每位人員可各自編輯進出站時間（預設帶入 Modal 的起訖時間）並可移除。送出後端驗證失敗（422）時要把後端訊息顯示給使用者（例如時間跟進行中報工重疊），不能只是 `console.log`。
- **前端改報工時間範圍 Modal**：每筆 works 列表資料新增「改時間」動作，`end_time` 為 null（進行中）時停用該動作；Modal 內可編輯 Work 本身的起訖時間，以及該筆 Work 底下每位人員各自的進出站時間。

## Testing Decisions

好的測試只驗證對外可觀察的行為（HTTP request → response + DB 狀態），不驗證 controller 內部實作細節。

- **唯一 seam：新增的 3 個 `/api/work/work-amendment/*` HTTP 端點，加上 `GET /api/work/prepare` 新增的 `batch_no` 參數**，用 Laravel Feature test（`tests/Feature/Work/WorkAmendmentTest.php` 或同等命名）覆蓋：
  - `backfill`：成功建立 work + work_personals + 一筆 `work_amendments`（`action=backfill`）；`end_time` 晚於 `now()` 應 422；`end_time` 晚於同一 task 進行中 Work 的 `start_time` 應 422；未帶 Bearer token 應 401。
  - `updateWorkTime` / `updateWorkPersonalTime`：對已結案（`end_time` 有值）的紀錄成功修改並各自新增對應的 `work_amendments` 紀錄；對進行中（`end_time IS NULL`）的紀錄應 422；未帶 token 應 401。
  - `PrepareController::index` 帶 `batch_no` 能正確篩出對應資料，且不影響原本 `filter=sfb01:` 查詢的行為。
- 這個網域全部使用 `DB::table()`（無 Eloquent model、無 service 層），HTTP 端點是唯一穩定、對外可觀察的介面，因此不再往下拆更細的 seam。
- **注意**：`works`/`tasks`/`work_personals`/`work_amendments` 都在 `webapp` connection（Oracle，測試環境指向 `docker-webapp-db` 容器），不是 phpunit 預設的 sqlite in-memory，這組 Feature test 需要該容器起得來才能跑。這是這個 repo 第一組真正寫到 webapp 連線資料的 Feature test（現有 `tests/Feature/ExampleTest.php`、`tests/Unit/ExampleTest.php` 都只是框架預設骨架，沒有測過任何東西）。
- **前端 Modal UI 不列入自動化測試範圍**：`mes/` repo 目前沒有裝任何前端測試框架（不像 `work/` repo 有 Vitest 慣例），這次不引入新的測試基礎設施；改用人工驗證（見實作 plan 的「驗證方式」章節：查批號、補報工送出後表格即時更新、改時間存檔後畫面更新、進行中報工的「改時間」按鈕確實停用）。

## Out of Scope

- `work/`（現場報工 App）與 `work/CONTEXT.md` 定義的正常報工流程（雙動作：關閉舊 Work + 開新 Work）——這次的補報工刻意不比照這套規則，兩者是不同動作。
- 頁面上其他既有寫入動作（改 Task 狀態、改單位重、改報工數量/桶數、刪除 works）的異動記錄——這次刻意不擴大範圍。
- 異動歷程的任何前端查看介面——刻意不做，純資料庫留痕。
- `work_delete_logs`（刪除留痕）補上使用者欄位——這是已知的既有缺口，但不是這次擴充對象，維持現況。
- 把整組 `/api/work/*` 路由全面加上 `auth:sanctum`——只有這次新增的 3 條路由需要驗證，其餘既有路由的無驗證現況不在這次改動範圍內處理。
- `mes/` 前端測試基礎設施的建立——不引入 vitest 或任何元件測試工具。

## Further Notes

- 決策背景記錄在 `work/CONTEXT.md` 的「補報工 (Backfill Report)」「報工修改歷程 (Work Amendment History)」兩個詞條，實作時可對照確認用語一致。
- `ReworkController::store()`（`app/Http/Controllers/Api/Work/ReworkController.php`）是這個網域裡唯一有做真正驗證＋業務規則檢查＋`ValidationException::withMessages()` 的既有 controller，是新 `WorkAmendmentController` 應該仿效的寫法風格，不要學其他 controller 普遍使用的 `$request->all()` 直接寫入模式。
- `QueryDetailController.php` 的 `work_order_id`/`batch_no` 二擇一驗證與 `->when()` 寫法是 `batch_no` 加到 `PrepareController` 的直接前例。
- `DefectItem.vue` 是前端 Modal／CRUD 的 canonical pattern（`CLAUDE.md` 已指定），`NonconformityForm.vue` 的 push/splice 陣列模式是人員清單新增/移除的既有前例，兩者都應該被複用而不是重新發明。
