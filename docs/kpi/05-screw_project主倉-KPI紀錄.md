# KPI 紀錄｜screw_project（主倉：Docker、nginx、Sandcastle/Ralph、文件與規則）

> 期間：2026-09-03 ～ 2026-10-12｜26 筆（含 prototype 5 筆）

---

## 1. 需求原型與 PRD｜09-03 ～ 09-07
- 機台範圍解析、「一週一張表＋異常出勤同表」、排班工時計算（正班／加班／跨日）三份**邏輯原型**（throwaway），週表原型升級為真正表格內編輯。
- PRD 4.6 節標記取代原型驗證結論（例外列同表呈現落地）。
- 影響：先以低成本原型驗證複雜規則，再進實作，降低返工。

## 2. AI 協作規則與技能｜09-10 ～ 09-17
- 停止追蹤 `tmp/` 暫存檔、新增 docs／rules／skills（23 檔、+15,046）；精簡過度設計的規則段落，健檢報告存檔。
- `do-work` skill 加入 Red-Green-Refactor 後端實作循環。
- UI skill 整批導入（29 檔、+5,557）。

## 3. 容器與基礎建設｜09-22 ～ 09-30
- edge-nginx 代理 `/uploads/` 到 laravel-app（正式／測試上傳檔可存取）。
- 修 nginx Dockerfile 複製 `mes/.npmrc`，避免 `npm ci` 缺 peer 依賴建置失敗（不修則前端映像無法建置）。
- mes-dev 加 `init: true` 避免殭屍程序。

## 4. 部署安全與手冊
- 手冊更新：`sync-webapp-from-prod` watermark 重寫（09-22）、差異同步說明（10-05，補 HR_TW watermark、`--full` 校正時機、增量抓不到刪除的限制）。
- 部署清單補上線前必做項目：`users.last_work_date`＋離職日回填、同人同天唯一索引（**上線前查重複**）、異常出勤軟刪除（#175）、排班列作廢來源（#176）。

## 5. Sandcastle／Ralph（AI 自動開發環境）｜09-29、10-12
- `ralph/afk.sh` 支援指定 issue；`maxIterations` 預設改 30。
- **沙盒可跑 Laravel PHPUnit**：PHP 8.4、Oracle Instant Client、oci8、composer；每次開工起臨時 Oracle（隨機密碼、獨立網路、正式機 host 蓋成 `blocked.invalid`）。開工準備約 70 秒，PHPUnit 336/337 通過。
- **只在會碰 laravel 的票才起 Oracle**：省約 2.4GB RAM 與約 1 分鐘；`issues.mts` 抽共用並補 `per_page=100`；`LARAVEL_TESTS` 參數禁止 agent 在無後端時宣稱測試通過。
- 修正指定已關閉的票時誤判不起 Oracle。

## 6. 週排班表異動黃點收尾（#179）｜10-02
- 部署清單與 ADR-0013 補部署順序／migration 說明。

## 7. 產能檢討 8 月目標（#201）｜10-12
- 逐週主檔版本（8/1、8/2、8/10、8/17、8/25）＋行事曆例外（8/24 全廠休等），`MonthlyReportBuilder` 讀例外；Python 模擬驗證與總產表 0 差異。

## 8. 研究文件入庫｜10-07
- 7 份研究文件＋排班系統 DB 結構圖 `.dbml`＋原型 Excel／Stitch 設計稿（53 檔、+14,371）。
- 註：commit 訊息為「單純新增」，並夾帶 21 張 `paste_*.png`，建議整理。
