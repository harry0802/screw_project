# Docker 開發 → 正式環境部署 安全手冊

適用範圍：`screw_project`（laravel / work / mes），從 docker 沙盒把成果合併回 `main`、部署到正式環境的所有情況。

目錄：

1. 架構：兩邊是什麼關係
2. 資料從哪來
3. 環境初始化
4. 指令速查
5. 簡單排錯
6. 同步正式 `webapp` 資料
7. 同步 TipTop 資料到本機 `HR_TW`
8. docker 開發對部署有沒有額外風險
9. 安全合併／部署檢查清單
10. 新增資料表怎麼部署
11. `config/database.php` 改用 `env()` 的事故與修法
12. 長期方向

---

## 一、架構：兩邊是什麼關係

|               | 正式環境                                      | docker 沙盒                                    |
| ------------- | --------------------------------------------- | ---------------------------------------------- |
| 路徑          | `/usr/share/nginx/laravel`（+ work/mes）      | `~/screw_project`（另外 clone 出來的獨立副本） |
| 執行方式      | nginx 直接服務，PHP 直譯執行，**沒有 docker** | 全部跑在 docker-compose 容器裡，備用 port      |
| 部署方式      | 手動在正式環境目錄 `git pull`（通常是 main）  | 不會自動部署到正式環境，是獨立的驗證環境       |
| CI/CD         | 沒有                                          | 沒有                                           |
| Rollback 機制 | 沒有，出事人工救                              | `docker compose down` 可秒關                   |

**關鍵觀念**：沙盒不是「main 被搬進 docker 跑」，是另外 clone 出來、在 `feature/docker-setup` 分支上開發的獨立副本。沙盒本身**不會**變成正式服務，成果要生效，一樣要走「cherry-pick 進 main → 正式環境手動 `git pull`」。

---

## 二、資料從哪來

- `tiptop`（鼎新 ERP）／`old_erp`／`hr`／`wip`／`conmas`：**不是我們的資料庫**，是別的系統在用的正式資料庫，沙盒也是用唯讀帳號直連正式環境查，資料永遠是當下最新，不用同步。
- `webapp`：**我們自己的資料庫**。沙盒裡是一台獨立的 Oracle Free（`docker-webapp-db`），一開始是空的。
- 正式環境有兩條會把 ERP 資料寫進 `webapp` 的機制，沙盒都沒有在跑：
  - **排程**：`app:hr-employee-to-users`（每 30 分鐘，08:00–16:59），從 `hr` 讀在職員工 upsert 進 `webapp.USERS`
  - **使用者觸發**：`ScheduleRunController::store()`，送出工單時從 `tiptop` 複製製程資料進 `webapp.SCHEDULES`/`tasks`

所以沙盒要有資料，靠的是第六節的同步指令。

---

## 三、環境初始化

新人或重新建置環境時的標準流程（也可以用 `init-dev-env` skill 自動跑）。

### 目錄結構

```
screw_project/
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

- `http://<host>:8081/api/...` — 後端 API（`webapp` 走本機沙盒，`tiptop` 等走正式環境唯讀查詢）
- `http://<host>:8081/work/`、`/mes/` — 前端（build 後的靜態版本，用來驗證整合，不支援 HMR）

容器啟動時 entrypoint 會自動跑 `php artisan migrate --database=webapp` 建好沙盒 schema，也會跑 `app:setup-hr-tw-schema` 建 `HR_TW` schema，不用手動。

### 日常開發模式（HMR，即時熱更新）

```bash
docker compose --profile dev up work-dev mes-dev laravel-app docker-webapp-db
```

- `work` 開發伺服器：`http://<host>:5173`
- `mes` 開發伺服器：`http://<host>:5174`
- 這組不經過 edge-nginx，直接對外開 port，改程式碼會即時反映

### 不透過 docker、直接在主機跑 `npm run dev`：換機器記得改 IP

`work/vite.config.js`、`mes/vite.config.js` 的 dev server host 跟 API proxy 預設是寫死的 `192.168.1.8`，只有直接在主機跑 `npm run dev` 時才會用到（docker 那組帶 `VITE_DOCKER=1`，自動切到 `--host 0.0.0.0`）。

**換機器或 IP 變了，兩件事都要做**，只做一半會變成其中一個前端連不上：

1. `work/.env.local`、`mes/.env.local` 兩邊都設（已 gitignore）：
   ```
   VITE_DEV_HOST=<這台機器目前的區網 IP>
   ```
2. 後端也在同一台、IP 也變了，兩邊再加：
   ```
   VITE_API_PROXY_TARGET=http://<後端所在機器目前的 IP>:8080
   ```

查目前機器 IP：`hostname -I`。

---

## 四、指令速查

```bash
# 啟動 / 停止
docker compose up -d              # 背景啟動整合驗證模式
docker compose down               # 全部停掉並移除 network（不影響主機其他服務如 GlitchTip）
docker compose ps                 # 看目前有哪些容器在跑

# 同步正式資料到沙盒（在專案根目錄跑，見第六節）
npm run sync

# 進容器
docker exec -it screw_project-laravel-app-1 bash                 # 進後端容器 shell
docker exec -it screw_project-laravel-app-1 php artisan tinker   # 開 REPL 測程式邏輯

# 看 log
docker compose logs -f laravel-app        # 即時看後端 log
docker compose logs -f docker-webapp-db   # 即時看沙盒資料庫 log

# 重新 build（改了 Dockerfile 或新增了 artisan command 之後）
docker compose build laravel-app
docker compose up -d                   # build 完要重新 up 才會用新 image 起容器

# migration（只對本機沙盒執行，不會動正式環境）
docker exec -it screw_project-laravel-app-1 php artisan migrate --database=webapp
docker exec -it screw_project-laravel-app-1 php artisan migrate:status --database=webapp

# 資源監控
docker stats --no-stream               # 看哪個容器吃最多 CPU/記憶體
```

---

## 五、簡單排錯

| 現象                                | 原因                                                                                    | 處理                                                                                                                                                       |
| ----------------------------------- | --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 容器起不來 / 行為怪異               | 各種原因，不確定時先重啟最快                                                            | `docker compose down` 再 `docker compose up -d`                                                                                                            |
| 連不到內網其他機器                  | 懷疑 docker network 網段跟內網衝突                                                      | `ping -c 3 192.168.1.181`，連不到就 `docker compose down`，恢復正常代表是這個環境造成的，下次啟動前檢查 `docker-compose.yml` 的 subnet                     |
| 主機變慢                            | 懷疑某個容器吃資源                                                                      | `docker stats --no-stream` 看誰吃最多（通常是 `docker-webapp-db`），確認後 `docker compose down`                                                           |
| 懷疑正式環境被影響                  | 跟 docker 完全無關的獨立檢查                                                            | `curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8080/` 和 `https://app.homnreen.com.tw/`，兩者都回 `200` 就正常                                 |
| 新加的 artisan command 找不到       | image 沒重新 build，容器裡還是舊程式碼                                                  | `docker compose build laravel-app && docker compose up -d`                                                                                                 |
| 打 `app:sync-...` 說找不到指令      | 直接在主機 shell 打 artisan 指令名稱                                                    | 用 `npm run sync`，或 `docker exec screw_project-laravel-app-1 php artisan <指令>`                                                                         |
| Oracle 批次 insert 報 `ORA-22848`   | 表裡有 CLOB/json 欄位，多列批次 insert 不支援 LOB                                       | 改成單筆迴圈 insert，不要用 Laravel 的批次 `insert($records)`                                                                                              |
| `SELECT *` 意外多出一個 `RN` 欄位   | Oracle 分頁（`chunk()`）底層用 `ROW_NUMBER() OVER (...) AS RN`，不是真的欄位            | 正常現象，同步會用欄位比對自動濾掉                                                                                                                         |
| 連 `wip` 報 `dh key too small`      | SQL Server DH 參數太短，被系統加密政策擋下                                              | docker 已內建；仍出現代表 image 沒重 build：`docker compose build laravel-app && docker compose up -d`，見 `laravel/docs/wip-connection-tls-issue.md`     |
| 不小心把有問題的東西 merge 進 main  | —                                                                                       | `git revert <merge-commit-hash>` 再 `git push`。**push 不會自動部署**，只要沒人在 `/usr/share/nginx/laravel` 跑 `git pull`，正式環境不會吃到有問題的版本 |

記憶口訣：

```
容器出事    → docker compose down（秒解）
懷疑正式環境 → curl 測 8080，跟 docker 無關，測了就知道
merge 出事  → git revert，push 不會自動部署，不用慌
```

---

## 六、同步正式 `webapp` 資料

把正式 `webapp` 的資料唯讀撈出來，跟沙盒比對後只寫差異（從不清表），讓測試有貼近真實的資料。

### 執行

平常在專案根目錄打一行就好（不會問確認）：

```bash
npm run sync
```

要先看警告、或要帶參數時才直接跑：

```bash
docker exec -it screw_project-laravel-app-1 php artisan app:sync-webapp-from-prod   # 會先問確認，加 --force 略過
```

- 預設依 watermark 只抓有異動的列；`--full` 忽略 watermark 全表比對（首次執行、跑過 `--limit`、懷疑資料漂移時用），一樣只寫差異
- 同步完會**自動接著同步 HR_TW**（第七節，`--full` 會一併帶過去）。以前只同步 webapp 會讓新工單缺批號（2026-11-05 踩到：HR_TW 停在 10/06，589 張工單查不到批號）
- 舊名稱 `app:sync-all-from-prod` 保留，效果相同
- `npm run sync` **刻意不含附件同步**（`app:sync-uploads-from-prod`）：容器目前連不進正式主機（SSH 金鑰沒設），而且連不上時還是印「正式環境沒有新的/異動的檔案」，看起來像成功。要同步附件得先設好金鑰再單獨跑

### 前置條件

- `.env.docker`（已 gitignore）裡有正式 `webapp` 的唯讀連線資訊，對應 `config/database.php` 的 `webapp_prod` 連線
- 建議跟提供帳密的人確認**這組帳號在 Oracle 層級只有 SELECT 權限**——目前「不會寫正式環境」是靠程式碼沒寫寫入邏輯撐著，資料庫層再擋一次比較保險

### 這支指令做的事

- 對 `webapp_prod` 只 `SELECT`；對沙盒 `webapp` 只寫差異：本機沒有的新增、有變的更新、相同的不寫、正式已刪除的刪掉。同步範圍見指令裡的 `SYNC_STRATEGY`
- **先刪除、再寫入**：本機殘留的舊測試資料若跟正式資料撞唯一鍵（例如部門代碼、同人同天排班），先寫會被略過、watermark 又往前推，那筆就永遠補不回來（2026-11-11 首次同步排班表時踩到，部門被清空）
- 中途失敗頂多部分列還沒更新，重跑一次就補齊，不會有「整表清空、還沒寫回」的空窗
- 排班系統的表 2026-11-11 補進同步；`schedule_edit_locks`（誰正在編輯週排班表的暫時鎖）刻意不同步，搬過來只會把本機編輯畫面鎖住
- 沒有 `id` 的關聯表（排班↔標籤、範本↔標籤）每次整表比對：正式有、本機沒有的補上，反過來的刪掉
- `users.password`、`it_forms.password` 一律遮罩成測試密碼，不搬正式值
- 只同步本機 schema 實際有的欄位：正式環境有些欄位 migration 沒追蹤到（`users` 已知有 `code`／`department_id`／`department_name`／`employee_id`／`job_id`／`job_name`／`updated_by`、`status`、`director_id`），這些會被跳過。測試依賴這些欄位的功能時要注意，不要誤判成程式 bug（`HrEmployeeSyncTest` 就因此失敗）
- 這些表在資料庫層都沒有外鍵約束，寫入順序只是照邏輯依賴排的；也代表正式資料完整性全靠程式自律，資料庫不會擋孤兒資料（既有風險，跟同步無關）

### 「寫入失敗已略過」的排查方式

多半不是同步壞掉，而是本機 schema 的約束比正式環境嚴格，那些列永遠寫不進來。排查：抓一筆正式有、本機沒有的列，在交易裡試插入本機看實際 ORA 錯誤（再 rollback），再用 `webapp_prod` 唯讀查 `user_constraints`／`user_tab_columns` 對照。

2026-11-05 修過一次（`2026_11_05_000001_align_users_email_and_opt_sort_errors_nullability_with_prod`，dev-only，已登記 `.merge-protect`）：

| 表                | 原本每次略過 | 原因                                                                                                                                                       |
| ----------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `users`           | 23 筆        | 正式環境 `USERS_EMAIL_UK` 是 **DISABLED**、`email` 可為 NULL，本機是啟用＋NOT NULL。同一人回任會開新工號但沿用舊 email，本機擋掉後新工號整個查不到        |
| `opt_sort_errors` | 76 筆        | 正式環境 `operation_name`／`work_personal_id`／`inspection_item_code` 可為 NULL，本機是 NOT NULL                                                           |

已知但不影響結果：`nonconformity_form_subs` 每次都會「寫入」約 60 筆，多半是有欄位兩邊型別表示不同、被當成有變動，結果是對的，只是多寫。

### 安全機制

- `GuardsAgainstProdWrite` 會檢查 `webapp` 連線的 host 是不是沙盒 `docker-webapp-db`，不是就直接拒絕，一行 SQL 都不跑。就算被 merge 進 main、在正式環境被執行也會擋下
- `migrate`／`migrate:fresh`／`refresh`／`rollback`／`reset` 在 `AppServiceProvider::boot()` 也有同等級防呆：不看命令列參數，一律檢查 `webapp` 的 host（舊版只看有沒有帶 `--database=webapp`，但 migration 內部寫死 `Schema::connection('webapp')`，不帶參數就能繞過，已修）
- 即使有防呆，**這支指令仍留在 `feature/docker-setup`，不合併進 main**（已登記 `laravel/.merge-protect`），正式環境用不到它

### 新增資料表要同步時

把表名加進 `SyncWebappFromProd` 的 `PRUNE_ORDER`／`INSERT_ORDER`／`SYNC_STRATEGY` 三個清單，缺一個新表就不會被同步。

---

## 七、同步 TipTop 資料到本機 `HR_TW`

把 TipTop 的 `SFA_FILE`／`SFB_FILE`／`ECI_FILE`／`IMA_FILE` 唯讀下載進沙盒裡另開的 `HR_TW` schema，讓用到這幾張表的功能能在本機測。

### 執行

平常 `npm run sync` 就會一起跑。只想單獨補 HR_TW 時：

```bash
docker exec -it screw_project-laravel-app-1 php artisan app:sync-hr-tw-from-tiptop   # 會先問確認，加 --force 略過
```

### 這支指令做的事

- 對 `tiptop` 只 `SELECT`，依主鍵跟沙盒 `hr_tw_local` 連線比對，只寫差異，不清表
- `SFB_FILE`／`IMA_FILE`／`ECI_FILE` 依最後修改日（`sfbdate`／`imadate`／`ecidate`，只到日）走 watermark，進度記在 `webapp.sync_states`（key 前綴 `hr_tw.`）
- `SFA_FILE` 正式有 70 萬筆以上，整表同步要 2 小時；改成**只同步本機 `schedules.work_order_id` 用到的工單**（約 3,500 個），每次整批比對
- `SFA_FILE` 每次顯示約 9,800–10,000 筆「寫入失敗或主鍵重複已略過」是**設計如此**：正式主鍵是 7 欄組合鍵，本機只鏡射（工單, 工序）兩欄，同一組對到多筆時只留第一筆
- 正式已刪除的列只在整表讀過時才刪（第一次、`SFA_FILE` 每次、或 `--full`）；懷疑對不上（例如 TipTop 批次程式改資料沒更新修改日）時跑一次 `--full`

### 安全機制

跟第六節一樣用 `GuardsAgainstProdWrite`，檢查 `hr_tw_local` 的 host 是不是沙盒，不是就拒絕。同樣留在開發分支，不合併進 main。

### 新增這 4 張以外的表時

三個地方都要補，缺一個就會噴錯或悄悄查不到資料：

1. 本機 `hr_tw_local` 建表 migration
2. 這支指令的 `TABLES` 同步清單（含本機主鍵欄位）
3. `SetupHrTwSchema::grantTablesToWebapp()` 的跨 schema 授權清單（沒授權的話表跟資料都有了，照樣 `ORA-00942`）

2026-07-24 就是漏了這三步：`PrepareController` 新增了對 `HR_TW.SFA_FILE` 的 join，`/api/work/prepare` 直接噴 `ORA-00942`。

---

## 八、docker 開發對部署有沒有額外風險

**git push/pull 本身完全沒差別**——git 只搬檔案內容，在容器裡改還是在別處改，commit 出來都一樣。

**真正的風險是「容器裡驗證過 ≠ 正式環境跑起來會一樣」**：

1. **PHP 版本/擴充套件可能不一致**：docker image 版本沒跟正式對齊的話，行為可能不同
2. **檔案權限假設不同**：容器內的使用者/擁有者設定不會自動跟正式一致
3. **nginx 設定不能直接互搬**：docker 的 `edge-nginx` 是為容器網路寫的（反代到容器名稱）。**絕對不能把 docker 的 nginx conf 直接複製到正式環境**，只能當參考，由熟悉正式環境的人手動改
4. **寫死路徑**：正式環境路徑跟容器內路徑不同，程式碼裡寫死路徑會兩邊不一致

**什麼情況風險不會升高**：沙盒專用的東西（`SyncWebappFromProd`、沙盒 migration 等，見 `laravel/.merge-protect`）都不進 main 的話，平常開發推分支、正式環境拉下來，風險跟一直以來的正常開發一樣。風險只發生在「沙盒自己的程式碼要合併回 main」那一刻，這時才需要照第九節走一遍。

---

## 九、安全合併／部署檢查清單

沒有 CI/CD，大部分步驟要人工確認；兩個方向各有腳本把最機械化的部分自動化了，用法見 [`laravel/scripts/README.md`](laravel/scripts/README.md)：

```
origin/main ──(A：開發機器日常，用 safe-merge.sh)──> feature/docker-setup
feature/docker-setup ──(B：無腳本，手動 git cherry-pick)──> main
origin/main ──(C：部署，用 safe-pull.sh)──────────────────> 正式環境
```

**B 刻意不做自動化合併**——`feature/docker-setup` 上有一批沙盒專用工具（`GuardsAgainstProdWrite.php`、沙盒 migration 等，完整清單見 `laravel/.merge-protect`）設計上不該進 main，整支 merge 會一起帶過去；正確做法是 `git cherry-pick` 只挑要上的 commit。決策記錄見 [`laravel/docs/adr/0001-pre-merge-commit-hook-for-dev-only-files.md`](laravel/docs/adr/0001-pre-merge-commit-hook-for-dev-only-files.md)。

### 階段一：合併前，先清掉沙盒裡危險的東西

- [ ] 危險指令（如 `SyncWebappFromProd`）確認有環境守衛，且在 `laravel/.merge-protect` 清單裡
- [ ] `.env.docker`、測試密碼等只給沙盒用的東西確認已 gitignore

### 階段二：合併前，跟正式環境現況核對

- [ ] 在正式環境跑 `git status`（只看不動），確認有哪些未 commit 的修改——`safe-pull.sh` 會自動擋，但手動先看一次仍是好習慣
- [ ] 有未 commit 修改的話，先聯絡改動者確認：commit 留底、可捨棄、還是不能被覆蓋
- [ ] 這次用到的 `env()` key，`safe-pull.sh` 會在 pull 前自動掃全部 `config/*.php` 跟正式 `.env` 比對，缺了直接擋（帳密沒有 fallback，漏補會直接連不上，見第十一節）
- [ ] 有沒有動到 nginx 設定、檔案權限、PHP 擴充套件？有的話標出來，另外人工核對

### 階段三：實際合併

- [ ] **判斷哪些 commit 還沒進 main，一律用內容 diff，不能只看 commit log**：cherry-pick 會產生新 hash，`git log origin/main..feature/docker-setup` 永遠列得出原始 commit，就算內容早進 main 了。對每個候選 commit 改到的檔案跑 `git diff origin/main feature/docker-setup -- <file>`，有差異、且不在 `.merge-protect` 裡的才是候選（2026-08-28 光看 log 誤判 10 個，實際 8 個早進 main）
- [ ] 沙盒完整測過一輪要合併的功能
- [ ] 跑一次真後端 E2E：`mes/` 底下 `npm run test:e2e:real`（work 同理）。這些測試平常沒人跑，畫面一改版就默默壞掉，上線前是唯一固定會跑的時間點。產能檢討那幾支需要沙盒先有假主檔：`docker compose exec -T laravel-app php artisan db:seed --class=CapacityReviewSeeder --force`（重跑不會重複寫入）
- [ ] 開 PR／找人看過 diff
- [ ] 用 `git cherry-pick` 進 main，不是整支 merge
- [ ] 記下正式環境目前的 commit hash（`git log -1`），當退回依據
- [ ] 正式環境跑 `./laravel/scripts/safe-pull.sh main`（取代單純 `git pull`：檢查 working tree 乾淨、核對 env key、強制 `--ff-only`）
- [ ] 有新 migration：先確認跟正式 schema 不衝突，再手動決定要不要跑 `php artisan migrate`——**不要自動跑**（`safe-pull.sh` 刻意不包含這步）。個別 migration 的注意事項見下面清單

### 階段四：拉下來之後

- [ ] 用既有驗證方式（如 curl 基準線）確認正式環境正常
- [ ] 群組翻譯服務上線後，每次部署 Laravel 都要重啟輪詢程式（sudo）：`sudo systemctl restart line-group-translation`，再 `systemctl status line-group-translation` 確認 active (running)
- [ ] 壞了就用階段三記下的 hash `git reset --hard <上一個 commit>` 退回（破壞性操作，退回前再跑一次 `git status`，確認沒有別人在這之後的未 commit 修改）

### 個別 migration 的上線注意事項

上線過的項目確認後可以刪掉。

- [ ] **排班範本離職者轉空位（#145）**：`2026_09_30_000002_add_last_work_date_to_users_table`（`users.last_work_date`，可空 DATE）。上線後跑一次 `php artisan app:hr-employee-to-users` 回填離職日（排程也會補），回填前所有人視為在職，行為與舊版相同
- [ ] **同人同天唯一索引（#146）**：`2026_09_30_000003_add_current_person_day_unique_index_to_daily_schedules_table` 建 `daily_sched_person_day_uq`。**跑之前**先查正式庫有沒有重複，有的話建索引會直接失敗（不自動清資料）：`select user_id, trunc(schedule_date), count(*) from daily_schedules where superseded_at is null and user_id is not null group by user_id, trunc(schedule_date) having count(*) > 1`
- [ ] **撤銷異常出勤登記（#175）**：`2026_10_02_000001_add_deleted_at_to_attendance_exceptions_table`（`attendance_exceptions.deleted_at`）。**mes 與 laravel 要一起上**：舊後端不認 `revoked_situation_ids`，新後端沒跑 migration 則所有異常出勤讀取都會失敗
- [ ] **撤銷登記還原排班（#176）**：`2026_10_02_000002_add_voided_by_exception_id_to_daily_schedules_table`（`daily_schedules.voided_by_exception_id`＋索引）。舊資料不回填：上線前登記的不上班，撤銷時排班不會還原。**mes 與 laravel 要一起上**
- [ ] **問題回報（#374）**：`2026_11_23_000001_create_field_issue_reports_tables`（`field_issue_reports`、`field_issue_files`）。另外三件事要一起做，缺一樣大影片就傳不上去或信寄不出去：
  - 收件人不用設 `.env`（`FIELD_ISSUE_MAIL_TO` 已拿掉，見下方「問題回報 email 收件人」）；影片連結要用內網主機名稱開的話再設 `FIELD_ISSUE_PUBLIC_URL`（沒設用 `APP_URL`）。LINE 相關設定留空
  - PHP：`upload_max_filesize`、`post_max_size` 調到 `200M`（docker 版見 `laravel/docker/php-uploads.ini`，原本 2M／8M）
  - nginx：`client_max_body_size 200m`、`client_body_timeout 300s`（docker 版見 `laravel/docker/nginx.conf`、`nginx/edge.conf`，原本預設 1M）。正式機自己的 nginx（含前面若還有一層反向代理）都要調
  - 上傳目錄 `/usr/share/nginx/app/uploads/work/field-issues/` php-fpm 使用者要能寫（程式會自動建，上層 `uploads/` 要可寫）
- [ ] **問題回報 email 收件人改在 mes 維護頁挑（EIP 員工）**：`2026_11_24_000003_create_field_issue_mail_recipients_table`（`field_issue_mail_recipients`，只存工號）。**上線當下名單是空的，問題回報的信會全部標「未寄出」**：上線後馬上到 mes `/maintain/line` 的「Email 收件人」把人加回去，之後下一筆回報會順手補寄先前未寄出的。email 讀 EIP `USERS.EMAIL`，離職（`LAST_WORK_DATE` 有值）的人自動不寄。正式 `.env` 的 `FIELD_ISSUE_MAIL_TO` 可以刪掉（已不讀）。**mes 與 laravel 要一起上**
- [ ] **問題回報 LINE 預覽圖改第一格（#387）**：沒有 migration，但正式主機要裝 ffmpeg 靜態執行檔（含 ffprobe），之後 LINE 影片壓縮（#389）也用同一支。沒裝也不會壞：預覽圖退回固定圖示、影片照推、回報與 email 照常。正式環境 LINE 沒開的話可以晚點裝
  - 安裝（root，AlmaLinux 8 x86_64；版本與雜湊跟 `laravel/Dockerfile` 一致）：
    ```bash
    curl -fsSL https://johnvansickle.com/ffmpeg/releases/ffmpeg-7.0.2-amd64-static.tar.xz -o /tmp/ffmpeg.tar.xz
    # 網址 404 時改抓 https://johnvansickle.com/ffmpeg/old-releases/ffmpeg-7.0.2-amd64-static.tar.xz
    echo "abda8d77ce8309141f83ab8edf0596834087c52467f6badf376a6a2a4c87cf67  /tmp/ffmpeg.tar.xz" | sha256sum -c -
    mkdir /tmp/ffmpeg && tar -xJf /tmp/ffmpeg.tar.xz -C /tmp/ffmpeg --strip-components=1   # 沒有 xz 先 dnf install -y xz
    install -m 755 /tmp/ffmpeg/ffmpeg /tmp/ffmpeg/ffprobe /usr/local/bin/
    rm -rf /tmp/ffmpeg /tmp/ffmpeg.tar.xz
    sudo -u apache /usr/local/bin/ffmpeg -version && sudo -u apache /usr/local/bin/ffprobe -version   # php-fpm 使用者要跑得動
    ```
  - 設定項：`FIELD_ISSUE_FFMPEG_PATH`、`FIELD_ISSUE_FFPROBE_PATH`（`config/field_issue.php`，預設 `/usr/local/bin/ffmpeg`、`/usr/local/bin/ffprobe`）。照上面裝在 `/usr/local/bin` 就不用設，裝別的地方才在正式 `.env` 填絕對路徑
  - 截圖暫存在系統暫存目錄（`/tmp`），推完就刪
- [ ] **政府行事曆標註：國定假日、補班日、停班停課（#399、#401）**：`2026_11_25_000001_create_government_calendar_marks_table`（`government_calendar_marks`）。**表沒建、或建了沒抓過資料，「每天上班時數」等頁面不會報錯，只是安靜地不顯示節日**（2026-11-25 沙盒就是這樣被發現的）。上線後三件事：
  - 手動跑一次 `php artisan app:sync-government-calendar`，畫面要看到 2018 起每年「N 天有標註」；不跑要等到隔天 04:00 排程才有
  - 確認正式機的 scheduler 有在跑（`php artisan schedule:list` 看得到 `app:sync-government-calendar` 每天 04:00、`app:sync-work-suspensions` 每小時）；沒在跑的話國定假日不會更新、停班停課永遠不會出現
  - 正式主機要能連外到 `data.gov.tw`、`www.dgpa.gov.tw`（辦公日曆表清單與 CSV）和 `alerts.ncdr.nat.gov.tw`（停班停課）。連不到時只寫 log、不刪既有標註
  - **laravel 先上或一起上**：舊後端沒有讀取 API，mes 查不到就當沒有標註，不會壞畫面
- [ ] **群組翻譯（智慧製造小助手，#413～#418，ADR-0028）**：migration `2026_11_26_000001_add_translates_messages_to_field_issue_line_groups`、`2026_11_26_000002_create_group_translation_logs_table`、`2026_11_26_000003_add_translation_languages_to_field_issue_line_groups`、`2026_11_26_000004_create_group_translation_terms_table`。新同步進來的群組預設不翻譯，沒在 mes 維護頁打開就什麼都不會發生。另外是一支常駐的輪詢程式，靠 systemd 跑，**標「sudo」的步驟要在正式機自己執行**：
  - **上線前（找人）**：
    - 請 LM Studio 管理人讓翻譯模型常駐（關閉 JIT 自動卸載）；沒常駐的話第一則要等模型載入（實測 8～50 秒），還會把別人在用的模型擠掉
    - 確認群組裡原有的另一個官方帳號用途，**移除它**後才能把智慧製造小助手拉進去（LINE 一個群組只能有一個官方帳號，拉第二個會馬上被退出）
    - 找印尼、泰國同仁各看 10 句翻譯；沒人能看的語言先不要在群組勾選
  - **設定**：正式 `.env` 補 `GROUP_TRANSLATION_API_URL`（填到 `/v1`，例如 `http://<LM Studio 主機>:1234/v1`）、`GROUP_TRANSLATION_MODEL`；地端不用 `GROUP_TRANSLATION_API_KEY`。LINE token、中繼站網址與密碼沿用問題回報的 LINE 設定。中繼站要先重新部署成有群組翻譯的版本，並照 [`laravel/cloudflare/field-issue-relay/README.md`](laravel/cloudflare/field-issue-relay/README.md)「群組翻譯」一節設好 LINE Console（Use webhook 開、Webhook redelivery 關）
  - **先手動跑一輪（sudo，用 nginx 身分跑，免得產生 root 擁有的 log 檔）**：在 `/usr/share/nginx/laravel` 跑 `sudo -u nginx php artisan app:translate-line-groups --once`，應印出「這一輪拿到 N 則訊息」、沒有錯誤
  - **建立並啟用服務（sudo）**：範本在 `laravel/docs/deploy/line-group-translation.service`（`User=nginx`、`Restart=always`、工作目錄 `/usr/share/nginx/laravel`、log 進 journald，比照 `aps-worker.service`）。先用 `command -v php` 確認 php 路徑跟範本的 `ExecStart` 一樣（不一樣就改複製過去的那份）：
    ```bash
    sudo cp /usr/share/nginx/laravel/docs/deploy/line-group-translation.service /etc/systemd/system/
    sudo systemctl daemon-reload
    sudo systemctl enable --now line-group-translation
    systemctl status line-group-translation          # 要看到 active (running)
    journalctl -u line-group-translation -f          # 即時看輸出；翻譯失敗的原因在 laravel.log
    ```
  - **之後每次部署 Laravel（safe-pull 之後）都要重啟（sudo）**：`sudo systemctl restart line-group-translation`。常駐程式不會自己讀新程式碼，不重啟就一直跑舊版
  - **驗收**：在 mes `/maintain/line` 只打開一個測試群組的翻譯，用 30～50 則真實訊息（含沒有聲調的越南文、機台號碼、「停機」「當機」「叫料」「品檢」）看譯文，有錯的詞補進詞彙表；沒問題再開其他群組
  - 翻譯只用 LINE reply，不吃每月推播額度；地端模型掛掉時翻譯就停，不會改送外部服務
- [ ] **群組翻譯後續（#417、#419 等）**：上面群組翻譯那項之後又加的 migration，跟群組翻譯一起跑：`2026_11_26_000005_create_group_translators_table`（翻譯服務清單）、`2026_11_27_000001_add_content_retention_to_field_issue_line_groups`（每群翻譯內容要不要留）、`2026_11_27_000002_create_group_translation_speakers_table`、`2026_11_27_000003_add_speaker_to_group_translation_logs`（發話人）、`2026_11_27_000004_add_content_deleted_at_to_group_translation_logs`（最近翻譯可刪內容）。**mes 與 laravel 要一起上**
- [ ] **問題回報寄信設定改在 mes 維護（#427）**：`2026_11_27_000005_create_field_issue_mail_settings_table`（`field_issue_mail_settings`）。**mes 與 laravel 要一起上**
  - 上線當下資料庫沒設過，沿用正式 `.env` 的 `MAIL_*`：正式 `.env` 是 `MAIL_MAILER=smtp` 就照舊寄（寄件人會是 EIP 系統需求那組）；不是 smtp 的話，問題回報的信全部標「未寄出」
  - 上線後到 mes `/maintain/line` 的「連線設定 → 寄信」填網管給的寄信主機、帳號、寄件信箱、寄件人名稱（例如「現場問題回報」），按「寄測試信」寄到自己信箱確認；之後下一筆回報會順手補寄先前未寄出的
  - 同一頁「測試中繼站」按一次，確認正式的中繼站網址與密碼正確
  - **正式 `.env` 補 `FIELD_ISSUE_PUBLIC_URL=https://app.homnreen.com.tw`**（先 `grep FIELD_ISSUE_PUBLIC_URL .env` 看有沒有設過，改完 `php artisan config:clear`）。沒設會用 `APP_URL`，正式機目前是 `http://localhost`，信裡的影片連結收件人點不開
- [ ] **問題回報網頁內錄影（#424、#425、#426）**：只有 work 前端，沒有 migration。網頁內錄影（720p、全螢幕、拉近、補光燈）**只在 https 網址才會啟用**，用 http 開會自動退回手機內建相機（照樣能錄，但檔案大很多）。正式網址 `https://app.homnreen.com.tw` 用的是公司自簽憑證（Homnreen Internal CA）：上線前拿一支現場 PDA 開 `https://app.homnreen.com.tw/work/`，看會不會跳憑證警告（會跳就要在 PDA 裝根憑證）；上線後找 1～2 支 PDA 實際錄一次，確認出現的是網頁內的全螢幕錄影畫面，不是手機內建相機
- [ ] **報工選了桶子就一定要填毛重**：只有 work 前端，沒有 migration。選了大／中／小桶，毛重沒填（或填 0）就擋下不能送出，按送出才跳紅字；選「空桶」照舊可以不填。提示已有英、越、印、泰文。上線前跟現場講一聲「選了桶子要連桶一起秤、填毛重」
  - 只有 work 報工畫面會擋，後端和 mes 後台補報工不擋
  - 刻意不擋「毛重比桶子還輕」（樣品可能只有幾隻但有用桶重），這種報工淨重會是負數、讓累計淨重變少；看到負淨重先問現場是不是只秤了樣品
- [ ] **週排班表未看過的異動（#179）**：`2026_10_03_000001_create_schedule_change_tables`（`schedule_changes`、`schedule_change_views`）。**laravel 要先於 mes 上**：舊後端沒有 `schedule-changes` 端點，前端查詢失敗時只是不顯示黃點，但標記看過會一直 404

---

## 十、新增資料表怎麼部署

新增表跟改既有表風險等級不同，分開處理。

### 開發階段（沙盒裡）

1. `php artisan make:migration create_xxx_table` 正常寫 migration
2. 在沙盒跑過，確認建表沒問題
3. 要被同步的話，加進同步指令的清單（第六節最後）

### 部署到正式環境：兩步驟

**`git pull` 只把 migration 檔案搬過去，資料庫不會自動長出新表**（一般 Laravel 流程就是這樣）：

```
git pull                      # 只是把新的 migration 檔案拉下來，資料庫還沒變
php artisan migrate --pretend # 先預覽會執行的 SQL，不會真的跑
php artisan migrate           # 這一步才真的對正式 Oracle 下 CREATE TABLE
```

忘記 `migrate` 的話，用到新表的功能一上線就報錯（找不到表）。

### 合併前多一步核對

正式環境有「私下手動加欄位、migration 沒追蹤到」的前例（`users` 那幾個欄位）。合併新表 migration 前，先唯讀查一次沒有同名表：

```sql
SELECT table_name FROM user_tables WHERE table_name = 'YOUR_NEW_TABLE';
```

### 一條規則

**Migration 只往前加（新表、新欄位），不要在 migration 裡改名或刪除正式環境可能已經有資料的欄位。** 改既有欄位是完全不同等級的風險，要另外評估。

---

## 十一、`config/database.php` 改用 `env()` 的事故與修法

之後有類似「把寫死設定改成讀環境變數」的改動，照這個流程走。

### 事故經過

docker 化的第一支 commit，把 `config/database.php` 六組連線（`conmas`/`webapp`/`tiptop`/`tiptop_test`/`hr`/`wip`，後來又加 `old_erp`）的 host/port/帳密全改成 `env()` 讀取，**沒給 fallback**。`git pull` 到正式環境後，正式 `.env` 沒有這些新變數，`env()` 回傳 `null`，六個連線 host 全變 `null`，所有 API 都查不到資料。當時用 `git reset --hard` 退回才恢復。

**根本原因**：`config/database.php` 跟著版控走，`.env` 每個環境自己維護；改了前者的讀法，沒同步後者的內容。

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

預設值填正式環境目前實際在用的值。`.env` 沒補的話，至少會連到正確主機、在認證階段明確失敗（`ORA-01017`），不會是「host 是 null、回空資料」這種難查的狀況。帳密不給 fallback，因為不能把正式密碼寫回版控。

**放棄的做法**：在 `AppServiceProvider::boot()` 檢查「機密 key 沒填就讓應用程式啟動失敗」。影響範圍太大：任何一組連線缺一個 key，整個應用程式就開不起來，比原事故還嚴重。這類檢查應該放在**部署前的腳本**（現在由 `safe-pull.sh` 負責），失敗只擋部署，不會讓正在服務的正式環境掛掉。

### 安全的切換流程：先建影子連線驗證

1. 先確認 `.env` 已補齊要用的 key，值跟現在寫死的一致
2. 在 `config/database.php` 建一組同設定、`_envtest` 結尾的暫時連線（例如 `webapp_envtest`），改用 `env()`，**跟原本的並存**
3. 對 `_envtest` 做唯讀連線測試，結果要跟原本寫死的連線**完全一致**
4. 一致後才把正式連線換成 `env()` 版，刪掉 `_envtest`
5. 用正式連線名稱再測一次

### 已知的既有問題（不要誤判成新 bug）

- **`trigger_rotary_part`**：寫死的密碼實際登入會失敗（`ORA-01017`），要跟 DBA 核對正確密碼
- **`wip`**：系統預設設定下 TLS 交握失敗（`dh key too small`），因為那台 SQL Server 的 DH 參數太短。客戶端可繞過：用 `OPENSSL_CONF` 套一份排除 DHE、安全等級仍為 2 的設定（`laravel/docker/wip-openssl.cnf`）。docker 的 laravel image 已固定帶上，正式機還沒設。做法與注意事項見 [`laravel/docs/wip-connection-tls-issue.md`](laravel/docs/wip-connection-tls-issue.md)。不要用 `update-crypto-policies --set LEGACY` 降低整台機器的加密等級；伺服器端仍待 IT 修

---

## 十二、長期方向（不急）

要徹底解決「docker 環境跟正式環境不一致」，長期可以把正式環境也容器化，這樣沙盒測過的就是正式會跑的。規模大很多，現階段先靠本手冊的人工核對控制風險。
