# Docker 開發 → 正式環境部署 安全手冊

適用範圍：`docker-test` 專案（laravel / work / mes），從 docker 開發環境把成果合併回 `main`、部署到正式環境的所有情況。

---

## 一、先搞懂架構：兩邊是什麼關係

|               | 正式環境                                      | docker-test                                  |
| ------------- | --------------------------------------------- | -------------------------------------------- |
| 路徑          | `/usr/share/nginx/laravel`（+ work/mes）      | `~/docker-test`（另外 clone 出來的獨立副本） |
| 執行方式      | nginx 直接服務，PHP 直譯執行，**沒有 docker** | 全部跑在 docker-compose 容器裡，備用 port    |
| 部署方式      | 手動在正式環境目錄 `git pull`（通常是 main）  | 不會自動部署到正式環境，是獨立的驗證環境     |
| CI/CD         | 沒有                                          | 沒有                                         |
| Rollback 機制 | 沒有，出事人工救                              | `docker compose down` 可秒關                 |

**關鍵觀念**：docker-test 不是「main 分支被搬進 docker 跑」，是另外 clone 出來、在自己的 `feature/docker-setup` 分支上開發的獨立副本。兩邊程式碼版本本來就是分開的。docker 環境本身**不會**變成正式服務，成果要生效，一樣要走「merge 進 main → 正式環境手動 git pull」這條路。

---

## 二、ERP 資料是怎麼一回事

- `tiptop`（鼎新 ERP）／`old_erp`／`hr`／`wip`／`conmas`：**不是我們的資料庫**，是別的系統本身在營運用的正式資料庫，我們只有唯讀帳號直連正式環境查詢。資料是即時的，不存在「同步」問題，因為每次查詢都是當下最新資料。
- `webapp`：**才是我們自己的正式資料庫**，使用者透過系統操作（建工單、任務等）寫入。這裡才有「docker 沙盒是空的、要不要同步資料」的問題，因為沙盒是全新建立、沒人操作過的獨立 Oracle 實例。
- 正式環境本身有兩條會把 ERP 資料寫進 `webapp` 的機制：
  - **排程**：`app:hr-employee-to-users`（每 30 分鐘，08:00–16:59），從 `hr` 讀在職員工資料 upsert 進 `webapp.USERS`
  - **使用者觸發**：`ScheduleRunController::store()`，使用者送出工單時，從 `tiptop` 讀工單製程資料複製進 `webapp.SCHEDULES`/`tasks`

沙盒沒有這兩個機制在跑，所以沙盒的 `webapp` 資料庫放著不動，永遠是空的——跟「跑多久」無關。

---

## 三、資料同步指令（`app:sync-webapp-from-prod`）注意事項

用途：把正式環境 `webapp` 的資料唯讀撈出來，跟沙盒本機的 `webapp` 比對後只寫入差異（從不清表），讓開發測試有貼近真實的資料可用。

### 安全保證

- 只對 `webapp_prod`（正式環境）做 `SELECT`，只對 `webapp`（沙盒本機）做 `insert`/`update`/`delete`（只寫差異，不 truncate）
- 程式碼裡沒有任何一行會對 `webapp_prod` 寫入，正式環境的資料無論同步過程多亂都不會被寫壞
- 這個保證目前是靠「程式碼沒寫寫入邏輯」撐著，**建議額外跟提供 `webapp_prod` 帳密的人確認，那組帳號在 Oracle 資料庫層級本身只有 SELECT 權限**，這樣就算日後程式改壞也有資料庫層擋著

### 已知技術限制

- **這支指令絕對不能被合併進 main / 部署到正式環境**：如果正式環境的 `.env` 裡 `webapp` 連線本來就指向正式資料庫，任何人在正式環境執行這支指令，會直接把正式 `works`/`tasks`/`schedules`/`users` 清空。合併前必須：
  1. 加環境守衛（非沙盒環境直接拒絕執行），或
  2. 直接不合併，永遠留在 `feature/docker-setup` 分支
- **正式環境 schema 比 migration 定義的還多欄位**：實際查證，`users` 表正式環境有、本機沒有的欄位共 7 個：`code`／`department_id`／`department_name`／`employee_id`／`job_id`／`job_name`／`updated_by`（`RN` 不是真正的資料庫欄位，是 Oracle 分頁 `chunk()` 底層用 `ROW_NUMBER() OVER (...) AS RN` 產生的技術性欄位，會被同步機制自動濾掉）。這代表 migration 不是正式 schema 的完整鏡像。同步指令用「只同步兩邊都有的欄位」（`array_intersect_key` 比對本機實際欄位）處理這個落差，代表同步過去的沙盒資料**缺少部門/職稱相關欄位**，測試依賴這些欄位的功能時要注意，不要誤判成程式 bug；建議之後補一支 migration 把這 7 個欄位加進沙盒 schema
- **這 11 張表在資料庫層級完全沒有外鍵約束**（查證過全部相關 migration，只有純欄位定義 `unsignedBigInteger`，沒有任何 `foreign()`/`references()`）。這代表：
  - Insert 順序不會因為外鍵約束報錯（順序只是依欄位命名代表的邏輯依賴手動排的參考順序，不是資料庫強制的）
  - 但也代表正式環境的資料完整性完全靠應用程式邏輯自律，資料庫不會擋孤兒資料——這是既有風險，跟這次同步無關，長期可考慮幫這些表補上真正的外鍵約束
- **Oracle 對 CLOB/json 欄位的表（如 `schedules`/`works`）不支援多列批次 insert**（`ORA-22848`），要改成單筆迴圈寫入，不能用 Laravel 預設的批次 `insert($records)`
- 測試用密碼目前寫死在原始碼裡（`Hash::make('LocalSandbox2026')`），風險低（本來就是假密碼，正式帳密沒有出現在這支指令裡），但建議之後改從 `.env.docker`（已 gitignore）讀取，維持「原始碼不出現任何寫死密碼」的一致性
- 同步一律是差異 upsert＋硬刪除比對，不會有「整表清空、還沒寫回」的空窗；中途失敗頂多是部分列還沒更新，重跑一次即可補齊

---

## 四、「docker 開發」本身，對 git push / 正式環境 pull 有沒有額外風險？

**git push/pull 這個動作本身完全沒有差別**——git 只搬檔案內容的 diff，不管你是在容器裡打字還是在正式環境裡打字，commit 出來的東西一樣。

**真正的風險是「容器裡驗證過 ≠ 正式環境跑起來會一樣」**，具體會出問題的地方：

1. **PHP 版本/擴充套件可能不一致**：docker image 裝的版本如果跟正式環境實際版本沒對齊，容器裡測過的程式碼搬到正式裸機可能行為不同
2. **檔案權限假設不同**：docker 裡容器內使用者/擁有者設定，跟正式環境實際的檔案權限設定不會自動一致
3. **nginx 設定不能直接互搬**：docker 的 `edge-nginx` 設定是為容器內部網路寫的（反代到容器名稱），跟正式環境 nginx 實際指到的路徑/upstream 名稱不是同一套。**絕對不能把 docker 的 nginx conf 直接複製到正式環境**，只能當邏輯參考，由熟悉正式環境的人手動重寫
4. **寫死路徑的風險**：正式環境路徑跟容器內部路徑不同，如果程式碼裡有寫死路徑，兩邊會不一致

---

## 五、安全合併／部署檢查清單

因為沒有 CI/CD、沒有自動化安全網，大部分步驟仍要人工確認一次；但兩個方向各有一支
腳本把最容易出錯、最機械化的部分自動化了，詳細用法見
[`laravel/scripts/README.md`](laravel/scripts/README.md)：

```
origin/main ──(A：開發機器日常，用 safe-merge.sh)──> feature/docker-setup
feature/docker-setup ──(B：無腳本，手動 git cherry-pick)──> main
origin/main ──(C：部署，用 safe-pull.sh)──────────────────> 正式環境
```

**B 這個方向刻意不做自動化合併**——`feature/docker-setup` 上一批 dev-only 沙盒工具
（`GuardsAgainstProdWrite.php`、sandbox migration 等，完整清單見
`laravel/.merge-protect`）設計上就不該進 main，整支 merge 會把它們一起帶過去；正確做法
是 `git cherry-pick` 只挑真正要上的 commit，決策記錄見
[`laravel/docs/adr/0001-pre-merge-commit-hook-for-dev-only-files.md`](laravel/docs/adr/0001-pre-merge-commit-hook-for-dev-only-files.md)。

### 階段一：合併前，先把 docker 環境裡「危險的東西」清乾淨

- [ ] 危險指令（如 `SyncWebappFromProd`）確認有環境守衛，或確認它在 `laravel/.merge-protect`
      清單裡（代表不會被 cherry-pick 進 main）
- [ ] `.env.docker`、測試密碼等只給沙盒用的東西，確認已 gitignore，不會被 commit

### 階段二：合併前，跟正式環境現況核對

- [ ] 在正式環境跑 `git status`（只看不動），確認目前有哪些未 commit 的本機修改——
      `safe-pull.sh` 現在會自動做這個檢查、不乾淨直接擋下，但正式合併前手動先看一次仍是好習慣
- [ ] 若有未 commit 修改，先聯絡改動者確認：commit 留底、可捨棄、還是不能被覆蓋
- [ ] 這次改動用到的 `env()` key，`safe-pull.sh` 會在 `git pull` 前自動掃描 **全部**
      `config/*.php`（不只 `database.php`）並跟正式環境 `.env` 比對，缺了會直接擋下，
      不用再手動逐一核對（帳號密碼沒有 fallback，漏補會直接連線失敗，見第十四節）
- [ ] 這次改動有沒有動到 nginx 設定、檔案權限、PHP 擴充套件？有的話標記出來，不要當一般程式碼改動處理，需要額外人工核對

### 階段三：實際合併

- [ ] **先判斷哪些 commit 真的還沒進 main，一律用內容 diff，不能只看 commit log**：
      `git log origin/main..feature/docker-setup` 列出的「領先 main 的 commit」不能直接當
      cherry-pick 清單——這個專案是重複 cherry-pick 的工作模式，同一個邏輯改動被 pick 到
      main 後會產生全新的 commit hash（cherry-pick 是重放 diff、不是搬移原 commit），所以
      `feature/docker-setup` 上的原始 commit 永遠不會從這個列表消失，就算內容早就進了
      main 也一樣。正確做法：對每個候選 commit 改到的檔案，逐一跑
      `git diff origin/main feature/docker-setup -- <file>`，只有真的有內容差異、且該檔案
      不在 `laravel/.merge-protect` 清單裡的，才是還沒進 main 的候選；差異是空的（no
      output）代表這個檔案的內容早就靠別的 commit 進過 main 了，不用重複 pick。
      （2026-08-28 實際發生過：光看 commit log 誤判出 10 個候選，內容 diff 後發現有
      8 個其實已經進 main。）
- [ ] Docker 環境完整測過一輪要合併的功能
- [ ] 開 PR / 找人 code review（即使沒有自動測試，至少人工看過 diff）
- [ ] Merge 進 main（用 `git cherry-pick`，不是整支 branch merge——見本節開頭說明）
- [ ] 合併前記下正式環境目前的 git commit hash（`git log -1`），作為退回依據
- [ ] 正式環境執行 `./laravel/scripts/safe-pull.sh main`（取代單純 `git pull`：自動檢查
      working tree 乾淨、自動核對全部 config 的 env key、強制 `--ff-only` 不會靜默建出
      意外的 merge commit）
- [ ] 若有新 migration：先確認新欄位跟正式現有 schema 不衝突，才手動決定要不要跑 `php artisan migrate`——**不要自動跑**，尤其正式 schema 已知比 migration 定義的還多欄位（`safe-pull.sh` 刻意不包含這步，見 `laravel/scripts/README.md`）
- [ ] 排班範本離職者轉空位（#145）：新 migration `2026_09_30_000002_add_last_work_date_to_users_table`（`users.last_work_date`，可空 DATE）需手動 `php artisan migrate`；上線後跑一次 `php artisan app:hr-employee-to-users` 回填離職日（排程 08:00–16:59 每 30 分鐘也會補），回填前所有人視為在職、行為與舊版相同
- [ ] 同人同天唯一索引（#146）：新 migration `2026_09_30_000003_add_current_person_day_unique_index_to_daily_schedules_table` 建 `daily_sched_person_day_uq`。**跑之前**先在正式庫查重複現行列，有重複會直接建索引失敗（不自動清資料）：`select user_id, trunc(schedule_date), count(*) from daily_schedules where superseded_at is null and user_id is not null group by user_id, trunc(schedule_date) having count(*) > 1`
- [ ] 撤銷異常出勤登記（#175）：新 migration `2026_10_02_000001_add_deleted_at_to_attendance_exceptions_table`（`attendance_exceptions.deleted_at`，可空 TIMESTAMP）需手動 `php artisan migrate`。**mes 與 laravel 要一起上**：舊後端不認 `revoked_situation_ids`，新後端沒跑 migration 則所有異常出勤讀取（查詢 `deleted_at is null`）都會失敗
- [ ] 撤銷登記還原排班（#176）：新 migration `2026_10_02_000002_add_voided_by_exception_id_to_daily_schedules_table`（`daily_schedules.voided_by_exception_id`，可空 NUMBER＋索引）需手動 `php artisan migrate`。舊資料不回填：上線前登記的不上班異常出勤，撤銷時只撤掉登記、排班不會還原。**mes 與 laravel 要一起上**
- [ ] 週排班表未看過的異動（#179）：新 migration `2026_10_03_000001_create_schedule_change_tables`（`schedule_changes`、`schedule_change_views` 兩張新表）需手動 `php artisan migrate`。**laravel 要先於 mes 上**：舊後端沒有 `schedule-changes` 端點，新前端查詢失敗時日期列只是不顯示黃點，但標記看過會一直 404

### 階段四：拉下來之後

- [ ] 用既有驗證方式（如 curl 基準線）確認正式環境正常
- [ ] 若壞了：用階段三記下的 commit hash，`git reset --hard <上一個 commit>` 退回（破壞性操作，退回前務必再跑一次 `git status`，確認沒有這次 pull 之後才出現的其他人的未 commit 修改）

---

## 六、什麼情況下風險等級不會因為 docker 而升高

如果這次 docker 專案自己的程式碼改動（`config/database.php` 重構、`SyncWebappFromProd` 指令、新增的 migration）**都不合併進 main**，只留在 `feature/docker-setup` 分支，那平常開發完推分支、正式環境拉下來，風險等級**跟一直以來的正常開發一樣**，不會因為主機上多了一個 docker-test 資料夾而變得更危險。

風險只發生在「docker 專案自己的程式碼要合併回 main」的那一刻，這時才需要照本手冊的檢查清單走一遍。

---

## 七、長期方向（不急，先知道有這個選項）

要徹底解決「docker 環境跟正式環境不一致」這件事，長期可以考慮把正式環境也容器化，這樣 docker 裡測過的環境就是正式環境會跑的環境，不會有落差。這是規模大很多的專案，現階段不用馬上做，先靠本手冊的人工核對機制把風險控制住即可。

---

## 八、開發時新增資料表，怎麼安全地部署到正式環境

新增表跟改動既有表風險等級不一樣，可以分開處理。

### 開發階段（docker-test 裡）

1. `php artisan make:migration create_xxx_table` 正常寫 migration
2. 在沙盒 Oracle Free 跑過，確認建表沒問題
3. 如果這張新表也要被 `sync-webapp-from-prod` 同步，記得把表名加進該指令的 `PRUNE_ORDER`/`INSERT_ORDER`/`SYNC_STRATEGY` 清單，不然新表不會被同步到

### 部署到正式環境：兩步驟，不是拉下來就自動出現

**`git pull` 只是把 migration 檔案（說明書）搬到正式環境目錄，不會執行任何動作，資料庫不會因此自動長出新表。** 這跟一般 Laravel 開發流程完全一樣，不是 docker 才有的規則：

```
git pull                      # 只是把新的 migration 檔案拉下來，資料庫還沒變
php artisan migrate --pretend # 先預覽會執行的 SQL，不會真的跑
php artisan migrate           # 這一步才真的對正式 Oracle 下 CREATE TABLE
```

如果 `git pull` 之後忘記執行 `migrate`，程式碼裡任何用到這張新表的功能，一上線就會直接報錯（找不到表）。

### 合併前，多一步核對（根據這次專案的既有情況加的保險）

正式環境已知會有「私下手動加欄位、migration 沒追蹤到」的情況（`users` 表那 7 個欄位就是活生生的例子）。合併新表 migration 前，先在正式環境唯讀查一次，確認沒有同名表：

```sql
SELECT table_name FROM user_tables WHERE table_name = 'YOUR_NEW_TABLE';
```

### 一條規則

**Migration 只往前加（新表、新欄位），不要在 migration 裡改名或刪除正式環境可能已經有資料的欄位。** 新表是 `CREATE TABLE`，不動既有資料，風險低；改動既有欄位是完全不同等級的風險，需要另外評估。

---

## 九、Docker 環境初始化與安裝

新人或重新建置環境時的標準流程。

### 目錄結構

```
docker-test/
  ├── laravel/       後端（git clone, branch feature/docker-setup）
  ├── work/          前端（git clone, branch feature/docker-setup）
  ├── mes/           前端（git clone, branch feature/docker-setup）
  ├── nginx/         edge nginx（路由 /api /work /mes，比照正式 app.conf）
  └── docker-compose.yml
```

### 初始化步驟

```bash
git clone http://192.168.1.14:3000/jacky/laravel.git
git clone http://192.168.1.14:3000/jacky/work.git
git clone http://192.168.1.14:3000/jacky/mes.git

cp laravel/.env.example laravel/.env.docker
# 編輯 laravel/.env.docker，填入：
#   - WEBAPP_DB_ORACLE_PASSWORD / WEBAPP_DB_APP_PASSWORD：自己取一組本機測試密碼即可，不是機密
#   - DB_TIPTOP_* / DB_HR_* / DB_WIP_* / DB_CONMAS_* / DB_OLD_ERP_*：跟 DBA 或 jacky 要現有連線帳密
#     （這幾組程式碼已確認只有讀取邏輯，沿用現有帳密即可，不需要另外申請唯讀帳號）

docker compose up
```

完成後：

- `http://<host>:8081/api/...` — 後端 API（`webapp` 走本機 Oracle Free 沙盒，`tiptop` 等走正式環境唯讀查詢）
- `http://<host>:8081/work/`、`/mes/` — 前端（build 後的靜態版本，用來驗證整合，不支援 HMR）

`docker-webapp-db` 的 schema 由 `laravel/database/migrations/2026_01_01_*.php` 自動建立，容器啟動時的 entrypoint 會自動執行 `php artisan migrate --database=webapp`，不用手動跑。

### 日常開發模式（HMR，即時熱更新）

```bash
docker compose --profile dev up work-dev mes-dev laravel-app docker-webapp-db
```

- `work` 開發伺服器：`http://<host>:5173`
- `mes` 開發伺服器：`http://<host>:5174`
- 這組不經過 edge-nginx，直接對外開 port，改代碼會即時反映在瀏覽器上

### 不透過 docker、直接在主機跑 `npm run dev`：換環境／換機器記得改 IP

`work/vite.config.js`、`mes/vite.config.js` 的 dev server host 跟 API proxy target 預設值是寫死的 IP（`192.168.1.8`），只在直接在主機跑 `npm run dev`（不透過 docker `--profile dev`）時才會用到——docker 那組因為帶 `VITE_DOCKER=1` 會自動切到 `--host 0.0.0.0`，不受影響。

**換機器或這台機器的區網 IP 變了，兩件事都要做**，只做一半（例如只補了 `work` 沒補 `mes`）會變成其中一個前端連不上：

1. 在 `work/.env.local`、`mes/.env.local`（兩邊都要，`.env.local` 已 gitignore 不進版控）設：
   ```
   VITE_DEV_HOST=<這台機器目前的區網 IP>
   ```
2. 如果後端（`laravel-app`）也是跑在同一台機器上、IP 也跟著變了，兩邊 `.env.local` 還要多加：
   ```
   VITE_API_PROXY_TARGET=http://<後端所在機器目前的 IP>:8080
   ```
   後端如果是固定在另一台機器（IP 沒變），這行可以不用補。

查目前機器 IP：`hostname -I`。

---

## 十、基本指令速查

```bash
# 啟動 / 停止
docker compose up -d              # 背景啟動整合驗證模式
docker compose down               # 全部停掉並移除 network（不影響主機其他服務如 GlitchTip）
docker compose ps                 # 看目前有哪些容器在跑

# 進容器
docker exec -it screw_project-laravel-app-1 bash          # 進後端容器 shell
docker exec -it screw_project-laravel-app-1 php artisan tinker   # 開 REPL 測程式邏輯

# 看 log
docker compose logs -f laravel-app     # 即時看後端 log
docker compose logs -f docker-webapp-db       # 即時看沙盒資料庫 log

# 重新 build（改了 Dockerfile 或新增了 artisan command 之後）
docker compose build laravel-app
docker compose up -d                   # build 完要重新 up 才會用新 image 起容器

# migration 相關（只對本機沙盒 docker-webapp-db 執行，不會動正式環境）
docker exec -it screw_project-laravel-app-1 php artisan migrate --database=webapp
docker exec -it screw_project-laravel-app-1 php artisan migrate:status --database=webapp

# 資源監控
docker stats --no-stream               # 看哪個容器吃最多 CPU/記憶體
```

---

## 十一、簡單排錯

| 現象                                | 原因                                                                                              | 處理                                                                                                                                                                             |
| ----------------------------------- | ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 容器起不來 / 行為怪異               | 各種原因，不確定時先重啟最快                                                                      | `docker compose down` 再 `docker compose up -d`                                                                                                                                  |
| 連不到內網其他機器                  | 懷疑 docker network 網段跟內網衝突                                                                | `ping -c 3 192.168.1.181`（或任何平常連得到的機器），連不到就 `docker compose down`，恢復正常代表確實是這個環境造成的，下次啟動前檢查 `docker-compose.yml` 的 subnet 設定        |
| 主機變慢                            | 懷疑某個容器吃資源                                                                                | `docker stats --no-stream` 看誰吃最多（通常是 `docker-webapp-db`），確認後直接 `docker compose down` 最快                                                                        |
| 懷疑正式環境被影響                  | 跟 docker 環境完全無關的獨立檢查                                                                  | `curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8080/` 和 `https://app.homnreen.com.tw/`，兩者都回 `200` 就是正常                                                     |
| 新加的 artisan command 執行時找不到 | image 沒重新 build，容器裡還是舊程式碼                                                            | `docker compose build laravel-app && docker compose up -d`                                                                                                                       |
| Oracle 批次 insert 報 `ORA-22848`   | 表裡有 CLOB/json 欄位，Oracle 的多列批次 insert 語法不支援 LOB 類型                               | 改成單筆迴圈 insert，不要用 Laravel 的批次 `insert($records)`                                                                                                                    |
| `SELECT *` 意外多出一個 `RN` 欄位   | Oracle 分頁查詢（`chunk()`）底層用 `ROW_NUMBER() OVER (...) AS RN` 實作分頁，不是真正的資料庫欄位 | 正常現象，同步機制用欄位比對會自動濾掉，不用處理                                                                                                                                 |
| 不小心把有問題的東西 merge 進 main  | —                                                                                                 | `git revert <merge-commit-hash>` 再 `git push`。**push/merge 不會自動觸發正式環境部署**，只要沒人手動在 `/usr/share/nginx/laravel` 執行 `git pull`，正式環境不會吃到有問題的版本 |

### 記憶口訣

```
容器出事    → docker compose down（秒解）
懷疑正式環境 → curl 測 8080，跟 Docker 無關，測了就知道
merge 出事  → git revert，push 不會自動部署，不用慌
```

---

## 十二、同步正式環境 `webapp` 資料（可選）

只在需要「貼近正式環境真實資料」做測試時才需要，平常開發不需要每次都同步。

### 前置條件

- 需要正式環境 `webapp` 資料庫的唯讀連線資訊（host/service_name/帳號密碼），建議跟提供帳密的人確認**這組帳號在 Oracle 層級本身只有 SELECT 權限**，不要只靠程式碼自律
- 在 `config/database.php` 新增一組唯讀連線 `webapp_prod` 指向正式環境
- 連線資訊放在 `.env.docker`（已 gitignore，不會進 git）

### 執行

平常在專案根目錄打一行就好（等同下面那行加 `--force`，不會問確認）：

```bash
npm run sync
```

要先看警告再決定、或要帶 `--full` 等參數時，才直接跑：

```bash
docker exec -it screw_project-laravel-app-1 php artisan app:sync-webapp-from-prod
```

`npm run sync` 刻意不含附件同步（`app:sync-uploads-from-prod`）：容器目前連不進正式主機（SSH 金鑰沒設），而且連不上時還是會印「正式環境沒有新的/異動的檔案」，看起來像成功。要同步附件得先設好金鑰再單獨跑。

不加 `--force` 會先跳出確認提示，看過警告文字再決定要不要繼續；要略過確認可以加 `--force`。

預設依 watermark 只抓有異動的列；加 `--full` 改成忽略 watermark、全表比對（首次執行、跑過 `--limit` 或懷疑資料漂移時用），一樣只寫差異、不清表。

webapp 同步完會**自動接著同步 HR_TW**（見第十三節，`--full` 會一併帶過去）。批號、品名在 HR_TW 的 `SFB_FILE`／`IMA_FILE`，以前只跑這支會讓新工單缺批號（2026-11-05 實際踩到：HR_TW 停在 10/06，589 張工單查不到批號）。舊名稱 `app:sync-all-from-prod` 保留，效果相同。

### 這支指令做的事

- 對正式環境 `webapp_prod` 只做唯讀 `SELECT`（`chunk` 分批讀取），不會寫入正式環境
- 跟本機沙盒 `webapp` 連線裡對應的表逐列比對（完整清單見指令的 `SYNC_STRATEGY`）：本機沒有的新增、內容有變的更新、內容相同的不寫、正式環境已刪除的刪掉
- 排班系統的表（部門、職稱、區域、班別、工作標籤、狀況類型、排班範本、每日排班、異常出勤、異動紀錄、顯示順序）2026-11-11 補進同步；`schedule_edit_locks`（誰正在編輯週排班表的暫時鎖）刻意不同步，搬過來只會把本機編輯畫面鎖住
- 沒有 `id` 的關聯表（排班↔標籤、範本↔標籤）每次整表比對：正式有、本機沒有的補上，反過來的刪掉
- **先刪除、再寫入**：本機殘留的舊測試資料若跟正式資料撞唯一鍵（如部門代碼、同人同天排班），先寫會被略過、進度標記又往前推，那筆就永遠補不回來（2026-11-11 首次同步排班表時實際踩到，部門被清空）
- `users` 表密碼一律遮罩成統一的測試密碼雜湊，不搬正式雜湊值
- 只同步本機沙盒 schema 實際存在的欄位（正式環境獨有、本機沒建的欄位會被跳過，目前已知 `users` 表有 7 個這類欄位：`code`／`department_id`／`department_name`／`employee_id`／`job_id`／`job_name`／`updated_by`）

### 「寫入失敗已略過」的排查方式

輸出裡的「另有 N 筆寫入失敗已略過」多半不是同步壞掉，而是本機 schema 的約束比正式環境嚴格，那些列永遠寫不進本機。排查方式：抓一筆正式環境有、本機沒有的列，在交易裡試插入本機看實際的 ORA 錯誤（再 rollback），再用 `webapp_prod` 唯讀查 `user_constraints`／`user_tab_columns` 對照正式環境。

2026-11-05 修過一次（`2026_11_05_000001_align_users_email_and_opt_sort_errors_nullability_with_prod`，dev-only，已登記 `.merge-protect`）：

| 表 | 原本每次略過 | 原因 |
|----|------------|------|
| `users` | 23 筆 | 正式環境 `USERS_EMAIL_UK` 是 **DISABLED**、`email` 可為 NULL，本機是啟用＋NOT NULL。同一人回任會開新工號但沿用舊 email（例：尼可 F1140904／F1150601），本機擋掉後新工號整個查不到 |
| `opt_sort_errors` | 76 筆 | 正式環境 `operation_name`／`work_personal_id`／`inspection_item_code` 可為 NULL，本機是 NOT NULL |

修完重跑同步，這兩張表已無略過。另外已知本機 `users` 還少正式環境的 `status`、`director_id` 兩欄（同步會自動跳過，但 `HrEmployeeSyncTest` 會因此失敗），尚未補。

### 安全機制（已實作）

這支指令用 `GuardsAgainstProdWrite` trait 檢查 `webapp` 連線的 `host` 是不是本機沙盒 `docker-webapp-db`，不是就直接拒絕執行、不會往下跑任何 SQL。就算這支指令被 merge 進 main、正式環境的 `.env` 裡 `webapp` 連線本來就指向正式資料庫，執行時也會被程式碼擋下來，不會清空正式的 works/tasks/schedules/users 等表。

`php artisan migrate --database=webapp`（及 `migrate:fresh`/`refresh`/`rollback`/`reset`）也有同等級防呆，見 `AppServiceProvider::boot()`。

**這段防呆曾經有漏洞，已修復**：舊版邏輯只檢查「這次指令有沒有帶 `--database=webapp` 參數」，沒帶就直接放行——但這批 migration 內部是直接寫死 `Schema::connection('webapp')`，跑最普通、不帶任何參數的 `php artisan migrate` 一樣會對 `webapp` 連線下手，卻能繞過這層檢查。現在已經改成不看命令列參數，只要是 `migrate`/`migrate:fresh`/`migrate:refresh`/`migrate:rollback`/`migrate:reset` 這五個指令中任一個，一律無條件檢查 `webapp` 連線的 host 是不是本機沙盒 `docker-webapp-db`，不是就擋下，正式環境手滑執行才是真的會被擋。

**即使有這層防呆，還是不建議把這支指令合併進 main**——它的存在本身只對「有沙盒環境」的情境有意義，正式環境不需要這支指令，留在開發分支即可，避免徒增正式環境程式碼的維護面積。

## 十三、同步 TipTop 資料到本機 `HR_TW` schema（可選）

用途：把 TipTop 正式系統的 `SFA_FILE`／`SFB_FILE`／`ECI_FILE`／`IMA_FILE` 四張表（唯讀查詢）下載進本機沙盒 Oracle 裡另開的 `HR_TW` schema，讓依賴這幾張表的功能能在本機測試。

**`SFA_FILE` 是 2026-07-24 補上的**：`PrepareController` 在前一天（`af169ce`）的功能開發中新增了對 `HR_TW.SFA_FILE` 的 join，但當時沒有同步把這張表加進本機 `HR_TW` schema 的建表 migration／同步範圍／`webapp` 授權清單，導致 `/api/work/prepare` 直接噴 `ORA-00942: table or view "HR_TW"."SFA_FILE" does not exist`。修復時發現 `SFA_FILE` 正式環境有 70 萬筆以上、`SFB_FILE` 有 36 萬筆，遠比 `ECI_FILE`/`IMA_FILE`（十萬筆內）大很多，若整表同步 `SFA_FILE` 要跑 2 小時以上；改成**只同步本機 `schedules.work_order_id` 實際出現過的工單**（實測約 3,500 個，比全表少 200 倍），大幅縮短同步時間，其餘三張表維持全表同步。

### 執行

```bash
# 平常跑 app:sync-webapp-from-prod 就會順便同步這裡；只想單獨補 HR_TW 時才用：
docker exec -it screw_project-laravel-app-1 php artisan app:sync-hr-tw-from-tiptop
```

不加 `--force` 會先跳出確認提示。

### 這支指令做的事

- 對正式環境 `tiptop` 連線只做唯讀 `SELECT`
- 依主鍵跟本機沙盒 `hr_tw_local` 連線（同一個 `docker-webapp-db` 容器裡的 `HR_TW` schema）對應的四張表比對，只寫差異（新增／更新／內容相同跳過），不清表
- `SFB_FILE`／`IMA_FILE`／`ECI_FILE` 依 TipTop 的最後修改日欄位（`sfbdate`／`imadate`／`ecidate`，只到日）走 watermark，只讀有異動的列，進度記在 `webapp.sync_states`（key 前綴 `hr_tw.`）；`SFA_FILE` 沒有這類欄位，但只同步本機 `schedules` 實際用到的工單，每次整批比對
- `SFA_FILE` 每次會顯示約 9,800 筆「寫入失敗或主鍵重複已略過」，是設計如此：正式環境主鍵是 7 欄組合鍵，本機只鏡射（工單, 工序）兩欄，同一組對到多筆時只留第一筆
- 正式環境已刪除的列只在「整表讀過一次」時才刪（第一次執行、`SFA_FILE` 每次、或加 `--full`），增量模式抓不到刪除；懷疑本機跟正式對不上（例如有 TipTop 批次程式改資料沒更新修改日）時，跑一次 `--full` 校正
- 容器啟動時（`docker/entrypoint.sh`）會自動跑 `app:setup-hr-tw-schema` 建立這個 schema／授權，只碰本機沙盒，不會影響正式環境
- **新增這 4 張表以外的表時**：記得同步補 3 個地方，缺一個都會噴錯或悄悄查不到資料——① 本機 `hr_tw_local` 建表 migration ② 這支指令的 `TABLES` 同步清單（含本機主鍵欄位） ③ `SetupHrTwSchema::grantTablesToWebapp()` 的跨 schema 授權清單（`webapp` 連線沒被授權的話，表跟資料都有了照樣是 `ORA-00942`）

### 安全機制

跟 `sync-webapp-from-prod` 一樣，用 `GuardsAgainstProdWrite` 檢查 `hr_tw_local` 連線的 host 是不是沙盒，不是就拒絕執行。同樣建議留在開發分支，不合併進 main。

---

## 十四、`config/database.php` 帳密改用 `env()` 讀取——真實發生過的事故與修法

這節記錄一次真實發生過的事故，跟怎麼修，之後有類似的「把寫死設定改成讀環境變數」的改動，照這個流程走。

### 事故經過

docker 化的第一支 commit，把 `config/database.php` 六組連線（`conmas`/`webapp`/`tiptop`/`tiptop_test`/`hr`/`wip`，後來又加了 `old_erp`）的 host/port/帳號/密碼全部從寫死改成 `env()` 讀取，而且**沒有給任何 fallback 預設值**。這批改動被 `git pull` 到正式環境後，因為正式環境的 `.env` 從來沒有這些新變數（改用 `env()` 讀取是這批 docker 開發用的新做法，正式環境沒同步補上），`env()` 讀不到值就回傳 `null`，六個連線的 `host` 全部變成 `null`，正式環境瞬間所有 API 都找不到資料。當時用 `git reset --hard` 退回上一個 commit 排除，正式環境才恢復正常。

**根本原因就一句話**：`config/database.php` 會版控、跟著 `git pull` 走；`.env` 不會版控、每個環境自己維護。改了前者的讀取方式，卻沒同步後者的內容，兩邊對不起來。

### 修法：非機密欄位給 fallback，機密欄位不給

```php
'webapp' => [
    'host'          => env('DB_WEBAPP_HOST', '192.168.1.181'),   // 非機密，給預設值
    'port'          => env('DB_WEBAPP_PORT', '1521'),             // 非機密，給預設值
    'service_name'  => env('DB_WEBAPP_SERVICE_NAME', 'topprod'),  // 非機密，給預設值
    'username'      => env('DB_WEBAPP_USERNAME'),                 // 機密，不給預設值
    'password'      => env('DB_WEBAPP_PASSWORD'),                 // 機密，不給預設值
    ...
],
```

預設值填「正式環境目前實際在用的值」。這樣即使 `.env` 完全沒補這批 key，host/port/service_name 也能連到正確的伺服器，只有帳密會是空字串，連線會在認證階段明確失敗（`ORA-01017` 之類清楚的錯誤），不會是「host 是 null，完全連不到、回空資料」這種曖昧到難以排查的狀況。

**帳號密碼故意不給 fallback**：不能把正式環境密碼明碼寫回這個會版控的檔案，這樣做等於撤回「密碼不進版控」這個改動原本想達成的目標。

**曾經考慮過、後來放棄的做法**：在 `AppServiceProvider::boot()` 加一段「機密 env key 沒填就讓應用程式直接啟動失敗」的檢查。放棄的原因是 blast radius 太大——這 7 組連線都有真實程式碼在用，只要其中任何 1 組缺 1 個 key（哪怕是使用頻率最低的功能），就會讓**整個應用程式**開機失敗、所有功能一起斷線，比原本的事故還嚴重。如果之後想做這類檢查，應該做成**部署前的檢查腳本**（比對 `config/database.php` 用到的 `env()` key 跟目標環境 `.env` 是否對齊，部署前跑，跑不過就不給部署），而不是寫進應用程式執行期的邏輯裡，這樣失敗只會擋住部署動作本身，不會讓正在服務流量的正式環境整個掛掉。

### 安全的遷移流程：先建影子連線驗證，再切換

正式環境把既有寫死連線改成 `env()` 讀取時，實際採用、驗證有效的流程：

1. **先確認 `.env` 已經補齊要用到的 key**，值跟現在寫死的值一致（唯讀查 `user_tab_columns`/實際連線測試皆可）
2. **在 `config/database.php` 建立一組同樣設定、但用 `_envtest` 結尾命名的暫時連線**（例如 `webapp_envtest`），改用 `env()` 讀取，**跟原本寫死的連線並存**，不動原本的
3. 對 `_envtest` 連線做唯讀連線測試，逐一確認每組結果（連得上/連不上/什麼錯誤）跟原本寫死值連線測試的結果**完全一致**
4. 確認一致後，才把正式連線名稱換成 `env()` 版本，刪除 `_envtest` 暫時連線
5. 再用正式連線名稱重新測一次，確認切換後行為沒有 regression

這個流程能讓「改讀取方式」跟「驗證新方式沒問題」分開進行，不會有「改完就是正式版本、一有問題就是正式環境出事」的空窗期。

### 已知的既有問題（跟這次改動無關，不要誤判成新出的 bug）

- **`trigger_rotary_part`**：`config/database.php` 裡寫死的密碼實際登入會失敗（`ORA-01017`），這是既有問題，不是這次改動造成的，需要跟 DBA 核對正確密碼
- **`wip`**：TLS 交握失敗（`dh key too small`），是那台 SQL Server 憑證/DH 參數過舊，跟帳密對不對無關，待 IT 部門處理，不要自行降低加密安全等級將就
