# 報工系統 DB 背景調查

調查日期：2026-09-30
範圍：`/home/harry/screw_project`（`laravel/`、`work/`、`mes/`）
方法：唯讀。先讀 migration、controller、`CONTEXT.md`、`laravel/docs/`，再對本機 docker 沙盒 `webapp` 做 SELECT。沒有任何寫入或 DDL，也沒有連任何正式環境。

---

## 0. 先看這段（結論與限制）

### 0.1 這次「實測」的資料是什麼

- 唯一連得上的 DB 是本機 docker 沙盒 `screw_project-docker-webapp-db-1`（Oracle Free 23，PDB `FREEPDB1`，schema `WEBAPP`）。
  - 連線來源：`laravel/config/database.php:114-126` 的 `webapp` 連線，host 是 `docker-webapp-db`。
  - 我用 `docker exec … php artisan tinker` 跑 SELECT，沒有讀出或印出任何密碼。
- 沙盒資料是 `app:sync-webapp-from-prod` 從正式環境同步來的複本，不是正式環境本體。
  - 同步機制：`DEPLOY-SAFETY-HANDBOOK.md:39-60`、`laravel/app/Console/Commands/SyncWebappFromProd.php:60-130`。
  - `sync_states` 顯示 `works`/`tasks`/`work_personals` 最後同步時間是 2026-09-21 15:24:33。
  - 因此下面「近一週／近一個月」以 2026-09-21 為基準：近一週是 09-15 到 09-21，近一個月是 08-22 到 09-21。今天是 09-30，比快照新的資料不在裡面。
- 沙盒 `works` 最早的 `created_at` 是 2026-07-07（`tasks`、`schedules` 最早是 2026-03-23）。
  - 是正式環境本來就只有這麼早，還是同步只帶了一段，我無法從 code 判定。
- 沙盒 schema 不等於正式 schema，見 §5。所以「欄位定義表」§2 標了哪些欄位以沙盒為準、哪些正式環境有差異。

### 0.2 一句話結論

- 這個 DB 裡沒有專門的「派工表」、「機台狀態表」、「停機表」、「良率表」。
  - 關鍵字「停機、良率、機台狀態、Downtime、MachineStatus、ProductionLog、Dispatch、派工」在 `laravel/app`、`database`、`routes`、`docs` 和 `work/src`、`mes/src` 都沒有對應的 table 或欄位。
  - 唯一接近「停機」的是 `work_delete_logs.reason`（中斷任務原因）。`work/CONTEXT.md:108` 明講不要把它叫「停機」，因為它針對單一拆單，不是整台機台停擺。
  - 唯一接近「良率」的是 `works.ok_quantity` / `ng_quantity`。`ng_quantity` 近一個月 5053 筆全部是 NULL（見 §3.2），所以目前算不出良率。
- 「報工」核心資料是 5 張表的階層：`sfb_file`（ERP 工單）→ `schedules`（工序）→ `tasks`（拆單）→ `works`（機台上的時間區段＝報工）→ `work_personals`（人員進出站）。見 `laravel/docs/production-data-hierarchy.md:11-49`。
- 機台代碼只存在 `works.machine`（自由字串，對應 ERP `eci_file.eci01`），沒有本系統自建的機台主檔（`work/CONTEXT.md:99-100`）。`tasks.machine` 在沙盒 27676 筆全是 NULL（§3.2）。
- 「派工」在本系統不存在為獨立步驟：操作員在 `/prepare` 掃 QR 後自己選機台進站（§4）。要查「派送機台」，看的是 `works.machine` 與 `works.start_time`，不是派工單。

---

## 1. 關鍵字掃雷

### 1.1 方法與結果

- Code 端：對 `laravel/{app,database,routes,docs,config}`、`work/{src,docs}`、`mes/{src,docs}`、`docs/`、`*/CONTEXT.md` 搜尋中英文關鍵字。
- DB 端：沙盒 `user_tab_comments`、`user_col_comments` 的非空筆數都是 0（沙盒沒有任何 table/column comment）。所以「搜 column comment」這條路，沙盒上做不到，正式環境是否有 comment 未能確認。
- DB 端：用 `user_tab_columns` 以表名＋欄名 regex 比對。

| 關鍵字 | Code 命中 | DB 命中（沙盒） |
|---|---|---|
| 報工 | `work/CONTEXT.md:7`、`laravel/app/Http/Controllers/Api/Work/*`（route 註解 `laravel/routes/api.php:252` `work-log` 報工記錄） | 表 `WORKS`、`WORK_PERSONALS`、`WORK_TEMPERINGS`、`WORK_DELETE_LOGS`、`WORK_AMENDMENTS` |
| 工單 / 製令 | `work_order_id`（`schedules`、`self_checks`、`opt_sort_*`、`work_delete_logs`）；`work/CONTEXT.md` 註明「製令」是現場慣用語、code 內從未使用（Avoid 段落，生產履歷詞條） | `SCHEDULES.WORK_ORDER_ID`、`SELF_CHECKS.WORK_ORDER_ID`、`OPT_SORT_*.WORK_ORDER_ID`、`WORK_DELETE_LOGS.WORK_ORDER_ID`、`NONCONFORMITY_FORMS.SFB01` |
| 派工 / Dispatch | 無 | 無 |
| 機台狀態 / MachineStatus | 無。`AreaStatusController`（`laravel/app/Http/Controllers/Api/Work/AreaStatusController.php:10-70`）是「目前 end_time 為 NULL 的 work」推算，不是狀態表 | 無 |
| 停機 / Downtime | 無（只有 `work/CONTEXT.md:108` 的 Avoid 說明；`mes/src/views/qa/NonconformityForm.vue:626` 一句「生產中，停機調整」是表單文字） | 無 |
| 良率 | 無（只有 `mes/src/views/qa/NonconformityForm.vue` 的「不良率」表單標籤） | 無。最近的是 `WORKS.OK_QUANTITY` / `NG_QUANTITY`、`DEFECT_ITEMS`、`NONCONFORMITY_FORM_SUBS.DEFECTIVE_QUANTITY` |
| ProductionLog / WorkOrder（英文） | 無同名物件；對應物是 `works`、`work_delete_logs`、`work_amendments` | 見左 |

### 1.2 命中的 table 分類

A. 本系統自建、報工核心（`webapp` schema，migration 在 `laravel/database/migrations/`）：`schedules`、`tasks`、`works`、`work_personals`、`work_temperings`、`schedule_date`、`work_delete_logs`、`work_delete_log_users`、`work_amendments`、`self_checks`、`self_check_machines`、`self_check_data`、`sync_states`。

B. 品質相關（與不良、光篩機有關，非報工主線）：`defect_items`、`nonconformity_forms`、`nonconformity_form_subs`、`occurrence_station_other`、`opt_sort_meas`、`opt_sort_errors`、`opt_sort_error_codes`。

C. ERP／外部表（唯讀，不歸本系統，不能改）：
- TipTop（Oracle）：`SFB_FILE`（工單）、`ECB_FILE`／`ECU_FILE`（製程）、`ECA_FILE`（工作站）、`ECI_FILE`（機器）、`TC_GEA_FILE`（廠內區域）、`IMA_FILE`、`SFA_FILE`、`TC_SFBB_FILE`（工單排程，熱處理）。DDL 參考：`laravel/docs/tiptop-old-erp-schema-reference.md:35`（`SFB_FILE`）、`:432`（`ECI_FILE`）、`:914`（`TC_SFBB_FILE`）。
- 本機沙盒另有 `HR_TW` schema 鏡射 `sfb_file`/`eci_file`/`ima_file`/`sfa_file` 供 join：`laravel/database/migrations/2026_07_10_000003_create_hr_tw_local_mirror_tables.php:27-60`、`2026_07_24_000001_…`。
- WIP（SQL Server，`WIP_HR_TW`）：`SFT_WS_RUN`、`MODETAIL`、`OP`、`SFT_OP_REALRUN`。`SftWsRunController` 唯讀，含 `EQID`（機台）與執行類型（進站、出站、變更機台 EQMODI、取消進站等）：`laravel/app/Http/Controllers/Api/Wip/SftWsRunController.php:16-75`。
  - 這是另一套 WIP 系統的機台事件流，最接近「機台紀錄」。連線有 TLS 問題（`laravel/docs/wip-connection-tls-issue.md:1-30`），本次沒有實測。

D. 與「排班／出勤」有關但不是報工的表（同名關鍵字誤命中，可略過）：`daily_schedules`、`zones`、`shift_presets`、`attendance_exceptions`、`situation_types` 等，定義見 `docs/staff-schedule-schema.dbml`。

---

## 2. Data Dictionary（本系統自建表）

欄位來源：沙盒 `user_tab_columns`（2026-09-30 實測）。「備註」欄：沙盒 DB 本身無 comment，備註來自 code 或 `CONTEXT.md`，並標明來源。標「正式差異」的是 `laravel/docs/webapp-schema-drift-findings.md`（2026-09-08 對 `webapp_prod` 查 `ALL_TAB_COLUMNS` 的結果，非本次實測）指出沙盒與正式不同之處。

> 型別中的 `NUMBER(19,0)` 是 Laravel `bigInteger` 慣例，正式環境是無精度的 `NUMBER`，實務上等價（`webapp-schema-drift-findings.md:76-97`）。

### 2.1 `works`（報工主檔／機台上的一段生產區間）

來源 migration：`2026_01_01_000000_create_works_table.php:15-40`、`2026_07_10_000004_…`、`2026_08_27_000001_…`。語意：`work/CONTEXT.md:31-33`。

| 欄位 | 型態 | Nullable | 備註 |
|---|---|---|---|
| ID | NUMBER(19) | N | PK |
| TASK_ID | NUMBER(19) | Y | 拆單 id（`tasks.id`），無 DB FK |
| START_TIME | DATE | Y | 進站時間，`WorkController::store` 以伺服器時間寫（`WorkController.php:83-84`） |
| END_TIME | DATE | Y | 出站／報工時間；NULL＝進行中。前端送 `'Y'`，後端換成當下時間（`WorkController.php:120-122`）。work 本身沒有 status 欄位（`work/CONTEXT.md:31`） |
| MACHINE | VARCHAR2(255) | Y | 機台代碼，對應 ERP `eci_file.eci01`（`work/CONTEXT.md:99`） |
| WORK_TYPE | VARCHAR2(255) | Y | NORMAL(NULL)/REWORK/SCRAP/RETURN（`PrepareController.php:357-390` 欄位說明）。正式差異：`VARCHAR2(6)`。沙盒 11403 筆全是 NULL |
| OK_QUANTITY | NUMBER(10) | Y | 良品（生產）數量。前端由終止數 − 起始數算出（`useWorkingForm.ts` handleSubmit） |
| NG_QUANTITY | NUMBER(10) | Y | 不良數量。在 `laravel/app` 中沒有任何寫入路徑（僅 migration 定義）——見 §3.2、§6 |
| START_QUANTITY | NUMBER(10) | Y | 起始數量 |
| END_QUANTITY | NUMBER(10) | Y | 終止數量 |
| GROSS_PRODUCTION_WEIGHT | NUMBER(8,3) | Y | 毛重 KG |
| LARGE_DRUM / MEDIUM_DRUM / SMALL_DRUM | NUMBER(10) | Y | 大(79KG)／中(53KG)／小(10KG)桶數（`PrepareController.php:13-30`） |
| FINE_DRAWN_WORK_ORDERS / FINE_DRAWN_HEAT_NOS | CLOB | Y | 精抽工單／爐號（JSON），A01 打頭站專用。正式差異：`VARCHAR2(255)` |
| REWORK_FROM_WORK_ID / ROOT_WORK_ID / REWORK_LEVEL | NUMBER | Y | 重工鏈。`ReworkController.php:237-252` 寫入；沙盒 0 筆重工資料 |
| REWORK_REASON / REWORK_SOURCE | VARCHAR2(255) | Y | 重工原因／來源（PQC/IPQC/FQC/OQC/CUSTOMER_RETURN） |
| PLANNED_REWORK_QTY / PLANNED_REWORK_WEIGHT | NUMBER | Y | 預計重工量 |
| CREATED_AT | DATE | N | 該筆 work 被建立的時間。**注意：這是「開新 work」的時間，不是報工時間**（見 §3.4、§4） |
| UPDATED_AT | DATE | Y | 報工時被 `update` 寫入（`WorkController.php:118`） |
| BREAK | VARCHAR2(100) | Y | 休息（migration `2026_07_10_000004`），code 無寫入；沙盒近一月全 NULL |
| REWORK | VARCHAR2(1) | Y | 同上，舊欄位，全 NULL |
| WORK_ORDER_HEAT_NO / ACTUAL_HEAT_NO | VARCHAR2(20) | Y | 舊欄位 |
| COIL_WEIGHT / FINISHED_WEIGHT / COIL_WIRE / GROSS_WEIGHT / OK_WEIGHT | NUMBER(15,3) | Y | 舊欄位，`laravel/app` 無寫入 |
| SCHEDULES_ID | VARCHAR2(255) | Y | 舊欄位（複數命名，疑似歷史殘留，推測） |
| UNIT_WEIGHT | NUMBER(15,3) | Y | 單重，逐筆實際值（`work/CONTEXT.md` 單重詞條） |
| REWORK_ORDER_ID | NUMBER(19) | Y | 舊欄位 |
| CREATED_BY | NUMBER(19) | Y | 沙盒近一月全 NULL；現場端無登入，沒有寫入來源 |
| END_COUNT | NUMBER(10) | Y | 終止數（機台計數器）。`work/CONTEXT.md:46-47` 仍寫「目前系統尚無對應欄位」，與 migration `2026_08_27_000001` 不一致，是文件落後（推測） |

沙盒無 `works.task_id`、`created_at` 之類的索引（`user_indexes` 只有 PK 與 LOB 索引）；正式環境索引未能確認。

### 2.2 `tasks`（拆單／報工狀態載體）

來源 migration：`2026_01_01_000100_create_tasks_table.php:15-30`。

| 欄位 | 型態 | Nullable | 備註 |
|---|---|---|---|
| ID | NUMBER(19) | N | PK |
| SCHEDULE_ID | NUMBER(19) | N | 所屬工序 |
| MACHINE | VARCHAR2(255) | Y | 沙盒 27676 筆全 NULL，`ScheduleRunController` 與前端都沒寫，機台實際存在 `works.machine` |
| STATUS | VARCHAR2(255) | Y | NULL 未開工、P 生產中、I 已中斷、Y 已完工、C 已取消（`PrepareController.php:357`）。正式差異：`VARCHAR2(1)`。沙盒分布：NULL 25549、Y 1772、I 192、P 163 |
| QUANTITY_ASSIGNED | NUMBER(10) | Y | 分配數量（PCS），由 ERP `TA_SFB014 × 1000` 換算（`ScheduleRunController.php:38, 160`） |
| ASSIGNED_WEIGHT | NUMBER(10,3) | Y | 分配重量，來自 ERP `sfb08` |
| TASK_NO | VARCHAR2(255) | Y | 拆單號碼。沙盒 27671/27676 為 NULL。正式差異：`NUMBER`（型別不同） |
| WORK_ORDER_ID | VARCHAR2(255) | Y | 幻覺欄位：正式環境不存在（`webapp-schema-drift-findings.md:50`）。實際在 `schedules.work_order_id` |
| TA_SFB001 | VARCHAR2(255) | Y | 幻覺欄位：正式環境不存在，是 2026-09-08 事故欄位（`webapp-schema-drift-findings.md:49`）。批號實際在 `hr_tw.sfb_file.ta_sfb001` |
| CREATED_AT | DATE | N | 由 `ScheduleRunController` 建立（T1） |
| UPDATED_AT | DATE | Y | 狀態變更時寫入（`TaskController.php:113`）；沙盒 27676 筆有 25460 筆為 NULL（即從未被更新過） |
| REWORK_ORDER_ID | NUMBER(19) | Y | 舊欄位 |
| UPDATED_BY | NUMBER(19) | Y | 現場端無登入，code 無寫入 |

### 2.3 `schedules`（工序）

來源 migration：`2026_01_01_000200_create_schedules_table.php:15-40`、`2026_07_10_000004_…`。由 `ScheduleRunController::store` 從 ERP 複製（`ScheduleRunController.php:26-168`）。

| 欄位 | 型態 | Nullable | 備註 |
|---|---|---|---|
| ID | NUMBER(19) | N | PK |
| WORK_ORDER_ID | VARCHAR2(255) | N | ERP `SFB_FILE.SFB01` 工單編號 |
| STEP | NUMBER(10) | N | 工序序號（1 起算） |
| STATUS | VARCHAR2(255) | Y | 舊欄位。`ScheduleRunController` 不寫；沙盒 27678 筆中 27677 筆 NULL、1 筆 Y。正式差異：`VARCHAR2(1)`。狀態語意以 `tasks.status` 為準 |
| ROUTES | CLOB | Y | 途程 JSON。正式差異：`VARCHAR2(255)` |
| OPERATION_NUMBER / OPERATION_NAME | VARCHAR2(255) | Y | 作業編號／說明（ERP `ECB06`/`ECB17`）。正式差異：`VARCHAR2(50)` |
| OPERATION_NUMBER_PREVIOUS / _NEXT，OPERATION_NAME_PREVIOUS / _NEXT | VARCHAR2 | Y | 上／下一工序 |
| WORKSTATION_NUMBER / WORKSTATION_NAME（含 PREVIOUS/NEXT 共 6 欄） | VARCHAR2 | Y | 工作站（ERP `ECB08`/`ECA02`） |
| PQC | VARCHAR2(255) | Y | ERP `ECB40`。正式差異：`VARCHAR2(1)` |
| CUSTOMER_CONFIRM | VARCHAR2(255) | Y | 客確否（`TA_ECB001`）。正式差異：`VARCHAR2(1)` |
| PART_NUMBER | VARCHAR2(50) | Y | 料件編號（`ECU01`） |
| SUBCONTRACTOR | VARCHAR2(50) | Y | 廠外加工廠商（`ECB25`） |
| COLD_HEADING_UNIT_WEIGHT | NUMBER(15,3) | Y | 打頭單重；已降級為唯讀保底（`work/CONTEXT.md` 單重詞條） |
| FLOW_TYPE / REWORK_ORDER_ID / PARENT_SCHEDULE_ID | — | Y | 舊欄位，無寫入路徑 |
| UPDATED_BY | VARCHAR2(10) | Y | 舊欄位 |
| CREATED_AT | DATE | N | T1：使用者／外部程式觸發 `schedule-run` 的時間 |
| UPDATED_AT | DATE | Y | 沙盒 27678 筆全部為 NULL（從未被更新） |

### 2.4 `work_personals`（人員進出站）

來源 migration：`2026_01_01_000700_create_work_personals_table.php:15-25`、`2026_09_15_000001_…`（work_id 改可 NULL，FK 改 ON DELETE SET NULL）、`2026_09_16_000001_…`。

| 欄位 | 型態 | Nullable | 備註 |
|---|---|---|---|
| ID | NUMBER(19) | N | PK |
| USER_ID | NUMBER(19) | N | 員工（`users.id`，QR 掃描） |
| WORK_ID | NUMBER(19) | Y | 所屬 work。換班刪除 work 後變 NULL（孤兒，`work/CONTEXT.md:38`）。沙盒近一月 7468 筆中 605 筆為孤兒 |
| START_TIME | DATE | Y | 進站，`store` 時前端送 `'Y'` 轉伺服器時間（`WorkPersonalController.php:65-67`） |
| END_TIME | DATE | Y | 出站，同上（`:106-108`） |
| CREATED_AT | DATE | N | |
| UPDATED_AT | DATE | Y | |

注意：migration `2026_07_10_000004` 宣告要替 `work_personals` 加 `break`、`quantity`、`updated_by`，但沙盒實際沒有這 3 欄。原因我無法從 code 判斷（見 §6 疑點）。

### 2.5 `work_delete_logs` 與 `work_delete_log_users`（中斷任務留痕，最接近「停機原因」）

來源 migration：`2026_07_05_000001_…`、`2026_07_30_000001_…`、`2026_09_07_000003_…`、`2026_09_09_000001/2_…`。語意：`work/CONTEXT.md:106`；寫入：`WorkController.php:142-193`。

| 表 | 欄位 | 型態 | Nullable | 備註 |
|---|---|---|---|---|
| work_delete_logs | ID | NUMBER(19) | N | PK |
| | WORK_ID | NUMBER(19) | N | 被刪除的 work（已不存在於 `works`） |
| | REASON | VARCHAR2(255) | Y | enum：equipmentFailure／lackOfMold／lackOfMaterial／adjustMold／noOrders／sample／waitRolling／firstSample／triangular／other（`WorkController.php:18-29`） |
| | REASON_NOTE | VARCHAR2(255) | Y | reason=other 時必填（`:146`） |
| | DELETED_AT | TIMESTAMP(6) | N | 刪除時間 |
| | TASK_ID / SCHEDULE_ID / WORK_ORDER_ID / BATCH_NO / MACHINE | — | Y | 刪除當下快照 |
| | （無 CREATED_AT） | — | — | 表內沒有 created_at，只有 `deleted_at`；跑 Created_at 分布時要改用 `deleted_at` |
| work_delete_log_users | ID / WORK_DELETE_LOG_ID / USER_ID / CREATED_AT | — | 前三 N | 當下在場的全體 QR 掃描員工（連坐名單，可為空） |

### 2.6 `work_amendments`（事後修改稽核）

來源：`2026_08_12_000001_…`。寫入：`WorkAmendmentController.php:111-152, 397-410`。欄位：`ID`、`ACTION`(N，backfill/delete/…)、`TARGET_TYPE`(N)、`TARGET_ID`(N)、`FIELD`、`OLD_VALUE`(VARCHAR2 2000)、`NEW_VALUE`(CLOB)、`USER_ID`(N，真登入)、`CREATED_AT`(TIMESTAMP)。沙盒查得 0 筆。只涵蓋補報工、時間修正、精抽編輯、MES 後台刪除，不涵蓋現場一般報工（`work/CONTEXT.md:102`）。

### 2.7 其他

- `work_temperings`（爐次／回火等級）：`ID`、`WORK_ID`(N)、`SCHEDULE_ID`、`GRADE`、`CREATED_AT`(N)、`UPDATED_AT`、`CREATED_BY`、`UPDATED_BY`。沙盒 0 筆。
- `schedule_date`（每日計畫產量）：`ID`、`SCHEDULE_ID`(N)、`DATE`(N)、`PRODUCE_QUANTITY`、`UPDATED_BY`、`CREATED_AT`、`UPDATED_AT`。沙盒 0 筆，僅被舊的 `ScheduleController` 讀（`ScheduleController.php:33, 112, 168`）。
- `self_checks` / `self_check_machines` / `self_check_data`：自主檢驗，`self_check_machines.MACHINE` 也有機台碼。沙盒 0 筆。
- `sync_states`：同步水位表，不是業務資料。

### 2.8 ERP 外部表（唯讀，不歸本系統；欄位僅列報工會用到的）

| 表 | 用途 | 欄位（來源 DDL） |
|---|---|---|
| `SFB_FILE`（工單） | T1 資料來源 | `SFB01` 工單編號 VARCHAR2(20) N；`SFB04` VARCHAR2(1)；`SFB05` 產品編號；`SFB08` 生產數量 KG；`TA_SFB001` 批號；`TA_SFB014` 生產參考量。`laravel/docs/tiptop-old-erp-schema-reference.md:35-180`。`ScheduleController.php:139` 描述 ERP 狀態碼：1 未生產／2 已發料／3 生產中／Y 已完工／y 指定完工（此為 ERP 端語意，註解形式，未在 DDL 驗證） |
| `ECB_FILE` / `ECU_FILE` / `ECA_FILE` | 製程／工作站 | `ECB03` 序號、`ECB06` 作業編號、`ECB08` 工作站、`ECB17` 作業說明、`ECB25` 廠外廠商、`ECB40` PQC、`TA_ECB001` 客確（`ScheduleRunController.php:51-69`） |
| `ECI_FILE`（機器） | 機台主檔 | `ECI01` 機器代碼(PK)、`ECI06` 名稱、`TA_ECI001` 區域碼（`laravel/docs/tiptop-old-erp-schema-reference.md:432-450`） |
| `TC_SFBB_FILE` | 熱處理工單排程 | 見 DDL `:914`。本系統有寫入路徑（`WorkOrderScheduleController`）——見 `laravel/docs/tiptop-write-risk-review.md:18-20` |
| WIP：`SFT_WS_RUN` 等 | 機台進出站事件流 | `EQID` 機台、`EXECUTETYPE`、`EXECUTETIME`、`WR004` 產出數量、`WR018` 驗收數量、`WR200-205` 桶數（`SftWsRunController.php:16-45`） |

---

## 3. 資料抽樣與實測（沙盒，2026-09-21 快照）

以下全是對沙盒複本的 SELECT。SQL 可直接交給 DBA 在正式環境跑，見 §7。

### 3.1 抽樣（隨機 8 筆 `works`，近一個月）

未貼 100 筆，也沒貼人員資料。取樣 SQL 在 §7。

| id | task_id | machine | start_time | end_time | ok | end_qty | gross_wt | 桶(大/中/小) | unit_wt |
|---|---|---|---|---|---|---|---|---|---|
| 28707 | 44323 | E09 | 09-08 15:11:41 | 09-08 17:15:28 | NULL | NULL | 268 | -/1/- | NULL |
| 28935 | 39203 | BK05 | 09-09 11:20:11 | 09-09 16:56:01 | 81000 | 230000 | NULL | - | 7.046 |
| 28983 | 44308 | AK01 | 09-09 15:03:41 | 09-09 15:58:40 | 14000 | 14000 | NULL | - | NULL |
| 24474 | 40417 | BF03 | 08-26 09:28:03 | 08-26 09:37:11 | NULL | NULL | NULL | - | NULL |
| 27265 | 42785 | ET02 | 09-03 15:23:00 | 09-03 15:23:39 | NULL | NULL | 346 | 1/-/- | NULL |
| 24507 | 38848 | AK06 | 08-26 09:55:38 | 08-26 12:43:49 | NULL | NULL | 372 | -/1/- | NULL |
| 24706 | 39556 | C02 | 08-27 03:25:23 | 08-27 03:25:52 | 28000 | 321900 | 554 | -/1/- | NULL |
| 28867 | 45261 | A02 | 09-09 07:24:09 | 09-09 07:24:41 | 20700 | 146400 | NULL | - | NULL |

觀察：欄位填寫因製程而異（有的站填桶重＋毛重，有的站填數量／終止數），單筆同時有 ok 與 gross_wt 的很少。所以 Null Rate 要分製程站看，整表平均會失真（推測，與 `CONTEXT.md` 說「欄位依製程分類決定」一致）。

### 3.2 Null Rate（`works`，近一個月，`created_at >= 2026-08-22`，n = 5053）

| 欄位 | NULL 筆數 | Null Rate |
|---|---|---|
| task_id | 0 | 0% |
| machine | 0 | 0% |
| end_time | 157 | 3.1%（進行中的 work） |
| ok_quantity | 2231 | 44.2% |
| ng_quantity | 5053 | 100% |
| start_quantity | 1130 | 22.4% |
| end_quantity | 2448 | 48.4% |
| gross_production_weight | 2044 | 40.5% |
| unit_weight | 3202 | 63.4% |
| end_count | 4991 | 98.8%（欄位 2026-08-27 才新增，仍在推廣） |
| work_type / rework_reason / break / created_by | 5053 | 100% |
| updated_at | 156 | 3.1%（幾乎等於進行中筆數） |

只看已結案（end_time 非 NULL，n = 4896）：ok_quantity NULL 2074（42.4%）、gross_production_weight NULL 1887（38.5%）、end_quantity NULL 2291（46.8%）。也就是結案報工中約四成沒有填數量，這與 `useWorkingForm.ts` handleSubmit 註解「終止數量沒填就不能硬算生產數量」吻合。

其他表：
- `tasks`（近一個月建立，n = 3212）：`machine`、`task_no` 100% NULL；`status` NULL 3114（97%）、Y 59、P 35、I 4。全表 27676 筆中 `task_no` 有值只有 5 筆。
- `work_personals`（近一個月，n = 7468）：`end_time` NULL 232（3.1%）；`work_id` NULL（孤兒）605（8.1%）。
- 異常數值：近一個月 `ok_quantity < 0` 共 13 筆（例如 work 29549 為 −869989，原因是終止數比起始數小）；`ok_quantity = 0` 共 62 筆；`end_time < start_time` 0 筆。
- 一致性：`tasks.status='P'` 但底下沒有進行中 work（孤兒任務）目前 7 筆；同一 task 出現多筆進行中 work 為 0 筆。

### 3.3 「原因欄位是否 90% 集中在其他」——實測沒有

停機代碼、異常原因類欄位在本系統只有 `work_delete_logs.reason`（`reason_note` 是 other 時的補述）。實測（沙盒 `work_delete_logs`，2026-07-07 到 2026-09-21，共 609 筆）：

| reason | 近一個月 | 占比 | 全期間 | 占比 |
|---|---|---|---|---|
| NULL | 311 | 68.2% | 311 | 51.1% |
| other | 94 | 20.6% | 125 | 20.5% |
| equipmentFailure | 19 | 4.2% | 72 | 11.8% |
| lackOfMaterial | 8 | 1.8% | 18 | 3.0% |
| noOrders | 8 | 1.8% | 27 | 4.4% |
| lackOfMold | 6 | 1.3% | 15 | 2.5% |
| adjustMold | 4 | 0.9% | 10 | 1.6% |
| firstSample | 3 | 0.7% | 4 | 0.7% |
| waitRolling | 2 | 0.4% | 24 | 3.9% |
| sample | 1 | 0.2% | 3 | 0.5% |
| triangular | 0 | 0% | 0 | 0% |

- 這 609 筆裡，NULL reason 的 311 筆全部落在 2026-09-08 到 2026-09-11。這段期間換班也被寫進 log（沒填原因）。這與 `WorkController.php:136-141` 註解「換班（無 reason）完全不寫 `work_delete_logs`」的現行行為不一致，所以可視為修正前留下的資料（推測，依日期區間推斷，未查 git history 確認）。
- 排除 NULL 之後，近一個月有原因的 145 筆裡 `other` 占 94 筆＝64.8%。雖然不到 90%，但填 `other` 的比例遠大於任何單一具名原因，且必須填 `reason_note`（`WorkController.php:146`），要分析停機主因得讀自由文字。推測：這是紙本錯誤代碼圖例（A/B/D/E/F/G/H/I/M）沒有涵蓋的情境，或操作員圖快選 other。
- `triangular` 在 enum 內但沒有任何資料，`work/CONTEXT.md:106` 說它對應紙本代碼圖例，是否有現場使用情境無從得知。
- 「異常原因」另有 `works.rework_reason`（重工）：近一個月 100% NULL（沙盒 0 筆重工），無法評估。
- 備註類欄位：`works` 沒有備註欄；`nonconformity_forms.note` 屬品質異常單，不屬報工。

### 3.4 Created_at 時間分佈（近一週：2026-09-15 到 2026-09-21）

先講定義，這決定怎麼解讀：
- `works.created_at` 是「開新 work」的時間（進站、或報工按下後系統自動開下一筆）。
- `works.end_time` 才是報工那一刻（前端送 `'Y'`，後端寫入伺服器時間：`WorkController.php:120-122`；`work/CONTEXT.md:7-10` 報工詞條）。
- `works.updated_at` 與 `end_time` 相差 ≤ 1 秒的有 1085/1085 筆，代表 end_time 由伺服器一次寫入，不是人手輸入。所以「即時報工 vs 批次補登」不能靠 created_at，要靠 `end_time`（或補報工的 `work_amendments`）。

`works.end_time` 每小時筆數（n = 1085）：

| 時 | 筆數 | 時 | 筆數 | 時 | 筆數 |
|---|---|---|---|---|---|
| 00 | 20 | 08 | 30 | 16 | 71 |
| 02 | 13 | 09 | 28 | 17 | 36 |
| 03 | 33 | 10 | 61 | 18 | 92 |
| 04 | 5 | 11 | 53 | 19 | 137 |
| 05 | 22 | 12 | 36 | 21 | 2 |
| 06 | 69 | 13 | 63 | 22 | 9 |
| 07 | 97 | 14 | 75 | 23 | 10 |
| | | 15 | 123 | | |

- 尖峰在 06–07 時（166 筆，15.3%）和 18–19 時（229 筆，21.1%），對應換班（`work/CONTEXT.md` 當班報表：早班 08:00–19:59、晚班 20:00–07:59）。也就是報工集中在交班前後，這是這個資料中最明顯的批次現象。
- 你原本假設的 11:50 與 16:50：11:45–11:55 只有 6 筆（0.55%），16:45–16:55 只有 4 筆（0.37%），沒有這兩個時點的集中。單分鐘最高是 19:16 的 12 筆。
- 工時很短的 work：近一週已結案 1085 筆中，`end_time − start_time` < 2 分鐘的有 269 筆（24.8%），2–30 分鐘 115 筆、0.5–4 小時 226 筆、≥ 4 小時 475 筆。例：task 41883 的 work 29362，建立於 09-10 19:02:19，出站於 19:02:58，同一秒 `work_delete_logs` 有換班留痕。推測：換班時系統建新 work，操作員立刻對前一班的量補報，形成「開了馬上關」的短區間，屬於交班批次報工的特徵，並非機台真的只跑幾十秒。這是推測，code 只證明「換班會刪舊建新」（`WorkController.php:217-250`）。
- 每日筆數：09-15 週二 192、09-16 225、09-17 221、09-18 235、09-19 週六 156、09-20 週日 21、09-21 週一（半天）105。
- 這是沙盒快照＋單週資料，不能代表全年。要下結論請在正式環境跑 §7 的 SQL。

---

## 4. 單一工單生命週期（從 code 還原，並用一張實際工單驗證）

### 4.1 各階段寫入者對照

| 階段 | 動作 | 寫入的表／欄位 | 誰寫 | 證據 |
|---|---|---|---|---|
| T1 建立 | 從 ERP 工單複製工序與拆單 | `schedules` INSERT（每個 ERP 製程一筆），`tasks` INSERT（每筆 schedule 一筆，`status`/`machine`/`task_no` 都不寫） | `POST /api/work/schedule-run`，讀 `tiptop.SFB_FILE/ECU_FILE/ECB_FILE/ECA_FILE` 後寫 `webapp`。**只處理工單前綴 L313/L317/F313/F314**（`ScheduleRunController.php:50`）。觸發者：repo 內找不到任何呼叫端（work/mes 前端都沒有），route 註解寫「工單維護作業(asfi301)」（`routes/api.php:242`），推測是 TipTop ERP 端程式觸發，見缺口 G1 | `ScheduleRunController.php:26-168` |
| T2 派送機台 | 沒有獨立派工步驟 | 無獨立寫入 | 操作員在 `/prepare` 掃 QR、選機台與拆單。機台代碼在 T3 才第一次落地 | `usePrepareMutations.ts:33-42`（`work/src/modules/prepare/composables/`）|
| T3 開始生產 | 進站 | `tasks.status` → `P`（PATCH）；`works` INSERT（`task_id`、`machine`，後端補 `start_time`/`created_at`）；`work_personals` INSERT（人員，`start_time`） | 現場操作員（瀏覽器發 3 個獨立 API 呼叫，無 transaction） | `usePrepareMutations.ts:38-41`、`WorkController.php:79-91`、`WorkPersonalController.php:59-74` |
| T4a 報工（儲存進度） | 關舊 work、開新 work | `tasks.status` → `P`；`works` UPDATE（數量／重量／桶數／`unit_weight`／`end_time`＝當下）；`work_personals` UPDATE `end_time`；`works` INSERT 新的空白 work；`work_personals` INSERT（同一批人） | 現場操作員；前端依序 5 步呼叫，非 transaction | `useWorkingForm.ts:360-390`、`work/CONTEXT.md:7-10` |
| T4b 換班 | 刪舊 work、建新 work、換人 | `works` DELETE 舊筆、INSERT 新筆；`work_personals` UPDATE 出站者 `end_time`、INSERT 接班者。**不寫 `work_delete_logs`** | 現場操作員；單一 DB transaction 加 `FOR UPDATE NOWAIT` | `WorkController.php:201-256` |
| T4c 中斷任務（最接近停機） | 刪 work、任務標中斷 | `work_delete_logs` INSERT（含 reason 快照）、`work_delete_log_users` INSERT、`tasks.status` → `I`、`works` DELETE | 現場操作員（選填原因）；transaction | `WorkController.php:142-193`、`work/CONTEXT.md:106` |
| T4d 補報工／事後修正 | 補建歷史 work、改時間、改精抽、後台刪除 | `works` INSERT（自帶 `start_time`/`end_time`）、`work_personals` INSERT、`work_amendments` INSERT（誰、舊值、新值） | mes 後台真登入使用者 | `WorkAmendmentController.php:111-152` |
| T4e 重工 | 建重工 work | `works` INSERT（`work_type='REWORK'`、`rework_from_work_id`、`root_work_id`、`rework_level`） | 現場 | `ReworkController.php:237-252` |
| T5 完工 | 標記完工並關閉 | `tasks.status` → `Y`；`works` UPDATE（`end_time`＝當下、數量）；`work_personals` UPDATE `end_time`；**不開新 work** | 現場操作員（報工 Modal 勾「已完工」） | `useWorkingForm.ts:325-358`、`work/CONTEXT.md:12-14` |
| T5 良／不良結算 | 無獨立結算表 | 只有 `works.ok_quantity`、`ng_quantity`；累計由查詢時 `SUM` 即時算（`TaskController.php:52-99`、`PrepareController.php:17-45`）。**沒有任何地方寫入 `ng_quantity`** | — | 見 §6 |
| 回寫 ERP | 報工結果是否寫回 TipTop | 本次查到的程式沒有 `works` → ERP 的寫回路徑。唯一寫 ERP 的路徑是 `TC_SFBB_FILE`（熱處理工單排程），與報工無關 | — | `laravel/docs/tiptop-write-risk-review.md:18-20` |

外部機台事件（WIP `SFT_WS_RUN`）：本系統只讀不寫（`SftWsRunController.php:16-75`），並且有排程 `app:wip-outsource-inspection-to-woprs` 每日 03:00 把 WIP 託外檢驗 OK 更新到 WOPRS 為完工（`laravel/routes/console.php:13-22`）。這條線與 `webapp.works` 之間沒有看到關聯欄位，見缺口 G4。

### 4.2 實際工單驗證：F313-2607000906（step 1 打頭，task 41883，狀態 Y）

沙盒查到的時間軸（人員資訊略去）：

| 時間 | 事件 | 來源 |
|---|---|---|
| 2026-07-30 13:35:12 | T1：`schedules` 與 `tasks` 同秒建立，schedule.status=NULL，task.machine=NULL，配置量 216300 | `schedules.created_at`、`tasks.created_at` |
| 2026-09-09 19:14:46 | T3：work 29113 開始，機台 A17 | `works.start_time` |
| 2026-09-09 19:16:03 | 該 work 出站，ok=3900 | `works.end_time` |
| 2026-09-09 21:07:34 | work_delete_logs：刪除 work 29114（reason=NULL，機台 A17） | 換班留痕（修正前資料） |
| 2026-09-10 03:36:14 | 刪除 work 29124 | 同上 |
| 2026-09-10 19:02:18–19:02:58 | 刪除 work 29153，同一秒建立 work 29362，40 秒後出站，ok=319400 | 同上 |
| 2026-09-11 07:09:53 / 08:31:12 | 兩次刪舊建新，work 29523、29549 | 同上 |
| 2026-09-11 19:20:05 | work 29549 出站，ok=−869989（終止數 170011 小於起始數）——負數異常資料 | `works` |
| 2026-09-12 06:50:04–06:52:02 | work 30264 出站，ok=45989；`tasks.updated_at` = 06:52:02（與最後 `end_time` 同秒） | T5 |
| T5 | `tasks.status='Y'` | `tasks` |

這張單驗證了幾件事：
1. `schedules`/`tasks` 建立日與第一筆 work 相隔很久（此例 41 天）。全部已完工 task（`status='Y'`，n=1558）的平均間隔 38.4 天、中位數 36.7 天。所以 `schedules.created_at` 不是生產開始時間，只是「這張單匯入本系統的時間」。
2. 中間有至少 5 筆 work 被換班刪除。這些 work 只剩 `work_delete_logs` 快照，`works` 裡看不到它們的數量與時間，只能靠 delete_log 的 `deleted_at`。因此「T4 暫停／換模／部分報工 Log」在 `works` 中是不完整的。
3. 沒有換模或停機的獨立時間點；只有中斷任務（reason）才留原因。
4. `tasks.updated_at` 與最後一筆 `works.end_time` 平均相差 76 分鐘（1558 筆已完工 task，`updated_at` 全部有值）。相差原因不明（推測：完工後有人修 task 或有補報工，未驗證），不能當「完工時間」用。完工時間建議用 `MAX(works.end_time)`。

### 4.3 code 看不出來的缺口

- G1：`schedule-run` 是誰在呼叫（ERP asfi301 觸發？人工？排程？）。repo 內沒有呼叫端（搜尋 work/mes/laravel 皆無）。「T1 建立(ERP/人工)」這題 code 只能證明「是外部呼叫 API 才寫入」。
- G2：ERP 端工單建立時間（`SFB_FILE.SFB81` 等日期欄位）。需查 TipTop 才能得到「ERP 建立到匯入 webapp」的落差。
- G3：`ScheduleRunController` 只處理前綴 L313/L317/F313/F314，其他前綴的工單不會有 `schedules`；這是否為業務意圖，code 沒說。
- G4：機台端自動紀錄。`webapp` 內沒有任何機台自動回傳資料的寫入路徑（沒有 PLC／IoT 寫入 controller），`works` 全由人工操作觸發。WIP `SFT_WS_RUN` 是否記錄同一批機台事件、與 `webapp.works` 如何對應（工單＋機台＋時間？），需查 WIP 才知道。
- G5：現場一律「無登入」，所以 `works.created_by`、`tasks.updated_by` 沒有值（近一個月 100% NULL），無法追「誰報的工」，只能靠 `work_personals.user_id`（QR 掃描的人）。
- G6：正式環境的實際索引、trigger、DB job／排程（例如有沒有清理舊資料的 job）不在 repo 內。

---

## 5. 各 Schema 落差與來源可信度

- 沙盒 migration 的註解明寫「欄位結構依 openapi-typescript 生成的 types 反向生成」，不是正式 schema 的鏡像（`2026_01_01_000000_create_works_table.php` 檔頭註解）。
- 已知落差（`laravel/docs/webapp-schema-drift-findings.md`）：
  - 沙盒有、正式沒有：`TASKS.TA_SFB001`、`TASKS.WORK_ORDER_ID`。
  - 型別不同：`TASKS.TASK_NO`（沙盒 VARCHAR2 vs 正式 NUMBER）、`TASKS.STATUS`（VARCHAR2(255) vs VARCHAR2(1))、`WORKS.WORK_TYPE`（255 vs 6）、`SCHEDULES.ROUTES` 等 CLOB vs VARCHAR2(255)。
  - `users` 表正式有 7 個沙盒沒有的欄位（`DEPLOY-SAFETY-HANDBOOK.md:56`）。
  - 正式環境時間欄位有的是 `TIMESTAMP(6)`，沙盒是 `DATE`（該文件 `:91`）。這影響跑 §7 SQL 時的精度，秒以下正式環境才有。
- 同步機制自己有護欄：`SyncWebappFromProd` 只同步兩邊都有的欄位（`DEPLOY-SAFETY-HANDBOOK.md:56`）。因此沙盒統計裡「正式環境獨有的欄位」不會出現。
- 這份調查在 §2 用沙盒欄位當底稿，凡與正式不同的地方都已標註。正式環境的完整欄位以 §7.1 的 SQL 為準。

---

## 6. 疑點清單

1. 死欄位／幻覺欄位：
   - `tasks.ta_sfb001`、`tasks.work_order_id`：沙盒有、正式無，2026-09-08 已造成 `ORA-00904` 事故（`webapp-schema-drift-findings.md:47-50`）。migration 至今還在建這兩欄（`2026_01_01_000100_create_tasks_table.php:22-24`）。
   - `works.ng_quantity`：`laravel/app` 沒有寫入路徑，近一個月 100% NULL；「不良」實際在 `nonconformity_forms` 與光篩機表，與 `works` 之間沒有外鍵。要算良率得跨表（推測）。
   - `works.break`／`rework`／`created_by`、`tasks.machine`／`task_no`、`schedules.status`：沙盒近況幾乎全 NULL 或無寫入路徑，多為歷史欄位。
2. 舊 `ScheduleController` 引用了沙盒不存在的物件：`product_lines` 表、`schedules.previous_line_id`／`next_line_id`／`line_id`／`sort`／`updated_user`、`production_management_note`（`ScheduleController.php:56, 143-145, 197-199, 219-231`）。沙盒 table 清單沒有 `PRODUCT_LINES`。它仍註冊在 `routes/api.php:241`。推測是舊版排程功能殘留，打到會回 `ORA-00904`／`ORA-00942`；是否已下線需向現場確認。`schedule_date` 也只有這支 controller 用，沙盒 0 筆。
3. `work_personals` migration `2026_07_10_000004` 宣告新增 `break`、`quantity`、`updated_by`，但沙盒實際沒有這三欄；`work_delete_logs` 沒有 `created_at`。migration 檔與沙盒現況對不上，正式環境如何，未能確認。
4. `works` 沒有 `created_at` 以外的「報工時刻」欄位，並且 `created_at` 語意是「開新 work」；用 `created_at` 做即時／補登判斷會錯（見 §3.4）。
5. 報工是 5 次獨立 HTTP 呼叫，非 transaction，會產生孤兒任務：沙盒目前有 7 筆 `status='P'` 但無進行中 work 的任務（`production-data-hierarchy.md:84-91` 也記載此成因）。
6. 孤兒 `work_personals`：近一個月 605/7468 筆（8.1%）`work_id` 為 NULL，全部現行查詢看不到（`work/CONTEXT.md:38`）。
7. 資料品質：負的 `ok_quantity`（近一個月 13 筆）、`ok_quantity=0`（62 筆）。
8. 換班會物理刪除 `works`，所以 `works` 不是 append-only，歷史區間會消失。稽核只靠 `work_delete_logs`（僅中斷任務有填原因才寫；換班不寫）與 `work_amendments`（僅後台動作）。若要做「T4 全部事件」時間軸，資料本身就不完整。
9. `work/CONTEXT.md:46-47` 說「終止數目前系統尚無對應欄位」，但 `works.end_count` 已於 2026-08-27 新增，文件落後。
10. `work_delete_logs` 2026-09-08 到 09-11 期間有 311 筆 reason=NULL（見 §3.3），與現行「換班不留痕」行為不一致，統計停機原因時要排除。
11. 非 `created_at` 的時間欄位在沙盒是 `DATE`（秒級），正式環境部分表是 `TIMESTAMP(6)`；跨環境比較要注意。
12. 記憶中的待辦「加 `webapp:check` 指令」尚未實作（`webapp-schema-drift-findings.md:9-10`），schema drift 至今仍是人工比對。

---

## 7. 交給 DBA 的 SQL（Oracle，唯讀，可直接在正式 `webapp` schema 執行）

使用時把 `:ds` 換成起始日期。近一週用 `SYSDATE - 7`，近一個月用 `SYSDATE - 30`。所有 SQL 都只有 SELECT。

### 7.1 關鍵字掃雷（表名＋欄名＋comment）

```sql
-- (a) 表／欄位名稱含關鍵字（英文）
SELECT table_name, column_name, data_type, data_length, data_precision, data_scale, nullable
FROM   all_tab_columns
WHERE  owner = 'WEBAPP'
AND    REGEXP_LIKE(table_name || ' ' || column_name,
       'WORK|DISPATCH|DOWNTIME|MACHINE|STATUS|YIELD|DEFECT|REASON|STOP|LOG', 'i')
ORDER  BY table_name, column_id;

-- (b) 有 comment 的表與欄位（沙盒是 0 筆，正式環境待確認）
SELECT table_name, comments FROM all_tab_comments
WHERE  owner = 'WEBAPP' AND comments IS NOT NULL;

SELECT c.table_name, c.column_name, c.comments
FROM   all_col_comments c
WHERE  c.owner = 'WEBAPP' AND c.comments IS NOT NULL
AND    REGEXP_LIKE(c.comments, '報工|派工|工單|製令|機台|停機|良率|不良|異常|原因');

-- (c) 完整欄位定義（含 nullable），報工核心表
SELECT t.table_name, t.column_id, t.column_name, t.data_type,
       t.data_length, t.data_precision, t.data_scale, t.nullable, cm.comments
FROM   all_tab_columns t
LEFT   JOIN all_col_comments cm
       ON cm.owner = t.owner AND cm.table_name = t.table_name AND cm.column_name = t.column_name
WHERE  t.owner = 'WEBAPP'
AND    t.table_name IN ('WORKS','TASKS','SCHEDULES','SCHEDULE_DATE','WORK_PERSONALS',
                        'WORK_TEMPERINGS','WORK_DELETE_LOGS','WORK_DELETE_LOG_USERS','WORK_AMENDMENTS')
ORDER  BY t.table_name, t.column_id;

-- (d) 索引與約束（沙盒只有 PK 與 UNIQ_WORK_USER，正式待確認）
SELECT table_name, index_name, uniqueness FROM all_indexes
WHERE  owner = 'WEBAPP'
AND    table_name IN ('WORKS','TASKS','SCHEDULES','WORK_PERSONALS','WORK_DELETE_LOGS');
```

### 7.2 抽樣與 Null Rate

```sql
-- (a) 近一個月報工主檔，隨機 100 筆（要含人員請自行 join work_personals/users，並先確認個資範圍）
SELECT * FROM (
  SELECT w.id, w.task_id, w.machine, w.start_time, w.end_time,
         w.ok_quantity, w.ng_quantity, w.start_quantity, w.end_quantity, w.end_count,
         w.gross_production_weight, w.large_drum, w.medium_drum, w.small_drum,
         w.unit_weight, w.work_type, w.created_at, w.updated_at
  FROM   works w
  WHERE  w.created_at >= SYSDATE - 30
  ORDER  BY DBMS_RANDOM.VALUE
) WHERE ROWNUM <= 100;

-- (b) 明細／log 檔：中斷任務留痕（近一個月 100 筆）
SELECT * FROM (
  SELECT d.id, d.work_id, d.task_id, d.work_order_id, d.batch_no, d.machine,
         d.reason, d.reason_note, d.deleted_at
  FROM   work_delete_logs d
  WHERE  d.deleted_at >= SYSDATE - 30
  ORDER  BY DBMS_RANDOM.VALUE
) WHERE ROWNUM <= 100;

-- (c) works Null Rate（近一個月）
SELECT COUNT(*) total,
  ROUND(100 * SUM(CASE WHEN end_time IS NULL THEN 1 ELSE 0 END) / COUNT(*), 1) end_time_null_pct,
  ROUND(100 * SUM(CASE WHEN ok_quantity IS NULL THEN 1 ELSE 0 END) / COUNT(*), 1) ok_null_pct,
  ROUND(100 * SUM(CASE WHEN ng_quantity IS NULL THEN 1 ELSE 0 END) / COUNT(*), 1) ng_null_pct,
  ROUND(100 * SUM(CASE WHEN end_quantity IS NULL THEN 1 ELSE 0 END) / COUNT(*), 1) end_qty_null_pct,
  ROUND(100 * SUM(CASE WHEN gross_production_weight IS NULL THEN 1 ELSE 0 END) / COUNT(*), 1) gw_null_pct,
  ROUND(100 * SUM(CASE WHEN unit_weight IS NULL THEN 1 ELSE 0 END) / COUNT(*), 1) uw_null_pct,
  ROUND(100 * SUM(CASE WHEN end_count IS NULL THEN 1 ELSE 0 END) / COUNT(*), 1) end_count_null_pct,
  ROUND(100 * SUM(CASE WHEN created_by IS NULL THEN 1 ELSE 0 END) / COUNT(*), 1) created_by_null_pct
FROM works WHERE created_at >= SYSDATE - 30;

-- (d) 依製程分站的 Null Rate（整表平均會失真，建議分站看）
SELECT s.operation_number, s.operation_name, COUNT(*) n,
  ROUND(100 * SUM(CASE WHEN w.ok_quantity IS NULL THEN 1 ELSE 0 END) / COUNT(*), 1) ok_null_pct,
  ROUND(100 * SUM(CASE WHEN w.gross_production_weight IS NULL THEN 1 ELSE 0 END) / COUNT(*), 1) gw_null_pct
FROM works w JOIN tasks t ON t.id = w.task_id JOIN schedules s ON s.id = t.schedule_id
WHERE w.created_at >= SYSDATE - 30 AND w.end_time IS NOT NULL
GROUP BY s.operation_number, s.operation_name ORDER BY n DESC;

-- (e) 中斷原因分布（是否集中在 other；NULL 為修正前的換班留痕，建議另列）
SELECT NVL(reason, '(NULL)') reason, COUNT(*) n,
       ROUND(100 * RATIO_TO_REPORT(COUNT(*)) OVER (), 1) pct
FROM   work_delete_logs
WHERE  deleted_at >= SYSDATE - 30
GROUP  BY reason ORDER BY n DESC;

-- (f) other 的自由文字（前 50 高頻）
SELECT * FROM (
  SELECT reason_note, COUNT(*) n FROM work_delete_logs
  WHERE  reason = 'other' AND deleted_at >= SYSDATE - 30
  GROUP  BY reason_note ORDER BY n DESC
) WHERE ROWNUM <= 50;

-- (g) 資料品質
SELECT SUM(CASE WHEN ok_quantity < 0 THEN 1 ELSE 0 END) neg_ok,
       SUM(CASE WHEN end_time < start_time THEN 1 ELSE 0 END) inverted_time
FROM   works WHERE created_at >= SYSDATE - 30;

SELECT COUNT(*) orphan_p_tasks FROM tasks t
WHERE  t.status = 'P'
AND    NOT EXISTS (SELECT 1 FROM works w WHERE w.task_id = t.id AND w.end_time IS NULL);
```

### 7.3 單一已完工工單的生命週期（把 `:wo` 換成工單號，如 F313-2607000906）

```sql
-- T1: 工序與拆單建立
SELECT s.id schedule_id, s.step, s.operation_number, s.operation_name, s.created_at s_created,
       t.id task_id, t.status, t.quantity_assigned, t.assigned_weight, t.created_at t_created, t.updated_at t_updated
FROM   schedules s JOIN tasks t ON t.schedule_id = s.id
WHERE  s.work_order_id = :wo ORDER BY s.step, t.id;

-- T3/T4/T5: 該工單所有現存 work（時間序）
SELECT s.step, s.operation_name, w.task_id, w.id work_id, w.machine, w.start_time, w.end_time,
       ROUND((w.end_time - w.start_time) * 24 * 60, 1) minutes,
       w.ok_quantity, w.end_quantity, w.gross_production_weight, w.work_type, w.created_at, w.updated_at
FROM   works w JOIN tasks t ON t.id = w.task_id JOIN schedules s ON s.id = t.schedule_id
WHERE  s.work_order_id = :wo ORDER BY s.step, w.start_time;

-- T4: 被刪除的 work（換班／中斷任務留痕）
SELECT d.deleted_at, d.work_id, d.task_id, d.machine, d.reason, d.reason_note
FROM   work_delete_logs d WHERE d.work_order_id = :wo ORDER BY d.deleted_at;

-- T4: 事後修正稽核（補報工、時間修正、精抽編輯、後台刪除）
SELECT a.created_at, a.action, a.target_type, a.target_id, a.field, a.old_value, a.new_value, a.user_id
FROM   work_amendments a
WHERE  a.target_id IN (SELECT w.id FROM works w JOIN tasks t ON t.id = w.task_id
                       JOIN schedules s ON s.id = t.schedule_id WHERE s.work_order_id = :wo)
ORDER  BY a.created_at;

-- 人員進出站
SELECT wp.work_id, wp.user_id, wp.start_time, wp.end_time
FROM   work_personals wp
WHERE  wp.work_id IN (SELECT w.id FROM works w JOIN tasks t ON t.id = w.task_id
                      JOIN schedules s ON s.id = t.schedule_id WHERE s.work_order_id = :wo);

-- T1 回溯 ERP 端建立時間（TipTop，唯讀連線；SFB81 等日期欄位語意請 ERP 顧問確認）
SELECT sfb01, sfb04, sfb05, sfb08, sfb81, sfb13, sfb15 FROM sfb_file WHERE sfb01 = :wo;
```

### 7.4 Created_at／報工時刻分佈（判斷即時報工 vs 交班／下班前補登）

```sql
-- (a) 報工時刻（end_time）每小時分佈，近一週；這才是報工那一刻
SELECT TO_CHAR(end_time, 'HH24') hh, COUNT(*) n
FROM   works WHERE end_time >= SYSDATE - 7
GROUP  BY TO_CHAR(end_time, 'HH24') ORDER BY 1;

-- (b) 每 10 分鐘桶（看 11:50／16:50 之類的尖峰）
SELECT TO_CHAR(end_time, 'HH24') || ':' || LPAD(TRUNC(TO_NUMBER(TO_CHAR(end_time, 'MI')) / 10) * 10, 2, '0') bucket,
       COUNT(*) n
FROM   works WHERE end_time >= SYSDATE - 7
GROUP  BY TO_CHAR(end_time, 'HH24') || ':' || LPAD(TRUNC(TO_NUMBER(TO_CHAR(end_time, 'MI')) / 10) * 10, 2, '0')
ORDER  BY n DESC;

-- (c) 單分鐘最高（是否有人在同一分鐘連續送多筆）
SELECT * FROM (
  SELECT TO_CHAR(end_time, 'YYYY-MM-DD HH24:MI') minute, COUNT(*) n
  FROM   works WHERE end_time >= SYSDATE - 7
  GROUP  BY TO_CHAR(end_time, 'YYYY-MM-DD HH24:MI') ORDER BY n DESC
) WHERE ROWNUM <= 20;

-- (d) 工時很短的 work 占比（開了馬上關＝交班補報的特徵，推測）
SELECT CASE WHEN (end_time - start_time) * 1440 < 2 THEN '<2min'
            WHEN (end_time - start_time) * 1440 < 30 THEN '2-30min'
            WHEN (end_time - start_time) * 1440 < 240 THEN '0.5-4h' ELSE '>=4h' END dur,
       COUNT(*) n
FROM   works WHERE end_time >= SYSDATE - 7 AND end_time IS NOT NULL
GROUP  BY CASE WHEN (end_time - start_time) * 1440 < 2 THEN '<2min'
               WHEN (end_time - start_time) * 1440 < 30 THEN '2-30min'
               WHEN (end_time - start_time) * 1440 < 240 THEN '0.5-4h' ELSE '>=4h' END;

-- (e) 同批人員同時出站（同一秒關了幾筆 work，看是不是批次按下）
SELECT end_time, COUNT(*) n FROM works
WHERE  end_time >= SYSDATE - 7 GROUP BY end_time HAVING COUNT(*) > 1 ORDER BY n DESC;

-- (f) 各表 created_at 每小時分佈（works.created_at 是開新 work 的時間，不是報工時間）
SELECT TO_CHAR(created_at, 'HH24') hh, COUNT(*) n FROM works
WHERE created_at >= SYSDATE - 7 GROUP BY TO_CHAR(created_at, 'HH24') ORDER BY 1;
-- work_personals 同上；work_delete_logs 改用 deleted_at（該表沒有 created_at）
```

補充：以上在正式環境的時間欄位若是 `TIMESTAMP(6)`，`(end_time - start_time)` 會變成 INTERVAL 而非天數，需改用 `EXTRACT` 或 `CAST(... AS DATE)`。這是 `DATE` vs `TIMESTAMP(6)` 差異（§5）造成的，跑之前請先看 §7.1(c) 的資料型別。

---

## 8. 「code 能回答」與「必須查 production DB 才能回答」

### 8.1 code 已能回答

- 報工核心 table 是哪幾張、彼此如何階層（§0.2、§2）。
- 各階段由誰寫、寫哪些欄位（§4.1）：ERP 只在 T1 匯入時被讀；T2 起全靠現場人工操作；機台沒有自動寫入路徑。
- `tasks.status` 狀態碼語意（NULL/P/I/Y/C）與流轉。
- 報工時刻是 `end_time`，由伺服器寫入（§3.4）。
- 換班會物理刪除 work、不留痕；中斷任務才留 `work_delete_logs`（§4.1）。
- 沒有停機表、良率表、機台狀態表、派工表（§1）。
- 已知 schema drift（§5、§6）。

### 8.2 必須查正式 DB 才能回答

- 正式環境真實欄位、索引、comment、trigger、資料保留期間（沙盒只是複本，且與正式有落差）。
- 近一週／近一個月的真實 Null Rate 與時間分佈（沙盒快照只到 2026-09-21，且 `works` 只從 2026-07-07 開始）。
- 是否真有 11:50／16:50 的批次補登：沙盒沒有，但只是一週樣本。
- `other` 佔比的長期趨勢與 `reason_note` 的常見內容。
- `work_amendments` 的實際使用量（沙盒 0 筆）。
- 重工資料（沙盒 0 筆）、`work_temperings`、`self_check*`（沙盒 0 筆）是否在正式環境有資料。
- `schedule-run` 的呼叫頻率與來源（需 web server access log 或 ERP 端設定，DB 內看不出來；可用 `schedules.created_at` 的批次時間分佈側面推測）。
- WIP `SFT_WS_RUN`（SQL Server）上的機台事件是否可與 `works` 對映，以及其停機、進出站資料量。本次未連（連線有 TLS 握手問題，`wip-connection-tls-issue.md`）。
- ERP 端 `SFB_FILE` 工單建立日期。

---

## 9. 未能實測的項目

- 正式環境（`webapp_prod`）：完全沒連，所有數字都來自沙盒複本（同步至 2026-09-21 15:24）。
- WIP（SQL Server）、TipTop、HR：沒連，`laravel/config/database.php` 有連線設定，但不在本機沙盒範圍，也未取得授權使用。
- 沙盒 `table/column comment`：實測為 0 筆，所以「column comment 搜尋」在沙盒無結果；正式環境需 DBA 用 §7.1(b) 確認。
- 100 筆完整抽樣：只貼了 8 筆隨機樣本（避免大量業務資料與人員資訊進 repo 文件），完整抽樣請用 §7.2(a)(b)。
- 以 `docker-webapp-db` 中 `user_tables.num_rows` 判斷筆數不可靠（是舊統計值，例如 `work_amendments` 顯示 6 筆、實查 0 筆），本文所有筆數都來自 `COUNT(*)`。
