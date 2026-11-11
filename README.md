# docker-test — 獨立開發環境

前端（`work`/`mes`）+ 後端（`laravel`）+ nginx 的完整開發/驗證環境，跑在 Docker 裡，跟正式環境（`/usr/share/nginx/laravel`、`app.homnreen.com.tw`）完全分開，不會互相影響。

## 目錄結構

```
docker-test/
  ├── laravel/       後端（git clone, branch feature/docker-setup）
  ├── work/          前端（git clone, branch feature/docker-setup）
  ├── mes/           前端（git clone, branch feature/docker-setup）
  ├── nginx/         edge nginx（路由 /api /work /mes，比照正式 app.conf）
  └── docker-compose.yml
```

## 新人上手（4 步驟）

```bash
# 0. 先拿這個 scaffold repo 本身（docker-compose.yml / nginx / 文件）
git clone https://github.com/harry0802/screw_project.git docker-test
cd docker-test

# 1. 三個應用程式各自獨立 clone 進對應資料夾
git clone http://192.168.1.14:3000/jacky/laravel.git
git clone http://192.168.1.14:3000/jacky/work.git
git clone http://192.168.1.14:3000/jacky/mes.git

# 2. 本機沙盒密碼（不是機密，自己取一組即可）
cp .env.example .env

cp laravel/.env.example laravel/.env.docker
# 編輯 laravel/.env.docker，填入：
#   - WEBAPP_DB_ORACLE_PASSWORD / WEBAPP_DB_APP_PASSWORD：自己取一組本機測試密碼即可，不是機密
#   - DB_TIPTOP_* / DB_HR_* / DB_WIP_* / DB_CONMAS_* / DB_OLD_ERP_*：跟 DBA 或 jacky 要現有連線帳密
#     （這幾組程式碼已確認只有讀取邏輯，沿用現有帳密即可，不需要另外申請唯讀帳號）

# 3. 啟動
docker compose up
```

完成後：

- `http://<host>:8081/api/...` — 後端 API（`webapp` 走本機 Oracle Free 沙盒，`tiptop` 等走正式環境唯讀查詢）
- `http://<host>:8081/work/`、`/mes/` — 前端（build 後的靜態版本，用來驗證整合，不支援 HMR）

## 日常開發模式（HMR，即時熱更新）

```bash
docker compose --profile dev up work-dev mes-dev laravel-app docker-webapp-db
```

- `work` 開發伺服器：`http://<host>:5183`（5173 被佔用，改用 5183，詳見 `docker-compose.yml`／`work/vite.config.js`）
- `mes` 開發伺服器：`http://<host>:5174`
- 這組不經過 edge-nginx，直接對外開 port，改代碼會即時反映在瀏覽器上

## DB 連線策略

| 連線                                                      | 怎麼處理                                                    | 為什麼                                                                                                |
| --------------------------------------------------------- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `webapp`                                                  | 本機 `docker-webapp-db` 容器（Oracle Free），完全獨立的沙盒 | 程式碼證實有真實寫入（`works`/`tasks` 等 20+ 張表），不能連正式環境                                   |
| `tiptop`／`tiptop_test`／`hr`／`wip`／`conmas`／`old_erp` | 沿用正式環境現有帳密                                        | 程式碼證實這些連線的 controller 完全沒有寫入路徑（`store`/`update`/`destroy` 都是空殼），唯讀使用安全 |

`docker-webapp-db` 的 schema 由 `laravel/database/migrations/2026_01_01_*.php`（19 個檔案）自動建立，容器啟動時的 entrypoint 會自動執行 `php artisan migrate --database=webapp`。

## 開發完畢後，怎麼發佈到正式環境

**這個 Docker 環境本身不會被部署**，它只是驗證用的沙盒。正式環境目前是裸機部署（nginx + php-fpm 直接讀 `/usr/share/nginx/laravel`），沒有 CI/CD，流程如下：

```
在這裡改代碼、驗證
        │  git add / commit / push（feature/docker-setup 或新分支）
        ▼
   開 PR，merge 進 main
        │  （尤其牽涉 config/database.php 這類連線設定的改動，務必讓 jacky review）
        ▼
   到正式環境 /usr/share/nginx/laravel 執行 git pull   ← 這才是真正的部署動作
```

**merge 前務必確認以下事項**：

1. `.env.docker` 不會被 commit（已被 `.gitignore` 擋著）
2. **不要**在正式環境執行 `php artisan migrate --database=webapp`——正式的 `webapp` schema 早就存在，migration 檔案只給本機沙盒用（`AppServiceProvider` 有防呆會擋下，但不要靠它，該做的核對還是要做）
3. 如果這次改動包含 `config/database.php` 的 `env()` 參數化，**正式環境的 `.env`（不是 `.env.docker`）要跟著補上對應變數**，而且要填正式帳密，不是本機測試值。`host`/`port`/`service_name` 這幾個非機密欄位現在有 fallback 預設值頂著，漏補不會斷線；但帳號密碼沒有 fallback，漏補一樣會直接連不上——**這正是這批 docker 化改動曾經真實發生過的一次事故**，詳細經過跟安全遷移流程見 `DEPLOY-SAFETY-HANDBOOK.md` 第十一節

## 邊界

- 全程不修改 `/usr/share/nginx/laravel`（正式目錄）
- 不使用 8080/443/80（正式 port）
- 不對 Docker daemon 做全域操作（`restart`、`system prune` 會牽連到主機上共用的 GlitchTip 容器）

## 緊急應變方案

### 第一層：立即停掉所有容器（最快、最簡單）

```bash
cd ~/docker-test
docker compose down
```

幾秒內停掉並移除 `docker-webapp-db`/`laravel-app`/`edge-nginx`/`work-dev`/`mes-dev` 與對應的 Docker network，不影響 GlitchTip 或主機上其他既有服務。

### 第二層：懷疑網段衝突（連不到內網其他機器）

```bash
ping -c 3 192.168.1.181   # 或任何平常連得到的內網機器
```

連不到就先 `docker compose down`，恢復正常代表確實是這個環境造成的，下次啟動前要重新檢查 `docker-compose.yml` 裡的 subnet 設定。

### 第三層：懷疑主機資源被吃光（變慢）

```bash
docker stats --no-stream   # 看哪個容器吃最多 CPU/記憶體（通常是 docker-webapp-db）
```

確認後直接 `docker compose down` 全部停掉最快，不用一個一個關。

### 第四層：確認正式環境本身有沒有事（跟 Docker 完全獨立的檢查）

```bash
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8080/
curl -s -o /dev/null -w "%{http_code}\n" https://app.homnreen.com.tw/
```

兩者都回 `200` 就是正常，這步跟 Docker 環境有沒有在跑無關，純粹是心理確認用。

### 第五層：不小心把有問題的東西 merge 進 main

```bash
git revert <merge-commit-hash>
git push
```

**重點**：push/merge 不會自動觸發正式環境部署，只要沒有人手動去 `/usr/share/nginx/laravel` 執行 `git pull`，正式環境不會吃到有問題的版本。若已經有人 pull 過，才需要在正式目錄上也 `git pull`（拉到 revert 後的版本）或 `git reset --hard <上一個好的 commit>`。

### 記憶口訣

```
容器出事    → docker compose down（秒解）
懷疑正式環境 → curl 測 8080，跟 Docker 無關，測了就知道
merge 出事  → git revert，push 不會自動部署，不用慌
```
