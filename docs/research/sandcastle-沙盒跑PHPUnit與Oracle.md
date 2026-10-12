# sandcastle 沙盒跑 PHPUnit 與 Oracle — 方案 A 可行性查證

查證日期：2026-10-12。方法全程唯讀：
- sandcastle：讀本機安裝的 `node_modules/@ai-hero/sandcastle`（**v0.12.0**，`package.json:3`；`npm view` 確認 0.12.0 是 npm 上的最新版）的 `.d.ts`、打包後的 `dist/*.js` 與 README。
- repo：讀 `laravel/composer.json`、`composer.lock`、`phpunit.xml`、`config/database.php`、`AppServiceProvider.php`、`docker/entrypoint.sh`、`docker-compose.yml`。
- 執行中的 docker-dev：只下 `docker logs`／`docker inspect`／`docker stats --no-stream`／`docker exec ... ls|grep|php -m` 這類唯讀指令，沒有啟動、停止或刪除任何容器。
- 外部：sury 官方 README 和 `Packages.gz` 索引、pecl.php.net、Oracle Instant Client 下載頁（另外下載 SDK zip 讀授權檔，並量測 zip 解壓後的大小）、gvenzl README 和 ImageDetails、Docker Hub tag API、getcomposer.org、PHPUnit／Laravel 的 GitHub 原始碼。

標「推測」的是沒能直接驗證的推論；標「未驗證」的是草案裡還沒實際跑過的部分。

---

## 1. 結論摘要

**方案 A 可行，而且 sandcastle 原生就支援所需的接點，不需要繞路。**

推薦做法：
1. **在 `main.mts` 裡、`run()` 之前**用 `docker` CLI 建一個專用網路（固定 subnet，例如 `10.10.5.0/24`），再起一顆臨時 Oracle：`gvenzl/oracle-free:23-slim-faststart`，不掛 volume，加上 `--network-alias docker-webapp-db`。輪詢 healthcheck 直到 healthy，接著跑 `run()`，最後在 `finally` 裡 `docker rm -f -v` 並刪掉網路。sandcastle **沒有**收工 hook，也**沒有** sidecar 機制，所以容器的生命週期只能由 `main.mts` 自己管。
2. `docker({ network, groups: [48], env: {...} })`：`network` 是原生選項。`groups: [48]` 是為了讓 agent 寫得進 `storage/`、`bootstrap/cache`（目前擁有者是 apache 48:48 775）。`env` 用來注入**每次隨機產生**的 DB 帳密，並把所有非沙盒的 DB host 蓋成無效值。
3. 沙盒映像檔加裝 **PHP 8.4（sury）+ Instant Client 19.32 zip + oci8-3.4.0 + composer:2**。**Debian 12 內建的 PHP 8.2 不夠用**：`composer.lock` 裡有套件要求 PHP ≥ 8.4.1。
4. 用 `hooks.sandbox.onSandboxReady` 跑**單一條串接指令**：`composer install` → `app:setup-hr-tw-schema` → `migrate --database=webapp` → `app:setup-hr-tw-schema --after-migrate`，跟 `laravel/docker/entrypoint.sh` 的順序一致。

關鍵風險（依嚴重度排序）：
- **R1 正式機帳密外洩面變大**：`head` 策略是直接 bind-mount 主機的 repo 目錄，所以 agent 本來就讀得到 `laravel/.env`（裡面有 TIPTOP、HR、WIP 等正式連線帳密）。一旦裝了 PHP + oci8，agent 就**真的能用這些帳密連正式 Oracle**（沙盒有對外 NAT）。必須在 `docker({ env })` 把這些 host 蓋成無效值（§6.2）。
- **R2 log 權限再踩一次 500 bug**：agent 以 uid 1000 建立 `storage/logs/laravel-*.log` 之後，docker-dev 的 php-fpm（apache）就沒辦法 chmod 這個檔，跟 `docs/research/排班編輯鎖-取鎖回500根因.md` 是同一個根因。沙盒裡一律設 `LOG_CHANNEL=null`。
- **R3 預設 DB 連線跟 docker-dev 不一致**：docker-dev 容器的環境變數 `DB_CONNECTION=webapp` 會蓋掉 phpunit.xml 的 sqlite（§2.6）。沙盒要對齊就也要設 `DB_CONNECTION=webapp`，否則會出現「docker-dev 會過、沙盒不會過」的落差。
- **R4 每次迭代都會重建沙盒並重跑 hook**（`maxIterations` 預設 30），所以 hook 必須是冪等的。Oracle 起在 `run()` 外面，跨迭代會一直存活。
- 粗估成本：映像檔多約 **+0.4 GB**（basic 版 Instant Client）；Oracle 執行時約佔 **2.4 GB RAM**（Free 版本身上限 2 GB）；開工前多約 **1–3 分鐘**（推測，§6.3）。

---

## 2. 各問題的發現

### Q1. sandcastle `docker()` 支援哪些選項

`DockerOptions` 定義在 `node_modules/@ai-hero/sandcastle/dist/sandboxes/docker.d.ts:14-100`：

| 需求 | 支援？ | 來源 |
|---|---|---|
| 指定 docker network | **支援**，`network?: string \| string[]` → 轉成 `--network <n>`（可多個） | `docker.d.ts:47-55`；實作在 `dist/chunk-CP3TYXZA.js:82-83,102` |
| 環境變數注入 | **支援**，`env?: Record<string,string>`，會跟 `.sandcastle/.env` resolver、agent env 合併；provider env 優先，agent env 和 sandbox env 的 key 不可重疊 | `docker.d.ts:46`；README `:1000-1022`；實作是 `-e K=V`（`chunk-CP3TYXZA.js:71-74`） |
| 額外 mount | **支援**，`mounts?: MountConfig[]`（`hostPath` 不存在會直接失敗） | `docker.d.ts:38-44`；README `:143-148` |
| 附加群組 | **支援**，`groups?: (string\|number)[]` → `--group-add` | `docker.d.ts:57-68`；`chunk-CP3TYXZA.js:84-87` |
| 其他 | `imageName`、`containerUid/Gid`、`selinuxLabel`、`devices`、`cpus`、`maxOutputTailChars` | `docker.d.ts:16-100` |
| **任意 `docker run` 參數** | **不支援**。`docker run` 的參數是寫死組出來的：`-d --name -e -v -w --user --network --group-add --device --cpus image`，沒有 passthrough | `chunk-CP3TYXZA.js:93-106` |
| **network alias／記憶體上限** | 不支援（因為沒有 passthrough） | 同上 |
| **開工前 hook** | **支援**，`run({ hooks })`：`host.onWorktreeReady`（依序執行）、`host.onSandboxReady`、`sandbox.onSandboxReady`（後兩者**同時並行**） | `dist/index.d.ts:274-292`；README `:1355-1385`；並行邏輯在 `dist/chunk-VOG34SRF.js:26003-26004`（`Effect.all(..., { concurrency: "unbounded" })`） |
| **收工後 hook** | **不支援**，`SandboxHooks` 只有上面三種 | `index.d.ts:274-292` |
| **sidecar 容器** | **不支援**，只會起一個 `sandcastle-<uuid>` 容器 | `chunk-CP3TYXZA.js:128,148-166` |

幾個實作細節會直接影響設計：
- **hook 預設逾時 60 秒**（`chunk-VOG34SRF.js:25814`，`HOOK_TIMEOUT_MS = 6e4`），composer install 加 migrate 一定要設 `timeoutMs`。
- **同一個 hook 點裡的多條指令是並行的**（README `:1384`）。有先後依賴的步驟必須用 `&&` 串成一條指令。
- **每次迭代都會新建沙盒、重跑 onSandboxReady**：`orchestrate()` 在 `for (let i = 1; i <= iterations; i++)` 迴圈裡呼叫 `factory.withSandbox(...)`（`dist/index.js:362-375`）。所以 hook 每次迭代都會跑，Oracle 起在 `run()` 外面才能跨迭代共用。
- `sudo: true` 只是在指令前面加 `sudo `（`chunk-CP3TYXZA.js:209`），映像檔裡沒有 sudo 就不能用。所以要用 root 的步驟一律放進 Dockerfile。
- 目前的 branch 策略是預設的 `head`，也就是「直接寫主機的工作目錄，沒有 worktree」（README `:552`）。這表示沙盒裡的 `laravel/` 就是主機上那份獨立 git repo，`laravel/vendor`、`storage/`、`bootstrap/cache` **跟 docker-dev 共用**。

**結論**：network 原生支援，不需要 `docker network connect` 之類的替代做法。network alias 沒辦法加在沙盒容器上，但也不需要：alias 是加在 **Oracle 容器**上的，Oracle 是我們自己用 `docker run` 起的。

### Q2. PHP 8.4 在 node:22-bookworm 上怎麼裝

- **Debian 12 內建的 PHP 是 8.2**（packages.debian.org/bookworm/php：`2:8.2+93`）。
- **8.2 不夠用**，`composer.lock` 有兩個套件要求 8.4：
  - `symfony/options-resolver v8.1.0` 要求 `"php": ">=8.4.1"`（`laravel/composer.lock:4914`）
  - `symfony/type-info v8.0.9` 要求 `"php": ">=8.4"`（`laravel/composer.lock:6400`）
  - 另外還有一個**上限**：`nette/schema v1.3.2` 要求 `"php": "8.1 - 8.4"`（`laravel/composer.lock:2438`），所以**也不能用 8.5**。
  - 就算硬加 `--ignore-platform-req=php`，執行時還是會被 `vendor/composer/platform_check.php` 擋下，或者遇到 8.4 才有的語法（推測），不值得硬幹。
- docker-dev 實際跑的是 **PHP 8.4.26**（`docker exec ... php -v`），sury bookworm 目前也是 `8.4.26-1+0~20260925...`（從 `Packages.gz` 查到），兩邊對得上。
- sury 官方安裝步驟（https://packages.sury.org/php/README.txt）：
  ```
  curl -sSLo /tmp/debsuryorg-archive-keyring.deb https://packages.sury.org/debsuryorg-archive-keyring.deb
  dpkg -i /tmp/debsuryorg-archive-keyring.deb
  echo "deb [signed-by=/usr/share/keyrings/debsuryorg-archive-keyring.gpg] https://packages.sury.org/php/ $(lsb_release -sc) main" > /etc/apt/sources.list.d/php.list
  apt-get update
  ```
  sury 是 Debian PHP 維護者 Ondřej Surý 個人經營的套件庫，不是 Debian 官方源。
- **陷阱 1**：`php8.4` 這個 metapackage 的 `Depends: libapache2-mod-php8.4 | php8.4-fpm | php8.4-cgi`（sury `Packages.gz`）會順便把 apache 裝進來。要直接裝 `php8.4-cli`。
- **陷阱 2**：sury 的無版本號 metapackage `php-cli` 目前指向 8.4，但 sury 也已經有 `php8.5-cli 8.5.11` 了，哪天預設切到 8.5 就會撞到 nette/schema 的上限。**一律寫死 `php8.4-*`**。
- extension 需求對照（從 `composer.lock` 的 `require.ext-*` 彙整）：

| 需要的 ext | Debian 套件 |
|---|---|
| ctype, fileinfo, iconv, pdo, phar, tokenizer | `php8.4-common`（Provides 列表裡都有） |
| json, pcre, hash, filter, openssl, session | 內建於 `php8.4-cli`／核心（`php8.4-cli` Provides `php-json`；其他是 PHP 核心編譯時就內建，推測與 Debian 一致） |
| dom, libxml, xml, xmlwriter（phpunit、pint） | `php8.4-xml` |
| mbstring | `php8.4-mbstring` |
| curl（sentry） | `php8.4-curl` |
| oci8, pdo（yajra） | pecl 自己編（Q3） |
| sqlite（phpunit.xml 預設連線） | `php8.4-sqlite3`（Provides `php8.4-pdo-sqlite`） |
| 編 oci8 需要 | `php8.4-dev`、`php-pear` |

  laravel/Dockerfile 另外裝了 bcmath、gd、intl、zip、opcache、pgsql、sqlsrv（`laravel/Dockerfile:9-11,20`）。搜過 `app/ config/ tests/ database/ routes/`，沒有用到 `NumberFormatter`、`ZipArchive`、`bc*()`、`imagecreate`；測試也沒碰 sqlsrv 連線。所以沙盒**不裝 sqlsrv／gd／pgsql**，intl／bcmath／zip 很便宜，順手裝上。

### Q3. Oracle Instant Client 與 oci8

- **版本對齊**：laravel/Dockerfile 用的是 IC **19.10 RPM**（`laravel/Dockerfile:24-30`），走 yum.oracle.com（OL8 RPM，目前仍然可以下載，HTTP 200）。但 Oracle 下載頁的 **19.x 只剩 19.32 的 ZIP**，19.10 的 ZIP URL 回 **404**（2026-10-12 用 `curl -I` 實測）。Debian 上最乾淨的做法是用 ZIP，所以**用 19.32**：同一個大版本、只差 RU 修補。docker-dev 已經證明 19.x client 對 23-slim server 能正常連線（`docker-compose.yml` + `laravel/Dockerfile`）。
- 下載網址與 SHA256（來源：https://www.oracle.com/database/technologies/instant-client/linux-x86-64-downloads.html ，「Version 19.32.0.0.0 (Requires glibc 2.14)」）：
  - Basic：`https://download.oracle.com/otn_software/linux/instantclient/1932000/instantclient-basic-linux.x64-19.32.0.0.0dbru.zip`，89,197,725 bytes，SHA256 `1749ca1eb5f75b038f2b7ce0abc42eb4575928159259fc4fc851c54a8ca7b002`（本機下載後 sha256sum 相符）
  - Basic Light：`.../1932000/instantclient-basiclite-linux.x64-19.32.0.0.0dbru.zip`，SHA256 `16947fc0fa55b861903aad6f9d2ddee7b4fedaf789a175ee36b46b82ec64fcbd`（只有英文錯誤訊息，字集只支援 Unicode／ASCII／西歐，**包含 AL32UTF8**）
  - SDK：`.../1932000/instantclient-sdk-linux.x64-19.32.0.0.0dbru.zip`，SHA256 `1698b3be6dde8b7e90501a62122cb9c160c712eb709deb7129d915a504b76158`（相符）
  - 另外也有 23.26.3（Requires glibc 2.28，bookworm 是 2.36，可以用），不過為了對齊正式機還是選 19。
- **解壓後大小**（用 python zipfile 量測）：basic 277.8 MB、basiclite 153.9 MB、sdk 3.5 MB。
- **安裝方式**（下載頁「Installation of ZIP files」）：解壓到單一目錄，例如 `/opt/oracle/instantclient_19_x`。**18.3 之後 zip 已經內含 `libclntsh.so` symlink**（zip 清單裡確實有 `instantclient_19_32/libclntsh.so`），不用自己建連結。另外要「Install the operating system libaio package. This is called libaio1 on some Linux distributions」，然後用 `ldconfig` 寫入 `/etc/ld.so.conf.d/oracle-instantclient.conf`，或改設 `LD_LIBRARY_PATH`。
- **libaio**：Debian 12 的套件名稱是 **`libaio1`**（0.3.113-4，packages.debian.org/bookworm/libaio1）。`libaio1t64` 是 Debian 13／Ubuntu 24.04 改的名字，bookworm 用不到。
- **授權**：zip 內附的 `SDK_LICENSE`（19.32）開頭寫的是 **「Oracle Free Use Terms and Conditions」**；23.26 改成「Oracle Free Distribution, Hosting, and Use Terms and Conditions」。下載頁說 RPM 可以「without click-through」從 yum.oracle.com 取得。ZIP 從 download.oracle.com 直連就能下載（本次實測 200，不需要登入）。摘要：免費使用、可以在內部開發／測試環境使用。轉散布時要附上授權檔，條款以 zip 內附檔案為準（https://www.oracle.com/downloads/licenses/oracle-free-license.html ）。**注意**：我們只是 build 本機映像檔，沒有對外散布。
- **oci8 版本**（https://pecl.php.net/package/oci8 ）：
  - 3.4.1（2025-12-23，PHP ≥ 8.2.0）、3.4.0（2024-07-24，PHP ≥ 8.1.0）、3.3.0（2023-04-20）、3.2.1（PHP 8.1 用）
  - 套件描述：「Use 'pecl install oci8' to install for PHP 8.2, PHP 8.3, PHP 8.4 and PHP 8.5」；「can be linked with Oracle Client libraries from Oracle Database 11.2 or later」
  - **建議沿用 `oci8-3.4.0`**，跟 `laravel/Dockerfile:33` 一致，PHP 8.4 可以用。安裝方式也一樣：`printf 'instantclient,<路徑>\n' | pecl install oci8-3.4.0`。
- 編譯工具：node:22-bookworm 是 `FROM buildpack-deps:bookworm`（docker-node `22/bookworm/Dockerfile:1`），而 buildpack-deps:bookworm 已經內含 `make`、`unzip`、`autoconf`、`libtool`、`gcc`（docker-library/buildpack-deps `debian/bookworm/Dockerfile:13,43,48,50`），所以不用另外裝 build-essential。

### Q4. composer 安裝

- 官方 docker 映像檔文件建議「create your own build image」，並示範 `COPY --from=composer /usr/bin/composer /usr/bin/composer`（docker-library/docs `composer/content.md:96-104`）。**laravel/Dockerfile:41 已經是 `COPY --from=composer:2 ...`，照抄就能對齊。** Docker Hub 上 `composer:2` 目前是 2.10.x。`composer.lock` 的 `plugin-api-version` 是 2.9.0，2.10 可以相容（推測，composer 的 plugin API 是向下相容的）。
- 另一種做法：getcomposer.org 的 installer 搭配 SHA-384 驗證。官方明講 hash「will change with every version of the installer」，要寫進腳本的話，請改用 programmatic install：從 `https://composer.github.io/installer.sig` 取得預期 hash 再比對（composer/composer `doc/faqs/how-to-install-composer-programmatically.md`）。用 `COPY --from` 比較簡單，也不怕 hash 變動。

### Q5. gvenzl/oracle-free:23-slim 臨時容器

- **用完即丟**：README `:62`：「Run a new database container (data is removed when the container is removed, but kept throughout container restarts)」，也就是不掛 volume 就好。`docker image inspect gvenzl/oracle-free:23-slim` 的 `Config.Volumes` 是 `null`，所以**不會自動產生匿名 volume**，`docker rm -f -v` 就會清乾淨。
- **tmpfs**：README 和 ImageDetails 都沒提。推測不適合：
  - (a) faststart 版的資料檔已經放在映像檔的 oradata 裡，再掛 tmpfs 會把它們蓋掉。
  - (b) slim 版首次啟動會把 `FREE.7z`（239 MB）解壓到 `/opt/oracle/oradata`（容器內 `container-entrypoint.sh:134-141`），解壓後大約要好幾 GB 的 RAM（docker-dev 的 oradata 實測 5.0 GB，裡面含開發資料）。
  - 結論：用容器的可寫層就好，不用 tmpfs。
- **slim 與 faststart**：README `:110`：faststart 是「already expanded and ready-to-go database inside the image ... Best for (automated) test scenarios where ... many containers are started and torn down with no need for persistence」。Docker Hub 的 amd64 壓縮大小：`23-slim` 848 MB、`23-slim-faststart` 1,319 MB（tag API，2026-08-30 更新）。**每次開工都要起一顆，選 faststart 比較合適**；代價是要多 pull 一次映像檔，硬碟多佔約 0.5 GB（壓縮後的大小）。
- **APP_USER**：README `:129-131`：「create a new database schema user ... in the default `FREEPDB1` pluggable database ... requires `APP_USER_PASSWORD`」。只在首次初始化時生效（README：「These variables will only be considered during the database initialization」）。臨時容器每次都是首次初始化，正好符合。HR_TW 不靠 `APP_USER`，改用 repo 自己的 `app:setup-hr-tw-schema`（以 system 身分 `CREATE USER HR_TW`，`app/Console/Commands/SetupHrTwSchema.php`），流程跟 entrypoint.sh 一樣。
- **健康檢查**：映像檔內建 `healthcheck.sh`。回傳 0 代表就緒；2、3、4、5 分別代表容器還在啟動、PDB 建立中、setup script 執行中、startup script 執行中（容器內 `/opt/oracle/healthcheck.sh` 的檔頭註解）。README 的 GitHub Actions 範例：`--health-cmd healthcheck.sh --health-interval 10s --health-timeout 5s --health-retries 10`（README `:176-182`）。docker-compose.yml 現在的設定是 interval 10s、retries 20（`docker-compose.yml:12-16`）。
- **啟動時間**：README 沒有給數字。docker-dev 這顆（已經初始化過，有 volume）的實測：`CONTAINER: starting up...` 03:37:03 → `DATABASE IS READY TO USE!` 03:37:34，**約 31 秒**（`docker logs -t`）。首次初始化還要再加上解壓（faststart 不用）和建立 APP_USER 的時間。推測 faststart 約 40–60 秒、slim 約 60–120 秒。
- **記憶體**：Oracle 官方的 Free 版限制是「The maximum amount of RAM for Oracle AI Database Free cannot exceed 2 GB」，使用者資料上限 12 GB（https://docs.oracle.com/en/database/oracle/oracle-database/26/xeinw/licensing-restrictions.html ）。docker-dev 這顆實測 **2.44 GiB**（`docker stats --no-stream`）。補充：`23-slim` 這個 tag 現在實際上是 26ai（容器內的路徑是 `/opt/oracle/product/26ai/dbhomeFree`）。
- **注意**：本機的 `gvenzl/oracle-free:23-slim` 是 2026-05-30 build 的，Docker Hub 上已經更新到 08-30。docker-dev 和沙盒如果 pull 的時間不同，可能會拿到不同的 build。

### Q6. 粗估成本

| 項目 | 估計 | 依據 |
|---|---|---|
| 沙盒映像檔增量 | **約 +0.4 GB**（用 basiclite 約 +0.28 GB） | IC basic 278 MB + sdk 3.5 MB；PHP 8.4 cli/common/dev/xml/mbstring/intl 等套件的 Installed-Size 合計約 30 MB，加上相依套件（libicu72 等）約 50–80 MB（推測）；composer 約 3 MB。目前 `sandcastle:screw_project` 是 2.21 GB |
| Oracle 映像檔（一次性） | faststart 壓縮 1.32 GB | Docker Hub tag API |
| 每次跑的額外 RAM | **約 2.5 GB**（Oracle）+ PHPUnit 數百 MB（推測） | docker stats 2.44 GiB；Free 版上限 2 GB；主機總共 15.6 GiB |
| 每次跑的額外啟動時間 | **約 1–3 分鐘**（推測） | Oracle 40–60 秒 + 首次 `composer install` 1–2 分鐘（之後主機上的 `laravel/vendor` 會留著，幾乎不花時間）+ 76 支 migration 在 Oracle 上跑 DDL 約 0.5–1.5 分鐘（推測） |
| 每次迭代額外時間 | 幾秒到十幾秒（推測） | hook 每次迭代重跑，但 composer 和 migrate 都已經是最新狀態，執行內容幾乎是空的 |
| 每次跑的硬碟寫入 | 數 GB（推測） | 首次初始化寫出 datafile，容器刪掉就會釋放 |

---

## 3. repo 內會影響做法的既有約束

### 3.1 migrate 守衛：Oracle 的主機名稱必須是 `docker-webapp-db`
`AppServiceProvider.php:27,57-73`：所有 `migrate*` 指令都會檢查 `config('database.connections.webapp.host') === 'docker-webapp-db'`，不符合就丟 RuntimeException。`GuardsAgainstProdWrite.php:16` 對 `oracle_admin_local` 的 `app:setup-hr-tw-schema` 也做同樣的檢查。**所以臨時 Oracle 一定要用 `--network-alias docker-webapp-db`，不要動守衛。** `phpunit.xml:28` 也寫死了 `DB_WEBAPP_HOST=docker-webapp-db`。

**沙盒絕對不能接 `screw_project_devnet`**：那個網路上的 `docker-webapp-db` 是 docker-dev 的開發資料庫，接上去的話 migrate 會寫進去。要用另一個獨立網路，讓同一個 alias 指到臨時那顆。

### 3.2 migrate 需要三組連線
76 支 migration 裡有 141 處 `Schema::connection('webapp')`、18 處 `Schema::connection('hr_tw_local')`。`hr_tw_local` 是同一顆 Oracle 裡的 `HR_TW` schema，要由 `oracle_admin_local`（system 帳號）先建立。順序照 `laravel/docker/entrypoint.sh:30-35`。主機上的 `laravel/.env` **沒有** `DB_HR_TW_LOCAL_*`、`DB_ORACLE_ADMIN_LOCAL_*`（只有 `.env.docker` 有），所以全部要靠沙盒的 env 注入。

### 3.3 env 優先順序（決定要怎麼注入）
- PHPUnit 11.5 的 `<env>`：只有在 `getenv($name) === false` 時才會 `putenv`（`sebastianbergmann/phpunit@11.5 src/TextUI/Configuration/PhpHandler.php:105-119`）。也就是說，**容器裡已經存在的環境變數優先，phpunit.xml 的值不會蓋掉它**。
- Laravel 的 env repository 是 `immutable()`（`laravel/framework@12.x src/Illuminate/Support/Env.php:76-93`），`.env` 用 `safeLoad()` 載入（`Foundation/Bootstrap/LoadEnvironmentVariables.php:29`），**不會覆寫已經存在的環境變數**。
- 推論：用 `docker({ env })` 注入的值會同時贏過 `laravel/.env` 和 `phpunit.xml`。docker-dev 用 `env_file: .env.docker` 注入 `DB_CONNECTION=webapp`（`.env.docker:22`），所以 docker-dev 跑 PHPUnit 時的**預設連線其實是 webapp，不是 sqlite**。沙盒要對齊 docker-dev（R3），就要注入 `DB_CONNECTION=webapp`。目前有 31 個測試檔用 `$connectionsToTransact = [null, 'webapp']`，預設連線設成 webapp 時兩者是同一條，跟 docker-dev 的行為一致。

### 3.4 共用目錄的權限
`laravel/storage`、`storage/logs`（2775）、`bootstrap/cache` 都是 `48:48 775`（apache）。`bootstrap/cache/packages.php` 和 `services.php` 是 root 擁有。agent 是 uid 1000，不在 gid 48 裡，`composer install` 的 post-autoload-dump（`artisan package:discover`）寫不進 `bootstrap/cache`，所以要 `groups: [48]`。目錄有 group 寫入權限，Laravel 會用 replace（寫暫存檔再 rename）覆蓋 root 擁有的檔案，所以可以覆寫（推測，未驗證）。

`config/logging.php:58,67,76`：stack 指到 daily，而且 single 和 daily 都設了 `'permission' => 0664`，這就是 R2 的成因。沙盒裡設 `LOG_CHANNEL=null`（`config/logging.php:124`）就不會碰到共用的 log 檔。

### 3.5 vendor 共用
主機上的 `laravel/vendor` 目前是空目錄。docker-dev 用 named volume `laravel_vendor` 蓋在上面（`docker-compose.yml:25`），所以沙盒裝在主機 `laravel/vendor` 的內容**不會**影響 docker-dev 的 vendor。docker-dev 的 vendor 也有裝 dev 依賴（`vendor/phpunit`、`vendor/laravel/pail` 都在），兩邊產生的 `packages.php` 內容應該一樣（推測）。

---

## 4. 建議的實作草案（全部未驗證）

### 4.1 `.sandcastle/Dockerfile` 追加片段（放在 `USER ${AGENT_UID}:${AGENT_GID}` 之前，以 root 執行）

```dockerfile
# PHP 8.4（sury）。composer.lock 有套件要求 >=8.4.1，也有套件上限是 8.4，所以寫死 8.4
# 不裝 php8.4 metapackage，它會順便裝 apache
RUN curl -sSLo /tmp/debsuryorg-archive-keyring.deb https://packages.sury.org/debsuryorg-archive-keyring.deb \
  && dpkg -i /tmp/debsuryorg-archive-keyring.deb \
  && rm /tmp/debsuryorg-archive-keyring.deb \
  && echo "deb [signed-by=/usr/share/keyrings/debsuryorg-archive-keyring.gpg] https://packages.sury.org/php/ bookworm main" \
    > /etc/apt/sources.list.d/php.list \
  && apt-get update \
  && apt-get install -y --no-install-recommends \
    php8.4-cli php8.4-common php8.4-dev php-pear \
    php8.4-mbstring php8.4-xml php8.4-curl php8.4-sqlite3 \
    php8.4-bcmath php8.4-intl php8.4-zip \
    libaio1 \
  && rm -rf /var/lib/apt/lists/*

# Oracle Instant Client 19.32（19.10 的 ZIP 已經下架；正式機是 19.10 RPM，大版本相同）
ARG IC_DIR=/opt/oracle/instantclient_19_32
ARG IC_BASE=https://download.oracle.com/otn_software/linux/instantclient/1932000
RUN mkdir -p /opt/oracle && cd /opt/oracle \
  && curl -fsSLO ${IC_BASE}/instantclient-basic-linux.x64-19.32.0.0.0dbru.zip \
  && curl -fsSLO ${IC_BASE}/instantclient-sdk-linux.x64-19.32.0.0.0dbru.zip \
  && echo "1749ca1eb5f75b038f2b7ce0abc42eb4575928159259fc4fc851c54a8ca7b002  instantclient-basic-linux.x64-19.32.0.0.0dbru.zip" | sha256sum -c - \
  && echo "1698b3be6dde8b7e90501a62122cb9c160c712eb709deb7129d915a504b76158  instantclient-sdk-linux.x64-19.32.0.0.0dbru.zip" | sha256sum -c - \
  && unzip -q instantclient-basic-linux.x64-19.32.0.0.0dbru.zip \
  && unzip -q instantclient-sdk-linux.x64-19.32.0.0.0dbru.zip \
  && rm -f ./*.zip \
  && echo ${IC_DIR} > /etc/ld.so.conf.d/oracle-instantclient.conf \
  && ldconfig

# oci8 跟 laravel/Dockerfile 對齊 3.4.0
RUN printf 'instantclient,%s\n' "${IC_DIR}" | pecl install oci8-3.4.0 \
  && echo 'extension=oci8.so' > /etc/php/8.4/mods-available/oci8.ini \
  && phpenmod -v 8.4 oci8 \
  && php -m | grep -q '^oci8$'

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
```

未驗證的點：`/etc/php/8.4/mods-available` 加 `phpenmod` 是 Debian 系 PHP 打包的慣例（推測 sury 也是這樣）；pecl 在只裝了一個 PHP 版本時會自動選 8.4 的 `php-config`（推測）。改完要用 `npx sandcastle docker build-image` 重新 build（README `:798`）。目前本機的 `sandcastle:screw_project` 是 09-05 build 的，層裡還有 `DOCKER_SOCK_GID`，跟現在的 Dockerfile 已經不同步了。

### 4.2 `.sandcastle/main.mts` 改動概要

```ts
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";

//* 名稱要符合 AppServiceProvider 的 migrate 守衛
const SANDBOX_DB_ALIAS = "docker-webapp-db";
const ORACLE_IMAGE = "gvenzl/oracle-free:23-slim-faststart";
//! 公司內網是 192.168.x、docker 預設池是 172.16/12；10.10.1~3 已經被佔用（glitchtip／舊沙盒／devnet）
const ORACLE_SUBNET = "10.10.5.0/24";
const ORACLE_READY_TIMEOUT_MS = 5 * 60_000;
const SETUP_HOOK_TIMEOUT_MS = 15 * 60_000;
//* 正式機與其他外部 DB 的 host 一律蓋成無效值，避免 agent 拿 laravel/.env 的帳密連出去
const BLOCKED_HOST = "blocked.invalid";

const runId = randomBytes(4).toString("hex");
const networkName = `sandcastle-oracle-${runId}`;
const oracleName = `sandcastle-oracle-${runId}`;
// 字母開頭、純英數，避開 Oracle 密碼的特殊字元問題（推測）
const oraclePassword = `S${randomBytes(12).toString("hex")}`;
const appPassword = `W${randomBytes(12).toString("hex")}`;
const hrTwPassword = `H${randomBytes(12).toString("hex")}`;

function startOracle(): void {
  execFileSync("docker", ["network", "create", "--subnet", ORACLE_SUBNET, networkName]);
  // -e NAME 不帶值：docker CLI 從自己的 env 取值，密碼不會出現在主機的 ps 參數裡
  execFileSync(
    "docker",
    [
      "run", "-d", "--name", oracleName,
      "--network", networkName, "--network-alias", SANDBOX_DB_ALIAS,
      "-e", "ORACLE_PASSWORD", "-e", "APP_USER=webapp", "-e", "APP_USER_PASSWORD",
      "--health-cmd", "healthcheck.sh", "--health-interval", "5s",
      "--health-timeout", "5s", "--health-retries", "60",
      ORACLE_IMAGE,
    ],
    { env: { ...process.env, ORACLE_PASSWORD: oraclePassword, APP_USER_PASSWORD: appPassword } },
  );
}

async function waitOracleHealthy(): Promise<void> { /* 輪詢 docker inspect -f '{{.State.Health.Status}}'，逾時就 throw */ }

function stopOracle(): void {
  execFileSync("docker", ["rm", "-f", "-v", oracleName], { stdio: "ignore" });
  execFileSync("docker", ["network", "rm", networkName], { stdio: "ignore" });
}

const sandboxDbEnv = {
  DB_CONNECTION: "webapp", // 對齊 docker-dev（§3.3）
  DB_WEBAPP_HOST: SANDBOX_DB_ALIAS, DB_WEBAPP_PORT: "1521", DB_WEBAPP_SERVICE_NAME: "FREEPDB1",
  DB_WEBAPP_USERNAME: "webapp", DB_WEBAPP_PASSWORD: appPassword,
  DB_HR_TW_LOCAL_HOST: SANDBOX_DB_ALIAS, DB_HR_TW_LOCAL_PORT: "1521", DB_HR_TW_LOCAL_SERVICE_NAME: "FREEPDB1",
  DB_HR_TW_LOCAL_USERNAME: "HR_TW", DB_HR_TW_LOCAL_PASSWORD: hrTwPassword,
  DB_ORACLE_ADMIN_LOCAL_HOST: SANDBOX_DB_ALIAS, DB_ORACLE_ADMIN_LOCAL_PORT: "1521",
  DB_ORACLE_ADMIN_LOCAL_SERVICE_NAME: "FREEPDB1",
  DB_ORACLE_ADMIN_LOCAL_USERNAME: "system", DB_ORACLE_ADMIN_LOCAL_PASSWORD: oraclePassword,
  LOG_CHANNEL: "null", // 不碰共用的 storage/logs（R2）
  DB_TIPTOP_HOST: BLOCKED_HOST, DB_TIPTOP_TEST_HOST: BLOCKED_HOST, DB_WEBAPP_PROD_HOST: BLOCKED_HOST,
  DB_HR_HOST: BLOCKED_HOST, DB_WIP_HOST: BLOCKED_HOST, DB_CONMAS_HOST: BLOCKED_HOST, DB_OLD_ERP_HOST: BLOCKED_HOST,
};

//* 同一個 hook 點的指令是並行的，有先後順序的步驟只能串成一條；每次迭代都會重跑，所以每一步都必須冪等
const LARAVEL_SETUP = [
  "cd laravel",
  "composer install --no-interaction --no-progress",
  "for i in $(seq 1 30); do php artisan db:show --database=webapp >/dev/null 2>&1 && break; sleep 2; done",
  "php artisan app:setup-hr-tw-schema",
  "php artisan migrate --database=webapp --force",
  "php artisan app:setup-hr-tw-schema --after-migrate",
].join(" && ");

startOracle();
try {
  await waitOracleHealthy();
  await run({
    agent: claudeCode("claude-sonnet-5-5", { effort: "medium" }),
    sandbox: docker({ network: networkName, groups: [48], env: sandboxDbEnv }),
    hooks: { sandbox: { onSandboxReady: [{ command: LARAVEL_SETUP, timeoutMs: SETUP_HOOK_TIMEOUT_MS }] } },
    promptFile: "./.sandcastle/prompt.md",
    promptArgs: { TARGET_ISSUE: targetIssue },
    maxIterations,
  });
} finally {
  stopOracle();
}
```

補充：
- 如果只想在 `context:laravel` 的 issue 才起 Oracle，可以在 `main.mts` 裡先查 issue 的 label 再決定要不要啟動（目前 `select.mts` 已經會抓 label）。這樣 mes／work 的任務就不用付 2.5 GB RAM 和啟動時間的成本。
- `docker()` 的 env 最後還是會以 `-e K=V` 的形式出現在主機的 `docker run` 參數裡（`chunk-CP3TYXZA.js:71-74`），主機上的 `ps` 短時間內看得到。因為是每次隨機產生的拋棄式密碼，風險可以接受。
- 主程序被 Ctrl+C 中斷時，`finally` 不一定會執行到（推測），要再補 `process.on("SIGINT")` 清理，或者在下次開工時先清掉 `sandcastle-oracle-*` 的殘留。

### 4.3 `prompt.md` FEEDBACK LOOPS 要同步改

現在寫的是「`laravel/` — has no test or typecheck script; run `pnpm run build`」，要改成可以在沙盒裡跑：

```sh
cd laravel
php artisan test --filter=CapacityReviewMonthlyTest      # 單一檔案
php artisan test tests/Feature/Api/Mes                    # 一個目錄
php artisan test                                           # 全部
```

（`composer test` 會先跑 `config:clear` 再跑 `artisan test`，`composer.json` 的 scripts.test。目前 `bootstrap/cache` 裡沒有 `config.php`，所以兩種跑法結果一樣。）

---

## 5. 未解問題

1. **R1 的防線只靠 env 覆蓋**：agent 一樣讀得到 `laravel/.env` 的明文帳密，有心的話可以自己 `new PDO(...)` 或用 `DB::connection` 搭配 runtime config 繞過去。真正的隔離做法是不要把含正式帳密的 `.env` 掛進沙盒（改用 worktree 策略，或用 `mounts` 拿一份空的檔案蓋掉 `laravel/.env`），或者在網路層擋掉 192.168.x。哪種做法比較好要另外評估。**請使用者決定能接受的程度。**
2. **主機的 `laravel/` 是另一個 git repo**（根目錄的 `.gitignore` 忽略了 `/laravel/`），在 `head` 策略下 agent 是直接改主機那份。改 Laravel 的 commit 會落在 `laravel/` 那個 repo 的當前分支上。這跟 PHPUnit 沒有直接關係，但這次要讓 agent 開始動 Laravel，要先確認這是你要的行為。
3. 用 `bootstrap/cache` 的 group 寫入權限覆蓋 root 擁有的 `packages.php`，這點未驗證；失敗的話要改用 `COMPOSER_VENDOR_DIR`，或在 `main.mts` 開工前先 chown。
4. `DB_CONNECTION=webapp` 是推論出來的（docker-dev 實際的預設連線是 webapp），沒有在 docker-dev 裡 `dd(config('database.default'))` 驗證過。要不要讓沙盒改走 phpunit.xml 原本設計的 sqlite，需要你決定。
5. 76 支 migration 在全新的 Oracle 上有沒有辦法一次跑完沒有錯（例如有沒有依賴 sync 指令灌進來的資料、或依賴已經存在的物件），還沒驗證。docker-dev 的 volume 是逐步累積起來的，從沒從零跑過一次也有可能。
6. 實際的啟動時間、migrate 時間、PHPUnit 全套在 Oracle 上要跑多久，都要等第一次 build 完實測才知道。
7. 要不要用 basiclite（省約 124 MB）：AL32UTF8 有支援，但錯誤訊息只有英文。建議先用 basic，跟正式機對齊。
