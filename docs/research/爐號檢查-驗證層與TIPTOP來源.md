# 爐號檢查：驗證層與 TIPTOP 來源

調查日期：2026-11-17
範圍：`/home/harry/screw_project`（`laravel/`、`work/`、`mes/`）
方法：唯讀。以原始碼為準逐行讀 controller／composable／元件，文件只當旁證；另對本機 docker 沙盒 `webapp`（2026-11-17 10:48 剛從正式同步）跑了幾個 SELECT 交叉驗證。沒有連 TIPTOP，也沒有改任何程式碼。

出處格式一律 `repo/路徑:行號`。

---

## 0. 一句話結論

- **現場報工（work）寫爐號，後端完全不驗。** `PATCH /api/work/work/{id}` 拿 `$request->all()` 原樣寫進 `works`，只檢查車件量測與首件單重兩道閘門，沒有任何 `fine_drawn_*` 的檢查，而且這條路由不用登入（`laravel/app/Http/Controllers/Api/Work/WorkController.php:116-149`、`laravel/routes/api.php:312,333`）。
- **mes 的補報工與報工狀態修改，前端驗兩次、後端再驗一次**（`WorkAmendmentController::assertFineDrawnHeatNosValid`，`laravel/app/Http/Controllers/Api/Work/WorkAmendmentController.php:47-66`）。
- 三個前端與後端都用**同一個錨點**：這筆報工自己那張工單（`schedules.work_order_id` = `sfb_file.sfb01`），不是使用者掃進來的「精抽工單」。
- 合法清單來自 TIPTOP：`tc_pma_file` 的爐號，經 `tc_pmb_file` → `ima_file` 找到料號，再拿料號在 `tc_quoa_file` 的 RW02、RW03 兩個屬性值，跟「這張工單備料（`sfa_file`）的料號」的 RW02、RW03 **兩個值都相等**才算合法（`laravel/app/Http/Controllers/Api/Tiptop/AvailableHeatNoController.php:30-78`）。它比對的是**材料規格相同**，不是「這爐真的發料給這張工單」。
- RW02／RW03 的意義 repo 內**沒有任何文件**，下文的解讀都是推測。

---

## 1. 驗證層總表

| 層 | 位置 | 驗什麼 | 出處 |
|---|---|---|---|
| work 前端（現場報工 Modal） | 只在 A01 顯示精抽區塊 | 站別判斷 `operation_number === "A01"` | `work/src/modules/working/lib/types.ts:69`、`work/src/modules/working/composables/useWorkingForm.ts:120`、`work/src/modules/working/components/ReportModal.vue:576` |
| | 必填 | A01 至少一個非 null 爐號才能送出 | `work/src/modules/working/components/ReportModal.vue:246` |
| | 合法清單 | 每加一個爐號就打一次 `available-heat-no`，用目前工單查；清單空就擋、不在清單就擋 | `work/src/modules/working/composables/useFineDrawnWorkOrder.ts:99-115` |
| | 大小寫 | 比對時兩邊 `toUpperCase()`；手動輸入另外整串轉大寫；**掃描值不轉，原樣存** | `useFineDrawnWorkOrder.ts:68-73,150-155,117-118` |
| | 重複 | 同一「精抽工單＋爐號」組合不能重複；沒有精抽工單時在「無工單」這組內比 | `useFineDrawnWorkOrder.ts:84-95` |
| | 空白／怪字元 | 手動輸入走 `sanitizeTiptopKeyword`：NFKC 全形轉半形，刪掉英數字與 `-` 以外的所有字元（含空白、換行），再轉大寫；**掃描路徑沒有任何清理、也沒 trim** | `work/src/modules/working/components/ReportModal.vue:107-121`、`work/src/modules/shared/utils/sanitizeTiptopKeyword.ts:1-7`、`useFineDrawnWorkOrder.ts:58-66` |
| | 帶入上一筆 | A01 開 Modal 時，從同拆單的進行中重工或最後一筆完工 work 帶入爐號，**不重新驗合法** | `useWorkingForm.ts:291-305` |
| work 後端 | `PATCH /api/work/work/{id}`、`POST /api/work/work` | **什麼都不驗**（不驗合法、不驗必填、不驗型別、不驗長度），也不用登入 | `laravel/app/Http/Controllers/Api/Work/WorkController.php:81-93,116-149`、`laravel/routes/api.php:312,333` |
| mes 前端：異常警示 → 孤兒任務補報工 | `FineDrawnFields.vue` | 爐號只能從清單按鈕點選，打不了字；A01 必填（zod）；送出前 `areHeatNosAllowed` 重查一次 | `mes/src/views/report-alerts/components/FineDrawnFields.vue:42-45,85-89,116-127`、`mes/src/views/maintain/useBackfillSchema.js:35-38`、`mes/src/views/report-alerts/components/OrphanBackfillForm.vue:98-106,116` |
| mes 前端：報工狀態 → 補報工 | `BackfillPanel.vue` | 挑選器只列合法清單；A01 必填（zod）；帶入的上一筆爐號若已不合法就擋；送出前 `verifyHeatNos` 重查 | `mes/src/views/work-status/components/FineDrawnPicker.vue:53-56`、`mes/src/views/work-status/lib/backfill.ts:266-289`、`mes/src/views/work-status/components/BackfillPanel.vue:87-96` |
| mes 前端：報工狀態 → 整列修改 | `useWorkRowEdit.ts` | 草稿裡任何不合法爐號都擋（就算這次沒動到）；送出前重查；**不檢查必填，可以清空** | `mes/src/views/work-status/lib/workEdit.ts:132-147`、`mes/src/views/work-status/composables/useWorkRowEdit.ts:64-70,152` |
| mes 前端共用清理 | `fetchAvailableHeatNos`、`fineDrawnList` | TIPTOP 回來的爐號 `trim()`＋去重；DB 既有清單也 `trim()`＋去重；比對不分大小寫 | `mes/src/views/maintain/workAmendment.ts:90-108`、`mes/src/views/work-status/lib/fineDrawn.ts:5-16` |
| laravel 後端：補報工 | `POST /api/work/work-amendment/backfill`（需登入） | 型別：`array` of `string`；有爐號才驗合法；比對 `strtoupper`，**不 trim TIPTOP 那側**；不驗 A01 必填、不驗重複 | `laravel/app/Http/Controllers/Api/Work/WorkAmendmentController.php:72-95,118-120`、`laravel/routes/api.php:350-353` |
| laravel 後端：事後改精抽 | `PATCH /api/work/work-amendment/work/{id}/fine-drawn`（需登入） | 同上；進行中的 work 拒絕；work 沒 task_id 就拒絕；有變動才寫並留 `work_amendments` | `WorkAmendmentController.php:256-297,514-548`、`laravel/routes/api.php:356` |
| DB | `WORKS.FINE_DRAWN_HEAT_NOS`／`FINE_DRAWN_WORK_ORDERS` | 無 constraint；存 JSON 文字。本機 migration 是 `json()`→ Oracle `CLOB`；**正式環境是 `VARCHAR2(255)`** | `laravel/database/migrations/2026_01_01_000000_create_works_table.php:30-31`、`laravel/vendor/yajra/laravel-oci8/src/Oci8/Schema/Grammars/OracleGrammar.php:724-727`、`laravel/docs/webapp-schema-drift-findings.md:85-86` |

---

## 2. 圖

### 2a. 兩條路徑：現場報工 vs mes 補報工／修改

```mermaid
sequenceDiagram
    autonumber
    actor OP as 現場操作員
    actor PC as 生管（mes）
    participant W as work 報工 Modal
    participant M as mes 補報工／整列修改
    participant AH as GET /api/tiptop/available-heat-no<br/>（免登入）
    participant TT as TIPTOP<br/>tc_pma / tc_pmb / ima / tc_quoa / sfb / sfa
    participant WC as PATCH /api/work/work/{id}<br/>WorkController::update（免登入）
    participant WA as /api/work/work-amendment/*<br/>WorkAmendmentController（需登入）
    participant DB as webapp.WORKS

    rect rgb(255,240,240)
    Note over OP,DB: 路徑一：work 現場報工（A01 才有精抽區塊）
    OP->>W: 掃「精抽工單|爐號」或手動輸入
    W->>W: 手動：sanitize＋轉大寫<br/>掃描：不清理<br/>同組合重複就擋
    W->>AH: work-order-no = 目前工單 sfb01
    AH->>TT: AvailableHeatNoController::query()
    TT-->>AH: 合法爐號清單
    AH-->>W: data[].heat_no
    W->>W: 不分大小寫比對，不在清單就擋
    OP->>W: 按送出（A01 至少一個爐號）
    W->>WC: fine_drawn_heat_nos = JSON.stringify(...)
    Note right of WC: 沒有任何爐號後端重驗
    WC->>DB: update($request->all())
    end

    rect rgb(240,248,255)
    Note over PC,DB: 路徑二：mes 補報工／報工狀態修改
    PC->>M: 開補報工或整列修改（A01）
    M->>AH: work-order-no = 這筆報工的 sfb01／work_order_id
    AH->>TT: AvailableHeatNoController::query()
    TT-->>AH: 合法爐號清單
    AH-->>M: trim＋去重後當選項
    PC->>M: 從清單點選爐號
    M->>M: zod：A01 必填（補報工）<br/>不合法即擋
    M->>AH: 送出前再查一次（areHeatNosAllowed）
    AH-->>M: 最新清單
    M->>WA: POST backfill 或 PATCH .../fine-drawn
    WA->>WA: task_id → schedules.work_order_id
    WA->>TT: 同一支 AvailableHeatNoController::query()
    TT-->>WA: 合法清單（strtoupper，不 trim）
    alt 有爐號不在清單
        WA-->>M: 422
    else 全部合法
        WA->>DB: json_encode 後寫入＋work_amendments 留痕
    end
    end
```

### 2b. TIPTOP 表關聯（合法爐號判定）

```mermaid
flowchart LR
    subgraph HEAT["爐號這一側（外層查詢）"]
        PMA["tc_pma_file<br/>tc_pma01 = 爐號（PK）"]
        PMB["tc_pmb_file<br/>tc_pmb01 = 爐號<br/>tc_pmb03 = 料號"]
        IMA1["ima_file<br/>ima01 = 料號"]
        Q1["tc_quoa_file AS vkey1<br/>tc_quoa01 = 料號<br/>tc_quoa02 IN RW02, RW03<br/>tc_quoa03 = 屬性值"]
        PMA -- "tc_pma01 = tc_pmb01" --> PMB
        PMB -- "tc_pmb03 = ima01" --> IMA1
        IMA1 -- "ima01 = vkey1.tc_quoa01" --> Q1
    end

    subgraph WO["工單這一側（HAVING 子查詢）"]
        SFB["sfb_file<br/>sfb01 = 目前工單（參數）"]
        SFA["sfa_file 工單備料<br/>sfa01 = 工單<br/>sfa03 = 備料料號<br/>sfa11 不等於 X"]
        IMA2["ima_file<br/>ima01 = 料號"]
        Q2["tc_quoa_file AS vkey2<br/>RW02, RW03 屬性值"]
        SFB -- "sfb01 = sfa01" --> SFA
        SFA -- "sfa03 = ima01" --> IMA2
        IMA2 -- "ima01 = vkey2.tc_quoa01" --> Q2
    end

    Q1 -. "RW02 值相等 且 RW03 值相等<br/>（任一備料料號符合即可）" .- Q2
```

---

## 3. 題一：各層在哪裡驗、驗什麼

### 3.1 work 現場報工（前端）

- **只有 A01 打頭有精抽**：`PRECISION_MODE_STATION = "A01"`（`work/src/modules/working/lib/types.ts:69`），`isA01` 由 `prepare.operation_number` 判斷（`work/src/modules/working/composables/useWorkingForm.ts:120`），Modal 的精抽區塊 `v-if="isA01"`（`work/src/modules/working/components/ReportModal.vue:576`）。
- **錨點是目前工單**：`currentWorkOrderNo: () => String(prepare.value.sfb01 ?? prepare.value.ta_sfb001 ?? "")`（`useWorkingForm.ts:81-83`）。程式註解寫明不是用精抽工單查（`work/src/modules/working/composables/useFineDrawnWorkOrder.ts:16,99-100`）。
  - 補充：`sfb01` 與 `ta_sfb001` 都是同一個 `LEFT JOIN sfb_file ON schedules.work_order_id = sfb01` 撈出來的（`laravel/app/Http/Controllers/Api/Work/PrepareController.php:73,76,96`），`sfb01` 是 NULL 時 `ta_sfb001`（批號）一定也是 NULL，所以這個 fallback 實際上不會生效；就算生效，拿批號去比 `sfb01` 也查不到。（從程式推導）
- **掃描**：條碼格式 `精抽工單|爐號|...`，只取前兩段（`useFineDrawnWorkOrder.ts:58-66`），必須含 `|` 才觸發（`useFineDrawnWorkOrder.ts:141-148`）。掃到的爐號**不 trim、不轉大寫**，驗過後原樣 push（`useFineDrawnWorkOrder.ts:117-118`）。
- **手動輸入**：工單號與爐號都先過 `sanitizeTiptopKeyword`（`ReportModal.vue:107-121`）：NFKC 正規化、刪掉 `[^A-Za-z0-9-]`、轉大寫（`work/src/modules/shared/utils/sanitizeTiptopKeyword.ts:1-7`）。送出時再 `toUpperCase()`，沒填爐號就報「爐號必填」（`useFineDrawnWorkOrder.ts:153-165`）。
- **重複**：同「精抽工單＋爐號」組合不分大小寫比對；同一爐號掛在不同精抽工單底下是允許的（`useFineDrawnWorkOrder.ts:84-95`）。
- **合法清單**：每次加入都打 `GET /tiptop/available-heat-no?work-order-no=<目前工單>`（`work/src/modules/working/services/workingApi.js:138-143`），清單空 → 報「查不到爐號」；不在清單 → 報「爐號不符」（`useFineDrawnWorkOrder.ts:105-115`）。比對只轉大寫，不 trim（`useFineDrawnWorkOrder.ts:68-73`）。
- **必填**：A01 沒有任何非 null 爐號就不能送出（`ReportModal.vue:246`）。
- **送出格式**：兩條送出路徑（完工、存進度換新 work）都把陣列 `JSON.stringify` 成字串送出，空陣列送 `null`（`useWorkingForm.ts:365-373,390-398`）。
- **平行陣列**：`workOrders[i]` 對 `heatNos[i]`；只填爐號不填精抽工單時，該位置是 `null`（`useFineDrawnWorkOrder.ts:24-25,117`）。
- **帶入上一筆**：A01 開 Modal 會把同拆單「進行中的重工」或「最後一筆完工」的精抽清單帶進來，不重驗（`useWorkingForm.ts:291-305`）。
- **手動輸入的建議清單**不是合法清單，見 §5.3。

### 3.2 work 後端：沒有驗（已親自確認）

- 路由：`Route::prefix('work')` 群組內 `Route::apiResource('work', WorkController::class)`，沒有 `auth:sanctum`（`laravel/routes/api.php:312,333`）。需要登入的只有 `work-amendment/*` 那個子群組（`laravel/routes/api.php:349-362`）。
- `WorkController::store`：`$request->all()` 直接 `insertGetId`（`laravel/app/Http/Controllers/Api/Work/WorkController.php:81-93`）。
- `WorkController::update`：`$request->all()`，只在 `end_time === 'Y'` 時跑車件量測閘門與首件單重閘門，然後 `->update($all)` 原樣寫入（`WorkController.php:116-149`）。整個檔案中 `fine_drawn` 只出現在讀取時的 `json_decode`（`WorkController.php:69-70,105-106`）。
- 也就是說：不驗合法、不驗 A01 必填、不驗是不是 JSON、不驗長度。任何能打到這支 API 的人都能寫任意字串。

### 3.3 mes 補報工與報工狀態修改（前端）

共用：
- `FINE_DRAWN_OPERATION_NUMBER = "A01"`（`mes/src/views/maintain/workAmendment.ts:7`）。
- `fetchAvailableHeatNos`：TIPTOP 回來的 `heat_no` 先 `trim()`、濾空、去重，註解說 ERP 有夾換行（例 `"141187\n"`）與重複的髒資料（`workAmendment.ts:90-100`）。
- `areHeatNosAllowed`：重新抓清單，`trim().toUpperCase()` 比對（`workAmendment.ts:103-108`）。
- zod：A01 爐號至少一個（`mes/src/views/maintain/useBackfillSchema.js:35-38`；注意這裡寫死 `"A01"`，沒用常數）。

三個入口：

1. **異常警示 → 孤兒任務補報工**（`OrphanBackfillForm.vue` + `FineDrawnFields.vue`）
   - 爐號是清單按鈕，只能點不能打（`mes/src/views/report-alerts/components/FineDrawnFields.vue:63-68,85-89,116-127`），所以天然不重複。
   - 送出前 zod 檢查（`mes/src/views/report-alerts/lib/backfillForm.ts:95-114`），再 `areHeatNosAllowed` 重查（`mes/src/views/report-alerts/components/OrphanBackfillForm.vue:98-106,116`）。
2. **報工狀態 → 補報工**（`BackfillPanel.vue`）
   - 挑選器不給搜尋 API 時，選項池就是合法清單（`mes/src/views/work-status/components/FineDrawnPicker.vue:27,53-56`）；「用過的」快捷鍵也會濾掉不合法的（`FineDrawnPicker.vue:45-51`）。
   - zod＋「帶入的上一筆爐號已不合法」檢查（`mes/src/views/work-status/lib/backfill.ts:266-289`），送出前 `verifyHeatNos` 重查（`mes/src/views/work-status/components/BackfillPanel.vue:87-96`、`mes/src/views/work-status/lib/verifyHeatNos.ts:9-18`）。
3. **報工狀態 → 整列修改**（`useWorkRowEdit.ts`）
   - 草稿裡有任何不合法爐號就擋，就算這次沒改爐號（`mes/src/views/work-status/lib/workEdit.ts:132-139`）。
   - 只送有變動的清單（`workEdit.ts:142-146`），送出前重查（`mes/src/views/work-status/composables/useWorkRowEdit.ts:64-70,152`），走 `PATCH /work/work-amendment/work/{id}/fine-drawn`（`mes/src/views/work-status/services/api.ts:29-34`）。
   - **沒有必填檢查**：可以把 A01 的爐號清空存回。
- 讀 DB 舊資料時一律 `trim()`＋去重（`mes/src/views/work-status/lib/fineDrawn.ts:5-9`），測試裡就有 `" HT-1\n"` 這種髒資料當 fixture（`mes/src/views/work-status/lib/backfill.test.ts:158-159`）。

### 3.4 laravel 後端重驗（只有 work-amendment 這條）

- `assertFineDrawnHeatNosValid(int $taskId, array $heatNos)`（`laravel/app/Http/Controllers/Api/Work/WorkAmendmentController.php:47-66`）：
  1. `tasks` join `schedules` 取 `schedules.work_order_id`（`:49-53`）。
  2. 呼叫 `AvailableHeatNoController::query($workOrderNo)->get()`，把 `heat_no` 全部 `strtoupper`（`:55-59`）。
  3. 逐一比對，任一個不在清單就 `abort(422, "爐號 X 不屬於這筆工單（Y）的合法清單")`（`:61-65`）。
- 驗了什麼：型別（`nullable|array`，元素 `string`，`:91-94,259-262`）、合法（大小寫不分）。
- 沒驗什麼：A01 必填、站別是不是 A01、重複、長度、TIPTOP 那側的空白／換行。
- 送進來的字串會被 Laravel 12 預設的全域 `TrimStrings` 去頭尾空白（框架預設行為；`laravel/bootstrap/app.php:16-20` 沒有移除它），但 TIPTOP 回來的清單沒有 trim，見 §6.2。
- `updateFineDrawn` 另外擋「進行中的 work」與「沒有 task_id 的 work」（`WorkAmendmentController.php:271-278`）。
- 有測試：送 `NOT-A-REAL-HEAT-NO` 會 422 且不寫入（`laravel/tests/Feature/Api/Work/WorkAmendmentFineDrawnEditTest.php:99-110`）。`WorkController` 沒有對應測試。

### 3.5 DB 欄位怎麼存

- migration：`$table->json('fine_drawn_work_orders')->nullable(); $table->json('fine_drawn_heat_nos')->nullable();`（`laravel/database/migrations/2026_01_01_000000_create_works_table.php:30-31`）。yajra oci8 把 `json` 轉成 `clob`（`laravel/vendor/yajra/laravel-oci8/src/Oci8/Schema/Grammars/OracleGrammar.php:724-727`）。
- **正式環境是 `VARCHAR2(255)`，本機是 CLOB**（`laravel/docs/webapp-schema-drift-findings.md:85-86`）。
- 內容是 JSON 陣列文字：work 端用 JS `JSON.stringify`（`useWorkingForm.ts:368-373`），mes 經後端用 PHP `json_encode`（`WorkAmendmentController.php:138-143,523`）。讀出時後端 `json_decode` 成陣列回給前端（`WorkController.php:69-70`）。
- 沙盒實測（2026-11-17 同步）：
  - A01 已完工 work 共 14,448 筆，爐號為 NULL 的 0 筆（前端必填有效）。
  - 爐號欄位裡有換行、空白、小寫的：皆 0 筆。
  - `fine_drawn_work_orders` 含 `null` 元素的：90 筆（例：`[null]` 對 `["SE912-L03"]`）。
  - 最長：爐號欄 100 字元、工單欄 102 字元（離 255 還有距離）。
  - 實際爐號長相：`347719-F04`、`154929-F99-C20`、`157290`。

---

## 4. 題二：mes 爐號選項去哪拿、用哪個工單當錨點

| 入口 | 呼叫 | 錨點 | 錨點來源 |
|---|---|---|---|
| `mes/src/views/maintain/workAmendment.ts:91-100` `fetchAvailableHeatNos` | `GET /tiptop/available-heat-no?work-order-no=…` | 呼叫者傳入 | — |
| `mes/src/views/report-alerts/components/FineDrawnFields.vue:32-45` | 同上 | `props.workOrderId` | `OrphanBackfillForm.vue:211` 傳 `row.workOrderId` ← `mes/src/views/report-alerts/lib/pendingAlerts.ts:52` `alert.work_order_id` ← 後端 `schedules.work_order_id`（`laravel/app/Http/Controllers/Api/Work/ReportAlertController.php:55,226`） |
| `mes/src/views/work-status/composables/useFineDrawnOptions.ts:16-31` | 同上，只在 A01 且有工單號時才查（`:25`） | `schedule().sfb01` | `GET /work/prepare`（`mes/src/views/work-status/services/api.ts:7-11`）→ `sfb_file.sfb01`，join 條件是 `schedules.work_order_id = sfb01`（`laravel/app/Http/Controllers/Api/Work/PrepareController.php:96`） |
| 送出前重查 | `verifyHeatNos` / `areHeatNosAllowed` | 同上（`BackfillPanel.vue:91`、`useWorkRowEdit.ts:152`、`OrphanBackfillForm.vue:101`） | — |

結論：三個 mes 入口、work 現場、後端重驗，**錨點全部是「這筆報工所屬工序的工單」**（`schedules.work_order_id`）。精抽工單（使用者另外填的那張）只是記錄用標籤，跟爐號合不合法無關。

- `useFineDrawnOptions` 裡精抽工單的選項是另一支 `work-order-autocomplete` 搜尋，不設合法清單（`useFineDrawnOptions.ts:34-38`）。
- 清單還沒回來時 `allowed = null`，前端先不判斷，靠送出前重查與後端擋（`useFineDrawnOptions.ts:28-31`、`mes/src/views/work-status/lib/fineDrawn.ts:11-16`）。

---

## 5. 題三：TIPTOP 哪個表、用什麼條件

### 5.1 `AvailableHeatNoController::query()` 逐步拆解

來源：`laravel/app/Http/Controllers/Api/Tiptop/AvailableHeatNoController.php:30-78`；入口 `index()` 讀 query string `work-order-no`（`:16-23`）；路由 `GET /api/tiptop/available-heat-no`，在 `tiptop` 群組、免登入（`laravel/routes/api.php:294,308`）。

1. **起點：爐號主檔** `tc_pma_file`，輸出 `tc_pma01 AS heat_no`（`:32-36`）。`created_by='TIPTOP'`、`created_at=SYSDATE` 是寫死的假欄位（`:37-38`）。`tc_pma01` 是 `VARCHAR2(40)` 主鍵（`laravel/docs/tiptop-old-erp-schema-reference.md:545-556`）。
2. **爐號 → 料號**：`JOIN tc_pmb_file ON tc_pma01 = tc_pmb01`（`:40`），取 `tc_pmb03` 當料號。一個爐號可能對到多筆料號，所以要 `DISTINCT`（`:35`）。
3. **料號存在於料件主檔**：`JOIN ima_file ON ima01 = tc_pmb03`（`:41`）。這裡只當橋接與存在性檢查。
4. **取這個料號的 RW02、RW03 屬性**：`JOIN tc_quoa_file vkey1 ON vkey1.tc_quoa01 = ima01 AND vkey1.tc_quoa02 IN ('RW02','RW03')`（`:42-45`）。`tc_quoa02` 是屬性代碼，`tc_quoa03` 是屬性值（從 `:67-74` 的用法推得）。
5. **每個（爐號, 料號）一組**：`GROUP BY tc_pma01, tc_pmb03`（`:46`）。組內最多兩種 vkey1 列：RW02 那列、RW03 那列。
6. **HAVING 子查詢：這張工單的備料有沒有同規格的料**（`:47-76`）：
   - `sfb_file JOIN sfa_file ON sfb01 = sfa01 AND sfa11 <> 'X'`：工單 → 備料明細，排除 `sfa11 = 'X'` 的備料（`:52-55`）。
   - `JOIN ima_file ON sfa03 = ima01`、`JOIN tc_quoa_file vkey2 ... IN ('RW02','RW03')`：備料料號的 RW02、RW03（`:56-60`）。
   - `WHERE sfb01 = ?`：參數是目前工單（`:62,76`）。
   - `GROUP BY sfb01, sfa03`：每個備料料號一組（`:63-65`）。
   - 子查詢的 HAVING 四個條件同時成立：RW02 代碼相等、**RW02 值相等**、RW03 代碼相等、**RW03 值相等**（`:67-74`）。左邊 `vkey2` 是備料那組；右邊 `vkey1` 的 `MAX(...)` 只引用外層欄位，依 SQL 標準在外層的（爐號, 料號）組上計算。
   - 只要有任一備料料號符合，`1 IN (...)` 就成立，這組（爐號, 料號）保留。
7. **排序**：`ORDER BY tc_pma01`（`:77`）。

白話：**「這個爐號所屬的料號，跟這張工單任何一個備料料號，RW02 值一樣、RW03 值也一樣」就算合法。**

延伸推論（從 SQL 推導，未對 TIPTOP 實測）：
- 任一側缺 RW02 或 RW03，`MAX(...)` 是 NULL，`NULL = NULL` 不成立，整組不算。所以料號屬性沒建齊時，清單會是空的，現場就卡在「查不到爐號」不能送出（`useFineDrawnWorkOrder.ts:105-109` + `ReportModal.vue:246`）。
- 沒有日期條件，也不看實際發料。同規格的歷年爐號全部都算合法，清單可能很長。
- 備料這側用的是 `sfa03`；`PrepareController` 算應發量時用 `sfa27` 並篩 `ima109 = 'W'`（`laravel/app/Http/Controllers/Api/Work/PrepareController.php:48-57`）。兩邊挑「主材料」的方式不一樣，是不是有意為之不確定。

### 5.2 repo 內的 TIPTOP schema 文件

- 唯一的參考文件 `laravel/docs/tiptop-old-erp-schema-reference.md` 只收了 `TC_PMA_FILE`、`SFB_FILE` 等的 DDL（`:16,23,35-38,543-556`），只有欄位型別，**沒有欄位中文意義**。
- `tc_pmb_file`、`tc_quoa_file`、`sfa_file`、`ima_file` 都**沒有收錄**；RW02／RW03 在 `docs/`、`laravel/docs/`、`*/CONTEXT.md` 裡都搜不到。
- 從其他程式碼能確認的：
  - `ima_file.ima01` 是料號、`ima02` 品名、`ima021` 規格（`laravel/app/Http/Controllers/Api/Work/StationDailyReportController.php:148-149,173`）。
  - `sfa_file` 是工單備料，`sfa01` 工單號、`sfa05` 應發量（`PrepareController.php:48-57,343`）。
- 下列都是**推測**：
  - `tc_` 開頭是客製表；`tc_pma_file` 爐號主檔、`tc_pmb_file` 爐號對應料號的明細。
  - `tc_quoa_file` 是料件的屬性／規格值表，`tc_quoa02` 屬性代碼、`tc_quoa03` 值。
  - RW02、RW03 可能是線材（Raw Wire）的兩個規格，例如材質（鋼種）與線徑。
  - `sfa11 = 'X'` 可能是「不發料／虛擬件」這類備料特性，被排除在外。

### 5.3 `heat-no-autocomplete` 跟精抽驗證的差別

- 路由：`laravel/routes/tiptop_crud.php:7-8`，由 `laravel/routes/api.php:400` 在所有群組外 `require`，免登入。
- 查詢：只查 `tc_pma_file` 一張表，回傳 `heat_no`、`tc_pmadate`、`tc_pmagrup`；關鍵字去掉 `-`、轉大寫做 `LIKE %…%`；依日期新到舊；`limit` 夾在 1–100、預設 20（`laravel/app/Http/Controllers/Api/Tiptop/HeatNoAutocompleteController.php:17-33`）。
- 使用者：只有 work 報工 Modal 的「手動輸入」模式，Modal 開著才查（`work/src/modules/shared/services/tiptopApi.ts:8-12`、`work/src/modules/shared/composables/useHeatNoAutocompleteQuery.ts:8-22`、`work/src/modules/working/components/ReportModal.vue:123-137`）。mes 沒有用。
- 差別：

| | `heat-no-autocomplete` | `available-heat-no` |
|---|---|---|
| 目的 | 打字提示 | 判定合法 |
| 跟工單有關嗎 | 無關，全廠爐號 | 依目前工單的備料規格篩 |
| 比對 | 模糊、忽略 `-` | 精確（前端不分大小寫） |
| 表 | `tc_pma_file` | `tc_pma`、`tc_pmb`、`ima`、`tc_quoa`、`sfb`、`sfa` |

- 結果：手動模式的下拉建議裡會出現不合法的爐號，選了之後才在驗證那步被擋。使用者打 `VX714T31`（漏 `-`）會被提示 `VX714-T31`，但如果沒點建議直接按 Enter，送去驗的是沒有 `-` 的字串，會被判不符。（從程式推導）

---

## 6. 題四：`AvailableHeatNoController` 的 git 歷史（已自行驗證）

| commit | 日期 | 內容 | 驗證方式 |
|---|---|---|---|
| `ccfaeef` | 2026-07-03 | 新增（`A`），同一個 commit 也新增 `HeatNoAutocompleteController`、`WorkOrderAutocompleteController`、`routes/tiptop_crud.php`。這是 laravel repo 的第 3 個 commit，一次動 144 個檔案，比較像整批匯入，**7/3 是「進 git」的日期，不一定是寫出來的日期** | `git show --name-status ccfaeef`、`git rev-list --count ccfaeef` = 3 |
| `fd9e0d1` | 2026-07-21 | 只有檔案權限 `100755 → 100644`，內容零變動 | `git show fd9e0d1 -- <file>` |
| `8be872c`／`3a29458` | 2026-08-17 | 同一則訊息、同一份 diff 的兩個 hash（不同 parent，分屬不同分支，推測是 rebase／cherry-pick 產生）。把 `index()` 內的查詢搬到 `public static function query()`，給 `WorkAmendmentController::assertFineDrawnHeatNosValid` 共用；SQL 本體一字未改 | `git show 8be872c`；`git diff ccfaeef 8be872c^` 只有權限差；`git diff 3a29458 HEAD` 無差異 |

- 後端重驗是 `3351104`（2026-08-17，`feat(work): 精抽工單/爐號事後編輯 API`）加的，正好是 `3a29458` 的 parent。
- 結論：任務描述的三個時間點都對，查詢邏輯從進 git 以來沒變過。

---

## 7. 發現的漏洞與建議

1. **現場報工後端零驗證**（最重要）
   - 現況：work 前端驗過就算數，`PATCH /api/work/work/{id}` 免登入、原樣寫入（§3.2）。舊版前端、外掛、測試工具或任何人打 API，都能寫進不合法爐號，或在 A01 清空爐號。
   - 建議：在 `WorkController::update` 收到 `fine_drawn_heat_nos` 時，解 JSON 後呼叫同一個 `assertFineDrawnHeatNosValid`（可以抽成 service 共用），A01 完工時也檢查至少一個。要注意兩點：
     - TIPTOP 掛掉時要決定放行還是擋，否則現場會被 ERP 拖住。
     - 2026-07 以前就進站的進行中 work 也會受影響。

2. **trim 只做一半，ERP 髒資料會讓 mes 選得到、後端卻擋下**
   - mes 前端把 TIPTOP 清單 `trim()`（`workAmendment.ts:96`），送出的值也會被 Laravel `TrimStrings` 去空白；但後端比對清單只 `strtoupper`、沒 `trim`（`WorkAmendmentController.php:58`）。
   - 如果某個爐號在 TIPTOP 只以 `"141187\n"` 這種形式存在（註解說確實有，`workAmendment.ts:90`），mes 會顯示 `141187` 讓人選，後端卻回 422。work 掃描路徑也是只轉大寫不 trim（`useFineDrawnWorkOrder.ts:72`），一樣會判不符。
   - 建議：後端 `->map(fn ($h) => strtoupper(trim($h)))`，work 端比對也加 `trim()`。（未對 TIPTOP 實測有多少這種爐號）

3. **正式欄位只有 `VARCHAR2(255)`，沒有任何一層擋長度**
   - 現在最長 100 字元，安全。但一筆 work 掛十幾個爐號（每個約 12–16 字元含引號逗號）就會爆，Oracle 會直接報 ORA-12899，現場看到的是 500。
   - 建議：後端加 `max` 或總長檢查，或把正式欄位放寬成 CLOB（要走 DDL 流程）。

4. **work 與 mes 對「精抽工單」的資料模型不一致**
   - work 存的是平行陣列，`workOrders[i]` 對 `heatNos[i]`，沒工單就放 `null`（沙盒 90 筆）；mes 把兩欄當成兩份獨立、各自去重的清單（`FineDrawnFields.vue:29-30`、`fineDrawn.ts:6-9`）。
   - 影響（從程式推導，未實測）：
     - mes `fineDrawnList` 會把 `null` 轉成字串 `"null"` 顯示（`String(null)` 不是空字串）。如果使用者改了精抽工單欄，`"null"` 會被當成工單號寫回 DB。
     - mes 一改，配對關係就丟了。
   - 建議：先決定「精抽工單↔爐號」要不要一對一。要就改存物件陣列；不要就讓 work 端停止存 `null` 佔位。

5. **mes 整列修改可以把 A01 爐號清空**
   - 補報工有 zod 必填，整列修改沒有（`workEdit.ts:132-147`），後端也不擋。
   - 建議：視需求決定要不要對齊補報工。

6. **work 掃描值原樣存**
   - 掃到小寫就存小寫，掃描路徑也沒做 `sanitizeTiptopKeyword`（`useFineDrawnWorkOrder.ts:117`）。沙盒目前 0 筆小寫，暫時無害。
   - 建議：push 前改存「TIPTOP 清單裡對到的那個值」，大小寫與格式就統一了。

7. **小問題**
   - `ReportModal.vue:658` 的 `v-for` 用 `:key="wo"`，同一精抽工單掛多個爐號或 `null` 時 key 會重複。
   - `useBackfillSchema.js:35` 寫死 `"A01"`，違反常數規範。
   - `available-heat-no` 與 `heat-no-autocomplete` 都免登入，任何人都能拿來列舉 ERP 爐號。這兩支是唯讀 API，風險低，但值得知道。

---

## 8. 推測／未證實清單

- RW02、RW03 的業務意義（推測是線材材質、線徑）。repo 內無文件。
- `tc_pmb_file`、`tc_quoa_file` 的表意義與欄位意義（`tc_pmb03` 料號、`tc_quoa02` 屬性代碼、`tc_quoa03` 值）：由 SQL 用法推得，沒有 DDL 或文件佐證。
- `sfa11 = 'X'` 代表什麼：推測是不發料／虛擬件類備料。
- Oracle 對 HAVING 子查詢中 `MAX(vkey1...)` 的解析：依 SQL 標準是外層聚合，這支 API 上線至今都在用，應該可行，但沒有讀 Oracle 文件逐條確認。
- TIPTOP 實際有多少帶換行／空白的 `tc_pma01`：只有 `mes/src/views/maintain/workAmendment.ts:90` 的註解為證，沒有連 TIPTOP 查。
- §7 第 4 點的 `"null"` 字串回寫、第 2 點的 422 誤擋：都是從程式碼推導，沒有在瀏覽器或 API 實際重現。
- `8be872c`／`3a29458` 兩個 hash 的來由（rebase 或 cherry-pick）：只看到 parent 不同、diff 相同。
- 沙盒數字取自 2026-11-17 同步的 `webapp` 複本，不是正式庫本體。
