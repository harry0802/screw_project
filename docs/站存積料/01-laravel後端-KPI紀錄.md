# laravel 後端 KPI 紀錄（最近 12 筆）

分支：`feature/docker-setup`　範圍：最近 12 筆 commit（2026-11-09 ～ 2026-11-11）

---

## 1. 沙盒同步補上排班系統的表（c2268a7｜11/11）

- **項目類型**：技術重構
- **核心動作**：修正沙盒同步的寫入方式，避免排班資料漏寫。
- **專業說明**：排班系統的表加入同步範圍；同步改成「先刪除再寫入」，解掉原本因唯一鍵衝突而漏資料的問題。
- **改了哪裡**：`app/Console/Commands/SyncWebappFromProd.php`

## 2. 首件與單位重 API 支援批號查詢（28cccb1｜11/11）

- **項目類型**：功能開發
- **核心動作**：首件報告與單位重 API 新增批號查詢。
- **專業說明**：除了工單，也能用批號查；工單與批號至少帶一個，兩個都帶時需同時符合。補上對應的功能測試。
- **改了哪裡**：`FirstArticleController`、`FirstArticleReport`、`WorkRoutes`（OpenAPI）、`work-docs.json`、`FirstArticleTest`

## 3. 首件 API 站別參數改用英文代碼（4406278｜11/11）

- **項目類型**：技術重構
- **核心動作**：站別參數統一改成英文代碼，中文名稱只留在後端對照。
- **專業說明**：對外參數改為 `heading`、`thread_rolling` 等代碼，減少中文字串比對；中文名稱由後端 `FirstArticleStation` 對照產生，前端不再需要知道中文。
- **改了哪裡**：`FirstArticleController`、`FirstArticleReport`、`FirstArticleStation`、`WorkRoutes`、`work-docs.json`、`FirstArticleTest`

## 4. 首件 API 可用 station 參數篩站別（207af81｜11/11）

- **項目類型**：功能開發
- **核心動作**：首件與單位重 API 支援只取指定站別。
- **專業說明**：帶 `station` 參數只回該站資料；東弘委外的資料併入同一站別，避免同一站被拆成兩筆。
- **改了哪裡**：`FirstArticleController`、`FirstArticleReport`、`WorkRoutes`、`work-docs.json`、`FirstArticleTest`

## 5. 首件與單位重 API 回傳站別（aa4df00｜11/11）

- **項目類型**：功能開發
- **核心動作**：回傳內容加上站別，讓同工單多站時能分辨單位重屬於哪一站。
- **專業說明**：同一張工單若有多個站別的首件，原本無法判斷單位重是哪一站的；回傳加上站別後，前端與使用者都能對應。
- **改了哪裡**：`FirstArticleController`、`FirstArticleReport`、`WorkRoutes`、`work-docs.json`、`FirstArticleTest`

## 6. 首件 OpenAPI 說明改條列（5c23c86｜11/11）

- **項目類型**：技術重構（文件）
- **核心動作**：把首件兩條 API 的說明改成條列。
- **專業說明**：Swagger 上原本擠成一段，現在分條呈現，外部查閱較好讀。沒有改動行為。
- **改了哪裡**：`WorkRoutes`、`work-docs.json`

## 7. 首件 API 獨立成 Work.ConMas 分類（f785d99｜11/11）

- **項目類型**：技術重構（文件）
- **核心動作**：在 Swagger 把首件與單位重兩條 API 獨立分類。
- **專業說明**：從 Work 分類拆出 `Work.ConMas`，ConMas 相關 API 集中查找，不再混在一般報工 API 裡。
- **改了哪裡**：`WorkRoutes`、`work-docs.json`

## 8. work OpenAPI 補上首件兩支 API（aecb348｜11/11）

- **項目類型**：技術重構（文件）
- **核心動作**：把 ConMas 首件報告與單位重兩支 API 補進 OpenAPI 文件。
- **專業說明**：依「改 API 同一 commit 更新文件」的契約規範補文件，前端型別才能由文件產生。
- **改了哪裡**：`WorkRoutes`、`work-docs.json`

## 9. work 可依工單唯讀查首件（0ca7962｜11/11）

- **項目類型**：功能開發
- **核心動作**：新增免登入的首件與單位重查詢 API。
- **專業說明**：新增 `first-article` 與 `unit-weight` 兩支唯讀 API，必須帶工單。同工單有多張首件時取最新一張「合格」的；只用唯讀連線查 ConMas，不自行做合格判定推算。
- **改了哪裡**：`FirstArticleController`、`FirstArticleReport`、`routes/api.php`、`FirstArticleTest`

## 10. 目前生產帶出機台最後動作、異常警示可依機台篩（7046ef4｜11/10）

- **項目類型**：功能開發
- **核心動作**：看板能看到沒在跑的機台最後一次動作，異常警示可依區域機台篩選。
- **專業說明**：`current-production` 回傳 `last_activity`（最後出站或最後中斷，取較晚者），附工單、品名、中斷原因與拆單狀態；`report-alerts/pending`、`interrupted` 支援 `machines` 參數，看板只撈自己區的機台。
- **改了哪裡**：`AreaStatusController`、`InterruptedTaskController`、`ReportAlertController`，對應三支 Feature 測試

## 11. 站別日報表帶出中斷紀錄與原因統計（65086d7｜11/10）

- **項目類型**：功能開發
- **核心動作**：日報表把停機期間的中斷紀錄一起排進來，並統計中斷原因。
- **專業說明**：原本報表只查報工，機台停機那段看起來像沒產能。現在 `include_interrupted=1` 會依中斷時間把 `work_delete_logs` UNION 進報工、一起排序分頁，機台、工單、批號篩選都適用；中斷紀錄改記中斷前的進站時間（新增 migration）。`meta.interrupted_reason_counts` 不論開關都回傳。
- **改了哪裡**：`StationDailyReportController`、`WorkController`、`LocksAndSnapshotsWorkForDeletion`、`WorkDeleteLog`、新 migration（`add_work_start_time_to_work_delete_logs`）、兩支 Feature 測試

## 12. 單重限制拆成下限、上限（a30fde4｜11/09）

- **項目類型**：功能開發
- **核心動作**：報工單重限制改為下限、上限各自設定。
- **專業說明**：兩項各自有開關與百分比，可只擋一邊。功能尚未上線，直接改原本的 migration，不做相容層。
- **改了哪裡**：`ReportLimitController`、`ReportLimitBook`、`create_report_limit_tables` migration、`WorkRoutes`、`work-docs.json`、`ReportLimitTest`

---

**備註**：`c2268a7` 與 `4406278`、`207af81` 等 commit 的 `WorkRoutes.php` 與 `work-docs.json` 是 OpenAPI 變動，前端 work 的型別需同步重新產生（見 work 紀錄）。
