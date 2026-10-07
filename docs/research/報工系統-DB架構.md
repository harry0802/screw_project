# 報工系統 DB 架構

範圍：`laravel/`（後端）、`work/`（現場報工前端）、`mes/`（後台前端）所碰到的所有資料庫與資料表。
資料來源：`laravel/config/database.php`、`laravel/database/migrations/`（67 支）、`laravel/docs/*`、`work/CONTEXT.md`、`DEPLOY-SAFETY-HANDBOOK.md`，以及對本機沙盒 `webapp` 的唯讀查詢（`user_tables`、`user_constraints`、`user_indexes`、`user_triggers`、`user_tab_columns`，2026-09-30）。
沙盒是正式環境的同步複本（最後同步 2026-09-21），**不等於正式 schema**，見 §9。
相關文件：[背景調查](報工系統-db-背景調查.md)（實測數據、SQL）、[現有資料清單](報工系統-現有資料清單.md)（可用性判斷）。

---

## 1. 資料庫全景（7 個連線）

`laravel/config/database.php` 定義的連線，與報工系統的關係：

| 連線名 | 引擎 | 內容 | 報工系統用途 | 讀寫 |
|---|---|---|---|---|
| `webapp` | Oracle（沙盒：Oracle Free 23，PDB `FREEPDB1`） | 本系統自建表（schema `WEBAPP`） | **主庫**：報工、品質、排班、使用者 | 讀寫 |
| `webapp_prod` | Oracle | 正式環境 `webapp` | 沙盒同步來源（`app:sync-webapp-from-prod`） | 只讀（沙盒端指令用） |
| `tiptop` | Oracle（service `topprod`，預設 192.168.1.181） | TipTop ERP：`SFB_FILE`、`ECB_FILE`、`ECI_FILE` 等 | 工單、製程、機台主檔來源 | 以讀為主；唯一寫入路徑是 `TC_SFBB_FILE`（熱處理工單排程，見 `tiptop-write-risk-review.md`） |
| `hr_tw_local` | Oracle | 從 TipTop 鏡射的 `hr_tw` 表（`sfb_file`、`eci_file`、`ima_file`、`sfa_file`） | 本機 join 用，避免每次打 ERP | 由 `app:sync-hr-tw-from-tiptop` 寫入 |
| `old_erp` | Oracle（service `O805`，192.168.1.2） | 舊 ERP | 歷史資料參考（`tiptop-old-erp-schema-reference.md`） | 讀 |
| `wip` | SQL Server（`WIP_HR_TW`） | WIP 系統：`SFT_WS_RUN`、`MODETAIL`、`OP`、`SFT_OP_REALRUN` | **機台進出站事件流**（最接近機台紀錄） | 唯讀；有 TLS 問題（`wip-connection-tls-issue.md`），本次未實測 |
| `hr` | SQL Server（`HRMDB`，192.168.1.185） | 人資系統 | 員工／部門主檔來源（`users` 的 `employee_id`、`department_*`、`job_*` 由此同步） | 讀 |
| `trigger_rotary_part`、`oracle_admin_local`、`conmas` | Oracle／Postgres | 旋轉零件觸發、管理帳號、Conmas 系統 | 與報工主線無關 | — |

設定重點：連線資訊全走 `.env`；沙盒 `webapp` 預設 host 為 `docker-webapp-db`。`DEPLOY-SAFETY-HANDBOOK.md:39-60` 描述沙盒同步的護欄（同步指令用 `GuardsAgainstProdWrite` 拒絕對非沙盒 host 執行）。

```
                 ┌─────────── TipTop ERP (Oracle, tiptop) ───────────┐
                 │ SFB_FILE 工單 · ECB/ECU/ECA 製程 · ECI 機台 · IMA 料  │
                 └───────┬───────────────────────────┬─────────────────┘
                         │ schedule-run 複製            │ app:sync-hr-tw-from-tiptop
                         ▼                              ▼
   ┌──────── webapp (Oracle) ─────────┐        hr_tw_local (鏡射 sfb/eci/ima/sfa)
   │ schedules → tasks → works        │
   │             └─ work_personals    │◄── 現場 work/（QR 掃描，無登入）
   │ work_delete_logs / amendments    │◄── 後台 mes/（真登入，Sanctum）
   │ 品質: nonconformity_* / opt_sort_*│
   │ users / 排班 daily_schedules ... │
   └───────▲───────────────┬──────────┘
           │               │ app:sync-webapp-from-prod
     HRMDB (hr, SQL Srv)   ▼
                       webapp_prod（正式）
   WIP (wip, SQL Srv)：SFT_WS_RUN 機台進出站事件流 ── 與 webapp 無關聯欄位（缺口）
```

---

## 2. 報工核心：層級與關聯

### 2.1 業務層級

```
工單 SFB_FILE.SFB01 (TipTop)
 └─ schedules   工序（1 工單 : N 工序）        由 ERP 複製，schedule-run 寫入
     └─ tasks   拆單（1 工序 : N 拆單）        由 ERP 複製，schedule-run 寫入
         └─ works   報工區間（1 拆單 : N 時間段） 現場操作寫入
             └─ work_personals  人員進出站（1 work : N 人）
```

切分依據互相獨立：工序＝走哪些站、拆單＝同站量怎麼分批、時間＝生產過程分段、人員＝誰參與（`laravel/docs/production-data-hierarchy.md`）。

業務不變量：
- 一個 task 同一時間只對應一台機台、一筆 open work（`end_time IS NULL`）。多機台趕量應拆單，不是共用 task。
- `works.end_time` 只有一個寫入路徑：前端送 `'Y'`，後端轉成伺服器當下時間（`WorkController.php:120-122`）。
- work 本身沒有 status 欄位，狀態由 `end_time` 是否為 NULL 判斷；狀態載體是 `tasks.status`。

### 2.2 ER 圖（含實線 FK 與邏輯關聯）

實線是資料庫真正宣告的外鍵，虛線是靠欄位值對應、資料庫不強制。

```mermaid
erDiagram
    SFB_FILE ||..o{ SCHEDULES : "work_order_id = sfb01 (邏輯)"
    SCHEDULES ||..o{ TASKS : "schedule_id (邏輯)"
    TASKS ||..o{ WORKS : "task_id (邏輯)"
    WORKS ||--o{ WORK_PERSONALS : "work_id FK, ON DELETE SET NULL"
    USERS ||..o{ WORK_PERSONALS : "user_id (邏輯)"
    WORKS ||..o{ WORK_TEMPERINGS : "work_id (邏輯)"
    WORKS ||..o{ WORK_DELETE_LOGS : "work_id 快照 (work 已刪)"
    TASKS ||..o{ WORK_DELETE_LOGS : "task_id (邏輯)"
    WORK_DELETE_LOGS ||..o{ WORK_DELETE_LOG_USERS : "work_delete_log_id (邏輯)"
    USERS ||..o{ WORK_DELETE_LOG_USERS : "user_id (邏輯)"
    WORKS ||..o{ WORK_AMENDMENTS : "target_type + target_id (多型)"
    ECI_FILE ||..o{ WORKS : "machine = eci01 (邏輯)"
    SCHEDULES ||..o{ SCHEDULE_DATE : "schedule_id (邏輯)"
    SCHEDULES ||..o{ SELF_CHECKS : "work_order_id (邏輯)"
    SELF_CHECKS ||..o{ SELF_CHECK_MACHINES : "self_check_id"
    SELF_CHECK_MACHINES ||..o{ SELF_CHECK_DATA : "self_check_machine_id"
    WORK_PERSONALS ||..o{ OPT_SORT_MEAS : "work_personal_id"
    WORK_PERSONALS ||..o{ OPT_SORT_ERRORS : "work_personal_id"
    OPT_SORT_ERROR_CODES ||..o{ OPT_SORT_ERRORS : "error_id"
    NONCONFORMITY_FORMS ||..o{ NONCONFORMITY_FORM_SUBS : "nonconformity_form_id"
```

### 2.3 關鍵事實：資料庫只有 1 條真外鍵

沙盒 `user_constraints` 的 `R`（外鍵）只有：

| 子表.欄位 | 父表 | 刪除規則 | 約束名 |
|---|---|---|---|
| `WORK_PERSONALS.WORK_ID` | `WORKS` | `ON DELETE SET NULL` | `fk_WORKS_PERSONAL_WORKS_1` |

唯一約束（`U`）：`DEPARTMENTS.CODE`、`USERS.EMAIL`、`SCHEDULE_EDIT_LOCKS(DEPARTMENT_ID, WEEK_START)`、`SITUATION_TYPES.NAME`、`PERSONAL_ACCESS_TOKENS.TOKEN`、`FAILED_JOBS.UUID`。另有唯一索引 `WORK_PERSONALS.UNIQ_WORK_USER`（migration `2026_09_16_000001` 改為 NULL-safe 索引，見 `work-personals-uniq-constraint-issue.md`）。

含意：
- `schedules → tasks → works` 之間**沒有 FK**，孤兒（tasks 沒有 schedule、works 沒有 task）資料庫不會擋，只能靠應用程式與巡檢。
- `work_delete_logs.work_id` 指向已被刪除的 work，本來就不可能有 FK。
- `work_personals.work_id` 因換班會刪 work，才改成 `SET NULL`，孤兒 personal 即為此設計的副作用（近一月 8.1%）。
- 正式環境的 FK 是否相同未能確認（見 §9）。

### 2.4 索引與觸發器（沙盒）

- 主鍵：所有表都是 `<TABLE>_ID_PK`。ID 生成用 `<TABLE>_ID_TRG` 觸發器（Oracle sequence + trigger，yajra/laravel-oci8 慣例）。
- **`works`、`tasks`、`schedules`、`work_personals` 除 PK 外沒有任何索引**（沒有 `works.task_id`、`works.created_at`、`tasks.schedule_id`、`schedules.work_order_id` 的索引）。資料量：`schedules` 27678、`tasks` 27676、`works` 11403、`work_personals` 14786，目前不痛，但按時間或 task 查詢都是全表掃描。正式環境索引未能確認。
- 有索引的：`work_delete_logs`（`work_order_id+deleted_at`、`batch_no+deleted_at`、`task_id`）、`work_delete_log_users(work_delete_log_id)`、`daily_schedules`（`DAILY_SCHED_CUR_IDX`、`DAILY_SCHED_PREV_IDX`）、`attendance_exceptions(situation_type_id)`、`sessions`、`personal_access_tokens`。

---

## 3. 表格清冊（沙盒 `webapp`，行數為 2026-09-30 查詢）

### 3.1 報工核心（A 類）

| 表 | 行數 | 寫入者 | 寫入路徑 | 欄位定義 |
|---|---|---|---|---|
| `schedules` | 27,678 | 外部觸發 | `POST /api/work/schedule-run`（`ScheduleRunController`） | 背景調查 §2.3 |
| `tasks` | 27,676 | 外部觸發＋現場 | schedule-run 建立；現場 PATCH `status`（`TaskController`） | §2.2 |
| `works` | 11,403 | 現場＋後台 | `WorkController`（store/update/destroy/shiftChange）、`ReworkController`、`WorkAmendmentController` | §2.1 |
| `work_personals` | 14,786 | 現場＋後台 | `WorkPersonalController`、`WorkController::shiftChange` | §2.4 |
| `work_delete_logs` | 609 | 現場 | `WorkController::destroy`（中斷任務） | §2.5 |
| `work_delete_log_users` | 10 | 現場 | 同上，連坐名單 | §2.5 |
| `work_amendments` | 6 | 後台（真登入） | `WorkAmendmentController` | §2.6 |
| `work_temperings` | 0 | — | 熱處理回火等級 | §2.7 |
| `schedule_date` | 0 | — | 只被舊 `ScheduleController` 讀 | §2.7 |

（章節號指背景調查文件。）

### 3.2 自主檢驗（沙盒皆 0 筆）

| 表 | 欄位重點 | 關聯 |
|---|---|---|
| `self_checks` | `work_order_id`(N)、`created_by`/`updated_by` VARCHAR2(10) | 父 |
| `self_check_machines` | `self_check_id`(N)、`category`、`machine`、`lower_limit`/`upper_limit`（規格）、`tightened_lower_limit`/`tightened_upper_limit`（加嚴） | → `self_checks` |
| `self_check_data` | `self_check_machine_id`(N)、`inspection_item`、`measurement_value`(CLOB) | → `self_check_machines` |

### 3.3 品質異常與光篩機（B 類，非報工主線，但共用機台／工單／人員維度）

| 表 | 行數 | 欄位重點與關聯 |
|---|---|---|
| `nonconformity_forms`（不合格品單） | 370 | `batch_number`、`detection_point`、`abnormal_no`、`sfb01`（工單）、`eqid`（機台，來自 WIP）、`executetime`（來自 WIP）、`wr203_wr204_wr205`（桶數，來自 WIP）、`ima02`/`ima021`（品名規格）、`judgment_*`（判定：允收／特採／篩選／退貨／報廢）、`cause_analysis_*`（5M）、`corrective_action_*`、`qa_invest_*`、`created_by` VARCHAR2 |
| `nonconformity_form_subs` | 390 | → `nonconformity_forms`（`nonconformity_form_id`）；`list_code`、`list_name`、`defective_quantity`（不良數量）、`sample_size`、`down`/`up`/`min`/`max`（規格） |
| `defect_items` | 24 | 不良項目主檔：`code`、`name` |
| `occurrence_station_other` | 1 | 發生站別「其他」主檔 |
| `opt_sort_meas` | 80 | 光篩機量測：`work_order_id`、`operation_name`、`work_personal_id`（**VARCHAR2(20)**）、`inspection_item_code`、`optical_sorter_code`、量測值 |
| `opt_sort_errors` | 16 | 光篩機錯誤：同上，但 `work_personal_id` 是 **NUMBER(19)**，另有 `error_id` |
| `opt_sort_error_codes` | 4 | 錯誤碼主檔（`description`） |

注意：`opt_sort_meas.work_personal_id` 與 `opt_sort_errors.work_personal_id` 型別不一致（VARCHAR2 vs NUMBER），join 時需轉型。`nonconformity_forms` 的 `eqid`／`executetime`／`wr20x` 欄位名與 WIP `SFT_WS_RUN` 對得上，推測是建單時從 WIP 帶入（未查 controller 確認）。**這是目前唯一能把「不良數」與「工單／機台」連起來的路徑**，與 `works` 之間沒有外鍵。

### 3.4 使用者與組織

| 表 | 行數 | 說明 |
|---|---|---|
| `users` | 283 | `employee_id`、`code`、`department_id`/`department_name`、`job_id`/`job_name`（VARCHAR2，非 FK）。HR 欄位由 HRMDB 同步（migration `2026_07_10_000001`）。**現場報工靠 QR 掃描 `users.id`，無登入** |
| `departments` | 3 | `code` 唯一、`hr_org_code` |
| `roles` | 5 | `title`、`sort_order`、`status` |
| `zones` | 13 | `department_id`、`machine_range_text`（機台範圍字串）、`machine_count`。排班用區域，**與機台的對應是文字範圍，不是關聯表** |
| `personal_access_tokens` | 37 | Sanctum。後台 `mes/` 用；現場 `work/` 不帶 token |

### 3.5 排班（獨立子系統，與報工共用 `users`、機台範圍）

`daily_schedules`(10)、`shift_presets`(14)、`attendance_exceptions`(6)、`situation_types`(8)、`task_tags`(11)、`schedule_task_tags`(13)、`schedule_templates`/`schedule_template_items`/`schedule_template_task_tags`(0)、`schedule_edit_locks`(0)。定義見 `docs/staff-schedule-schema.dbml`。與報工的唯一交集是人員（`users`）與機台範圍，沒有對 `works` 的關聯。註：`shift_presets` 的班別時段是排班的設定，報工的「當班」定義（早班 08:00–19:59、晚班 20:00–07:59）另在程式邏輯中，兩者未串接（推測，未逐檔核對）。

### 3.6 框架與雜項

`migrations`(61)、`cache`、`cache_locks`、`jobs`、`job_batches`、`failed_jobs`、`sessions`、`password_reset_tokens`、`it_forms`(176)、`it_form_subs`(136)、`trigger_rotary_parts`(20)。`sync_states`(18)：沙盒同步水位，欄位 `table_name`(PK)、`last_synced_at`、`last_synced_id`、`updated_at`。
注意：`migrations` 表 61 筆，但 `database/migrations/` 有 67 支，差 6 支（沙盒尚未全部跑過，或有 migration 被略過，未逐支比對）。

---

## 4. ERP／外部表（唯讀，不歸本系統）

### 4.1 TipTop（`tiptop` 連線，本機鏡射於 `hr_tw_local`）

DDL：`laravel/docs/tiptop-old-erp-schema-reference.md`。報工會用到的：

| 表 | 用途 | 與 webapp 的接點 |
|---|---|---|
| `SFB_FILE` | 工單（`SFB01` 工單號、`SFB05` 產品、`SFB08` 生產量、`TA_SFB001` 批號、`TA_SFB014` 生產參考量） | `schedules.work_order_id`、`nonconformity_forms.sfb01` |
| `ECB_FILE` / `ECU_FILE` | 製程（`ECB03` 序號、`ECB06` 作業編號、`ECB08` 工作站、`ECB17` 說明、`ECB25` 廠外廠商、`ECB40` PQC、`TA_ECB001` 客確） | schedule-run 複製成 `schedules` 的作業欄位 |
| `ECA_FILE` | 工作站（`ECA02` 名稱） | `schedules.workstation_name` |
| `ECI_FILE` | **機台主檔**（`ECI01` 代碼、`ECI06` 名稱、`TA_ECI001` 區域碼） | `works.machine` 字串比對，無 FK |
| `IMA_FILE` / `SFA_FILE` | 料件／工單用料 | 品名規格顯示 |
| `TC_GEA_FILE` | 廠內區域 | 區域碼 |
| `TC_SFBB_FILE` | 熱處理工單排程 | **本系統唯一寫回 ERP 的路徑**（`WorkOrderScheduleController`） |

工單狀態碼（`ScheduleController.php:139` 註解）：1 未生產／2 已發料／3 生產中／Y 已完工／y 指定完工。此為註解描述，未在 DDL 驗證。

### 4.2 WIP（`wip` 連線，SQL Server `WIP_HR_TW`）

`SftWsRunController`（`laravel/app/Http/Controllers/Api/Wip/SftWsRunController.php:16-75`）唯讀：

| 表 | 重點欄位 |
|---|---|
| `SFT_WS_RUN` | `EQID` 機台、`EXECUTETYPE`（進站／出站／變更機台 EQMODI／取消進站…）、`EXECUTETIME`、`WR004` 產出量、`WR018` 驗收數量、`WR200–205` 桶數 |
| `MODETAIL`、`OP`、`SFT_OP_REALRUN` | 製程／實際運轉（本次未展開） |

此線是現有可見範圍內最接近「機台事件流」的來源，但 (1) TLS 連線問題、(2) 與 `webapp.works` 無關聯欄位，兩者都尚未解決。排程 `app:wip-outsource-inspection-to-woprs` 每日 03:00 把 WIP 託外檢驗 OK 更新到 WOPRS 為完工（`laravel/routes/console.php:13-22`）。

### 4.3 HRMDB（`hr` 連線）

員工／部門主檔，同步到 `users` 的 HR 欄位。報工只需要 `users.id`。

---

## 5. 資料流（誰在什麼時候寫哪張表）

| 階段 | 觸發者 | 寫入 | 說明 |
|---|---|---|---|
| 工單匯入 | 外部呼叫 `POST /api/work/schedule-run` | `schedules`＋`tasks` INSERT | 從 `tiptop.SFB_FILE/ECB_FILE/ECU_FILE/ECA_FILE` 複製。**只處理前綴 L313/L317/F313/F314**（`ScheduleRunController.php:50`）。呼叫端不在 repo 內 |
| 進站 | 現場 `/prepare` | `tasks.status→P`；`works` INSERT；`work_personals` INSERT | 3 個獨立 API，非 transaction |
| 報工（存進度） | 現場 | `tasks.status→P`；`works` UPDATE＋新 INSERT；`work_personals` UPDATE＋INSERT | 前端連打 5 個 API，非 transaction |
| 完工 | 現場 | `tasks.status→Y`；`works` UPDATE；`work_personals` UPDATE | 不開新 work |
| 換班 | 現場 | `works` DELETE 舊＋INSERT 新；`work_personals` 換人 | 單一 transaction＋`FOR UPDATE NOWAIT`（`WorkController.php:201-256`）。**不留 log**（ADR-0006） |
| 中斷任務 | 現場 | `work_delete_logs`、`work_delete_log_users`、`tasks.status→I`、`works` DELETE | transaction，`reason` 選填 |
| 補報工／改時間／後台刪除 | 後台 mes（真登入） | `works`/`work_personals` INSERT/UPDATE/DELETE＋`work_amendments` | 稽核只涵蓋這條路徑 |
| 重工 | 現場 | `works` INSERT（`work_type='REWORK'`、`rework_from_work_id`、`root_work_id`、`rework_level`） | 沙盒 0 筆 |
| 品質單 | mes/QA | `nonconformity_forms`＋`_subs` | 與 `works` 無外鍵 |
| 光篩機 | 外部 | `opt_sort_meas`／`opt_sort_errors` | 以 `work_order_id`＋`work_personal_id` 關聯 |
| 熱處理排程回寫 | 後台 | `tiptop.TC_SFBB_FILE` | 唯一寫 ERP |

`tasks.status` 狀態機：`NULL`(未開工) → `P`(生產中) → `Y`(已完工)；`P` → `I`(已中斷)；`C`(已取消)。狀態碼定義見 `PrepareController.php:357`。

### 5.1 兩套稽核機制（依「呼叫者有沒有真登入」分工，ADR-0006）

| 情境 | 有無真登入 | 記在哪 |
|---|---|---|
| 現場中斷任務（帶原因） | 無（QR） | `work_delete_logs`＋`work_delete_log_users`（連坐名單，非單一操作者） |
| 現場換班 | 無 | **不記錄** |
| 後台補報工／改時間／刪除 | 有（Sanctum） | `work_amendments`（`action`/`target_type`/`target_id`/`field`/`old_value`/`new_value`/`user_id`） |
| 現場一般報工 | 無 | **不記錄**（無 `created_by`） |

---

## 6. 沙盒同步機制（`sync_states`）

- 指令：`app:sync-webapp-from-prod`（`laravel/app/Console/Commands/SyncWebappFromProd.php`）、`app:sync-hr-tw-from-tiptop`、`app:sync-all-from-prod`。
- 只同步**兩邊都有的欄位**（`DEPLOY-SAFETY-HANDBOOK.md:56`）；新表要加入指令的 `TRUNCATE_ORDER`／`INSERT_ORDER` 才會被同步（`:156`）。
- `sync_states` 記每表水位。沙盒查得：`tasks` 最後同步 2026-09-21 15:24:33，`nonconformity_forms` 09-21 14:51:37，`users` 05-27，`defect_items` 07-01，`trigger_rotary_parts` 06-08，`schedules`／`self_checks*` 的 `last_synced_at` 為 NULL（尚未同步過或無此水位）。各表新鮮度不一致，跨表分析要小心時間錯位。
- ADR-0005：匯出（export）永遠排除進行中的 works（`docs/adr/0005-export-always-excludes-in-progress-works.md`）。

---

## 7. ID、時間與型別慣例

- ID：`NUMBER(19)`＋sequence＋`<TABLE>_ID_TRG` 觸發器。
- 時間：報工核心表多為 `DATE`（秒級）；`users`、`work_delete_logs.deleted_at`、`work_amendments.created_at` 為 `TIMESTAMP(6)`。正式環境部分表是 `TIMESTAMP(6)`，沙盒是 `DATE`（`webapp-schema-drift-findings.md:91`）。
- 建立者：`works.created_by`／`tasks.updated_by` NUMBER(19)，`self_checks.created_by` VARCHAR2(10)，`nonconformity_forms.created_by` VARCHAR2(255)，`defect_items.created_by` NUMBER(19)。**同義欄位三種型別**。
- 機台碼：全是自由字串（`works.machine`、`self_check_machines.machine`、`work_delete_logs.machine`、`nonconformity_forms.eqid`、`zones.machine_range_text`），沒有機台主檔表，以 ERP `eci_file.eci01` 為準。
- 中文欄位備註：沙盒 `user_tab_comments`、`user_col_comments` 皆為 0 筆，語意只存在於 `CONTEXT.md` 與程式碼註解。

---

## 8. 結構性問題（影響規劃的架構事實）

1. **無 FK**：核心四層之間全靠應用程式維護，唯一 FK 是 `work_personals.work_id`（且改成 SET NULL）。
2. **核心表無索引**：`works`／`tasks`／`schedules`／`work_personals` 只有 PK。
3. **`works` 不是 append-only**：換班與中斷會實體 DELETE，歷史區間消失；稽核（§5.1）只涵蓋部分路徑。
4. **無機台主檔／機台狀態表**：機台只是 `works.machine` 字串。
5. **無 transaction 的報工流程**：進站 3 次、存進度 5 次獨立 HTTP，產生孤兒任務（`orphan-task-fix-verification-report.md`）。
6. **不良與報工分離**：`works.ng_quantity` 無寫入；不良在 `nonconformity_*`、`opt_sort_*`，以工單／批號／`work_personal_id` 間接關聯，且 `work_personal_id` 型別不一致。
7. **無登入現場**：`created_by` 全 NULL，誰報工只能靠 `work_personals.user_id`。
8. **WIP 機台事件與 webapp 無關聯**：兩套機台紀錄並存但未對應。
9. **舊 `ScheduleController` 殘留**：引用不存在的 `product_lines`、`schedules.line_id` 等，卻仍註冊在 `laravel/routes/api.php:241`。
10. **migration 與沙盒不一致**：`migrations` 表 61 筆 vs 檔案 67 支；`work_personals` 的 `break`/`quantity`/`updated_by` 欄位 migration 有宣告、沙盒沒有。

---

## 9. 沙盒 vs 正式環境落差（`laravel/docs/webapp-schema-drift-findings.md`，2026-09-08 對 `webapp_prod` 查 `ALL_TAB_COLUMNS`）

| 項目 | 沙盒 | 正式 |
|---|---|---|
| `TASKS.TA_SFB001`、`TASKS.WORK_ORDER_ID` | 有 | **無**（2026-09-08 `ORA-00904` 事故） |
| `TASKS.TASK_NO` | VARCHAR2(255) | NUMBER |
| `TASKS.STATUS`、`SCHEDULES.STATUS`／`PQC`／`CUSTOMER_CONFIRM` | VARCHAR2(255) | VARCHAR2(1) |
| `WORKS.WORK_TYPE` | VARCHAR2(255) | VARCHAR2(6) |
| `SCHEDULES.ROUTES`、`WORKS.FINE_DRAWN_*` | CLOB | VARCHAR2(255) |
| `SCHEDULES.OPERATION_NUMBER`／`OPERATION_NAME` | VARCHAR2(255) | VARCHAR2(50) |
| `users` | 少 7 欄 | 多 7 欄（`DEPLOY-SAFETY-HANDBOOK.md:56`） |
| 時間欄位 | `DATE` | 部分 `TIMESTAMP(6)` |

正式環境的**外鍵、索引、觸發器、comment、分區、DB job** 都未能確認（不在 repo，沒連 `webapp_prod`）。§2.3、§2.4 的結論僅適用沙盒。

---

## 10. 要在正式環境補查的架構資訊（交 DBA）

```sql
-- 外鍵與唯一約束
SELECT a.table_name, a.constraint_type, a.delete_rule, a.constraint_name,
       (SELECT LISTAGG(column_name, ',') WITHIN GROUP (ORDER BY position)
          FROM all_cons_columns c WHERE c.owner = a.owner AND c.constraint_name = a.constraint_name) cols,
       (SELECT b.table_name FROM all_constraints b
         WHERE b.owner = a.r_owner AND b.constraint_name = a.r_constraint_name) ref_table
FROM   all_constraints a
WHERE  a.owner = 'WEBAPP' AND a.constraint_type IN ('R','U','P')
ORDER  BY a.table_name;

-- 索引
SELECT table_name, index_name, uniqueness FROM all_indexes WHERE owner = 'WEBAPP' ORDER BY table_name;
SELECT index_name, column_name, column_position FROM all_ind_columns WHERE index_owner = 'WEBAPP' ORDER BY index_name, column_position;

-- 觸發器、DB job、排程
SELECT trigger_name, table_name, triggering_event FROM all_triggers WHERE owner = 'WEBAPP';
SELECT job_name, enabled, repeat_interval FROM all_scheduler_jobs WHERE owner = 'WEBAPP';

-- 表大小與行數
SELECT segment_name, ROUND(SUM(bytes)/1024/1024, 1) mb FROM dba_segments WHERE owner = 'WEBAPP' GROUP BY segment_name ORDER BY mb DESC;
SELECT table_name, num_rows, last_analyzed FROM all_tables WHERE owner = 'WEBAPP' ORDER BY num_rows DESC NULLS LAST;

-- comment
SELECT table_name, comments FROM all_tab_comments WHERE owner = 'WEBAPP' AND comments IS NOT NULL;
SELECT table_name, column_name, comments FROM all_col_comments WHERE owner = 'WEBAPP' AND comments IS NOT NULL;
```

WIP 端另需 IT 提供 `SFT_WS_RUN`、`MODETAIL`、`OP`、`SFT_OP_REALRUN` 的欄位定義與 `EXECUTETYPE` 代碼表，並解決 TLS 連線。
