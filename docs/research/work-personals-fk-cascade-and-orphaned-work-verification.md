# work_personals FK CASCADE 修復與孤兒 Work（無人在場）驗證報告

驗證範圍：使用者在正式環境 DB 直接調查後寫的兩組結論。本報告只查 primary source
（`laravel/` 的 migration 檔、model、controller、git log/show，以及 `mes/CONTEXT.md`、
`work/CONTEXT.md`），**不接觸正式環境 DB**（無權限）。

**重要前提（環境探索時發現，先說明避免後面看起來像繞路）**：`screw_project` 根目錄與
`laravel/`、`mes/`、`work/` 是各自獨立的 git repo（`laravel/.git` 存在，根目錄
`git ls-files` 不包含任何 `laravel/` 路徑）。本次所有 commit hash 與 migration 驗證
都是在 `laravel/` 這個子 repo 內執行 `git log`/`git show`，而不是根目錄的
`screw_project` repo（根目錄的 git 歷史與 `laravel/` 程式碼無關）。

延續閱讀：`docs/research/work-shift-change-history.md` 已完整記錄
`shiftChange()` 從 `25f6911`（初版）→ `958da85`（無條件轉掛全部人員，為了閃避
cascade 誤刪）→ `5a989eb`（去重修正）的演進。**本報告發現該文件的「現在」章節已經
過時**：`main` 之後又多了兩個 commit（`a74d1b3`、`969d817`），把邏輯改回更接近
`25f6911` 初版的樣子，見下方 Claim 1 的時間軸。

---

## Claim 1：FK CASCADE 改 SET NULL 的修復

> `work_personals.work_id` → `works.id` 原本是 `ON DELETE CASCADE`；換班刪舊
> `works` 列時 CASCADE 把掛在上面的 `work_personals` 一起砍掉；修法是改成
> `ON DELETE SET NULL` 並讓 `work_id` 可為 null；migration 已用
> `migrate --force` 在正式環境 webapp DB 跑過；已合併進 `main`，測試全過，
> commit `969d817`。

### 逐項核對

**1. Migration 檔案本身 — 部分可驗證，且發現一個重要落差**

- `laravel/database/migrations/2026_01_01_000700_create_work_personals_table.php`
  （建表 migration）**完全沒有定義任何外鍵**（`work_id` 只是
  `unsignedBigInteger('work_id')`，非 nullable，無 `->foreign()`/`->references()`）。
- 對整個 `laravel/database/migrations/` 目錄 `grep -rn "foreign\|onDelete\|constrained\|CONSTRAINT\|FOREIGN KEY"`
  結果：**在 `969d817` 之前，整個 migration 歷史裡從未有任何一個 migration 建立過
  `work_personals` 指向 `works` 的外鍵**。
- 這與 `2026_07_10_000004_add_missing_prod_columns_to_work_tables.php` 檔頭註解一致：
  > 「逐表比對正式環境 webapp schema 後，發現本機 migration 缺少大量正式環境才有的
  > 欄位……」——即本機 migration 歷史本來就是**事後對照正式環境反推、補建的近似值**，
  > 不是正式環境 schema 的原始定義來源。外鍵（含 CASCADE 設定）本來就不在這個近似
  > 重建範圍內，是只存在於正式 Oracle DB 裡、這個 repo 從未追蹤過的既有約束。
- **結論**：「原本是 CASCADE」這件事**無法從 migration 檔案歷史獨立驗證**——
  migration 歷史裡根本沒有建立過這個外鍵，所以不存在「原始 CASCADE 定義」可查。
  這個事實只能來自 `969d817` 這個 commit 自己的說法（commit message 與新增的
  migration 檔註解），屬於使用者/前一次 agent session 對正式環境實際查詢後的
  轉述，不是這個 repo 歷史本身能佐證的獨立來源。

- **真正修復的 migration**：`laravel/database/migrations/2026_09_15_000001_change_work_personals_work_id_fk_to_set_null.php`
  （由 commit `969d817` 新增），內容用原生 SQL 直接對正式環境的既有具名約束操作：

  ```php
  public function up(): void
  {
      DB::connection('webapp')->statement('ALTER TABLE work_personals DROP CONSTRAINT "fk_WORKS_PERSONAL_WORKS_1"');
      DB::connection('webapp')->statement('ALTER TABLE work_personals MODIFY (work_id NULL)');
      DB::connection('webapp')->statement(
          'ALTER TABLE work_personals ADD CONSTRAINT "fk_WORKS_PERSONAL_WORKS_1"
           FOREIGN KEY (work_id) REFERENCES works(id) ON DELETE SET NULL'
      );
  }
  ```
  `down()` 刻意不清理孤兒資料，讓退版在已有 `work_id IS NULL` 資料時直接失敗
  （`MODIFY work_id NOT NULL` 會擋下來），註解明講這是故意的防呆，不悄悄清掉孤兒
  紀錄或亂塞 `work_id`。這個設計本身合理，且與「不下結論、只回報現況」的
  Claim 2 精神一致（不會用 migration 偷偷把孤兒問題解決掉）。

  **結論：Verified**（就 migration 本身而言）——這個 migration 確實把
  `work_personals.work_id` 的 FK 從（宣稱的）CASCADE 改成 SET NULL，並讓欄位
  可為 NULL。`down()` 裡的字面內容也自證了「原本是 CASCADE」這個宣稱
  （`down()` 要退回 `ON DELETE CASCADE`），但這仍然是 `969d817` 自己說的，不是
  獨立第三方來源。

**2. commit `969d817` 存在性、內容、是否在 `main` — Verified**

- `laravel` repo 內：`git show 969d817` 確認 commit 存在，作者
  `🐛 Harry <harry@mail.homnreen.com.tw>`，時間 `2026-09-15 20:12:27 -0400`。
- `--stat` 顯示只改了 1 個檔案：新增
  `database/migrations/2026_09_15_000001_change_work_personals_work_id_fk_to_set_null.php`
  （40 行新增，無刪除、無其他檔案異動——**沒有連帶改 model 或 controller**，
  下方第 3 點會延伸這點的殘留風險）。
- `git merge-base --is-ancestor 969d817 main` → 是（`969d817` 是 `main` 的祖先）；
  `git rev-parse main origin/main` 兩者完全等於 `969d817a6c...`，即**目前
  `laravel` repo 的 `main` 與 `origin/main` 都恰好停在這個 commit**，沒有更晚的
  commit。**Verified：已合併進 main，且 origin/main 同步**。
- （旁註：`laravel` 這個子 repo 目前實際檢出的分支是 `hotfix/docker-setup`，
  不是 `main`——與系統上下文顯示的根目錄分支 `throwaway/staff-schedule-prototype`
  是兩件事，互不影響上面「969d817 在 main 上」的結論。）

- Commit message 裡的測試通過宣稱：「WorkShiftChangeTest 8/8、全專案 53/53 測試
  通過」——**這部分無法驗證，而且靜態計數對不上**：
  - `tests/Feature/Api/Work/WorkShiftChangeTest.php` 目前實際只有 **7 個**
    `public function test_*` 方法（非 8）。
  - 全專案（`tests/Feature` + `tests/Unit`）用同樣方式計 `public function test_`
    共 **147 個**，`tests/Feature/Api/Work` 這個子目錄單獨算是 **51 個**——都
    跟「53」對不上，且找不到任何 dataProvider 或 `#[Test]`/`@test` 替代寫法能
    解釋差異。
  - 本機沒有安裝 `php`，無法直接跑 `phpunit` 驗證，只能做靜態方法計數，
    **這個數字落差本身值得使用者在關掉這個 claim 之前再核對一次**（可能是
    commit message 當下另一個範圍口徑、或單純寫錯／筆誤，不代表功能本身有問題，
    但既然聲稱「測試全過」，數字對不上就不該照單全收）。

**3. Model / 殘留風險（work_id 允許 NULL 之後，還有沒有程式碼假設它一定非 null）**

- **沒有 `WorkPersonal` Eloquent model**（`find app/Models -iname "*Work*"` 只有
  `WorkDeleteLog.php`、`WorkDeleteLogUser.php`）。整個 `work_personals` 表都是
  透過 `DB::table('work_personals')` query builder 操作，所以「檢查
  `$fillable`/casts」這個字面要求不適用——**沒有 model 檔案可查**。
- 找到一個**真實的殘留風險**：`laravel/app/Http/Controllers/Api/Work/WorkAmendmentController.php:302-306`
  的 `updateWorkPersonalTime()`（修改人員層級報工時間的後台端點）：

  ```php
  $existingWorkPersonal = DB::connection('webapp')
      ->table('work_personals')
      ->join('works', 'work_personals.work_id', '=', 'works.id')   // INNER JOIN
      ->where('work_personals.id', $work_personal)
      ->select('work_personals.*', 'works.end_time as work_end_time')
      ->first();

  if (! $existingWorkPersonal) {
      abort(404);
  }
  ```
  這裡用的是 **INNER JOIN**，不是 `leftJoin`。`969d817` 之後，若某筆
  `work_personals` 的父 Work 曾被換班刪除、`work_id` 因 SET NULL 變成 `NULL`，
  這個 INNER JOIN 會直接篩掉這筆紀錄，讓 `$existingWorkPersonal` 變 `null`，
  導致這個修改人員時間的端點對一筆**實際存在**的 `work_personal` 回傳 404
  （語意上會誤導成「這筆紀錄不存在」，但其實只是它的父 Work 已被刪除、
  `work_id` 變 NULL）。這是 `969d817` 讓 `work_id` 可為 NULL 之後新增的行為
  變化，`969d817` 的 diff 完全沒動到這支 controller，**這個端點沒有跟著更新
  去處理 `work_id IS NULL` 的情況**。
  - 對照組：同一個 controller 裡查 Work 層級的 `updateWorkTime()`（第 214-220
    行附近）直接用 `DB::table('works')->where('id', $work)->first()`，不受
    這個問題影響；`AreaStatusController`、`QueryDetailController`、
    `PrepareController`、`WorkingController`、`OptSelfCheckController`、
    `WorkConnectionController` 對 `work_personals`/`works` 的 join 全部用的是
    `leftJoin`，能正常處理 `work_id IS NULL`。**目前找到唯一一處用 INNER JOIN
    的是 `WorkAmendmentController.php:304` 這一處。**
  - 這是回報用的殘留風險，**不在本次任務範圍內修**，只列出來給使用者評估
    「Claim 1 是否可以視為完全結案」時參考。

**4. 正式環境是否真的執行過 `migrate --force` — Cannot verify（無 DB 存取權限）**

- 沒有正式環境 DB 連線權限，無法直接查 `work_personals` 表現在的外鍵定義、
  `work_id` 是否已允許 NULL、或 `migrations` 表裡是否已有這筆
  `2026_09_15_000001_change_work_personals_work_id_fk_to_set_null` 的執行紀錄。
  **這一點只能照使用者的說法轉述，不能算已驗證**——commit message 裡
  「已在 webapp 連線執行過 migrate --force 並驗證」是自我陳述（很可能是先前
  某個 session 或使用者自己下的結論），本報告對此維持 Cannot verify 狀態。

---

## Claim 2：孤兒 Work（`work_id=31201`，`end_time IS NULL` 但所有人員都已出站）

> 換班流程正常，只是每次換班都把出站的人結掉、卻沒有進站的人補上，造成
> 「Work 開著、但目前沒有任何人在場」的空窗；使用者認為這不是漏記某個仍在場
> 的人，而是流程設計上是否該自動關閉這種 Work 的開放問題，尚未決定。

**本報告只做程式碼層級查證，無法直接查 `works.id = 31201` 這筆正式環境資料**
（沒有 DB 存取權限），以下結論全部限定在「現有程式碼會不會自動關閉」這個
可查證的範圍。

**1. 現有 `shiftChange()`／出站相關端點，有沒有任何地方在全部人員出站後自動關閉
Work — Verified：沒有**

- `laravel/app/Http/Controllers/Api/Work/WorkController.php` 的 `shiftChange()`
  （第 201-260 行左右，`main`/`969d817` 當下版本，已因 `a74d1b3` 改回簡化版）：
  只對 `outgoing_work_personal_ids` 做 `update(['end_time' => now(), ...])`，
  然後 `delete()` 舊 `works` 列、`insert` 新 `works` 列與 `incoming_user_ids`。
  **完全沒有任何「檢查舊 Work 底下是否還有未出站的人、沒有就設定
  `works.end_time`」的邏輯**——這條路徑本來就會把舊 Work 整筆刪掉，不適用
  「自動關閉」的問題（舊 Work 直接消失，不是「開著但沒人」）。
- `laravel/app/Http/Controllers/Api/Work/WorkPersonalController.php::update()`
  （通用的 `work_personals` 更新端點，前端拿來做「人員出站」用，
  `end_time === 'Y'` 時寫入 `now()`）：只更新 `work_personals` 這一列，**完全
  不觸碰 `works` 表**，沒有任何後續檢查「這個 work_id 底下是否所有人都已出站，
  要不要連帶把 `works.end_time` 也設起來」的程式碼。
- 對整個 `laravel/app` 用 `grep -rn "end_time"` 掃過 `Work` 相關 controller
  （見上方 grep 結果），沒有任何一處寫法是「更新 work_personals.end_time 之後
  再連動 update works.end_time」。

**2. Observer / Model Event / Job — Verified：完全不存在**

- `find app -iname "*Observer*"` 無結果。
- 沒有 `WorkPersonal` model（同 Claim 1 第 3 點），所以連「掛 Eloquent model
  event」的物理前提都不存在——`work_personals` 全部走 `DB::table()`
  query builder，Laravel 的 model event/observer 機制本來就不會對它生效。
- `laravel/app/Providers/` 底下只有 `AppServiceProvider.php`，**沒有
  `EventServiceProvider`**，也沒有任何 `app/Listeners/`、`app/Events/`、
  對應 `work`/`Job` 的排程任務。
- **結論：目前系統完全沒有「Work 底下人員全部出站就自動關閉 Work」這件事的
  任何實作**——這是現況事實陳述，不是要不要做的判斷。

**3. `CONTEXT.md` 對「開放中、無在場人員」這個狀態的定義**

- `mes/CONTEXT.md`（32 行）**沒有**任何提到換班、`work_personals`、孤兒紀錄或
  這個狀態的詞條——這份文件目前的範疇跟這個問題無關。
- `work/CONTEXT.md`（108 行）才是真正定義換班網域語言的地方，找到兩個相關但
  **不完全等於**使用者這次描述場景的既有詞條：
  - **第 20-22 行「換班 (Switch Shift)」**：明確定義換班是「刪除目前 Work、
    建立全新 Work 給接班人員」，**沒有**提到「無人接班時要不要保留/關閉舊
    Work」這件事，是空白，不是明確允許或禁止。
  - **第 38-39 行「孤兒 Work Personal (Orphan Work Personal)」**：
    > 「`work_id` 指向的 Work 已被換班刪除、但自身紀錄仍留在資料庫裡的
    > Work Personal。特徵是 `end_time` 永遠是 `null`……目前對所有現行查詢
    > ……皆不可見，是一個已知但尚未修復的資料缺口。」

    **這個詞條描述的是另一個問題**，跟使用者這次描述的 `works.id=31201`
    場景不是同一件事：
    - 詞條講的是「`work_personals` 還在，但它的 `work_id` 指向的 Work
      已經不存在了」（Work 消失、人員紀錄變孤兒）。
    - 使用者這次講的是「Work 還在（`end_time IS NULL`），底下的
      `work_personals` 也都還在、只是全部都已出站（`end_time` 非 null）」
      （人員紀錄都正常關閉，Work 本身沒被關）——方向完全相反。
    - **值得提醒使用者的落差**：`work/CONTEXT.md:38-39` 這個詞條的成立前提
      （`work_id` 指向的 Work 已被刪除、紀錄仍留著）在 `969d817` 之後其實
      已經不太可能發生——現在 FK 是 `SET NULL`，Work 被刪除時
      `work_personals.work_id` 會變成 `NULL`（不會停留在指向一個已經不存在的
      舊 ID）；而在 `969d817` 之前，FK 是 CASCADE，Work 被刪除時
      `work_personals` 會被連坐刪掉，理論上也不會留下「`work_id` 指向已刪除
      Work」這種懸空紀錄（CASCADE 跟懸空引用是互斥的）。也就是說，這個
      「孤兒 Work Personal」詞條描述的資料型態，在目前已知的兩種 FK 狀態下
      都很難用「換班刪除」這個機制單獨解釋出來——**這份 CONTEXT.md 詞條有沒有
      跟著 `969d817` 更新是個問號，值得使用者確認它是否已經過時**（不代表
      使用者這次的 31201 案例有問題，只是提醒這份文件本身可能需要重新核對）。
      本報告不下結論這個詞條該不該改，只列出來給使用者判斷。
  - 另外 `work/CONTEXT.md:262-264`（`QueryDetailController.php` 裡的註解，
    非 CONTEXT.md 本身，附帶列出）提到一個名詞相近但範疇不同的「孤兒任務」：
    `task_status` 卡在 `P`（生產中）但底下沒有任何一筆 `end_time IS NULL`
    的報工——這是 Task 層級的孤兒判斷，跟 Work 層級的「開著但沒人」也不是
    同一件事，只是名詞相近容易混淆，一併提醒。
- **沒有找到任何一處文件明確把「Work 開著、目前零在場人員」定義成
  合法/預期狀態，也沒有明確定義成 bug**——目前是真空地帶，這與使用者陳述的
  「這是待決策的開放問題」一致。

**本報告不對「該不該自動關閉」提出建議或實作方向**，僅完成事實查證。

---

## 給使用者：Claim 1 完全結案前值得再核對的事項

1. **測試數字對不上**：commit `969d817` message 宣稱
   「WorkShiftChangeTest 8/8、全專案 53/53」，但目前檔案裡
   `WorkShiftChangeTest` 實際只有 7 個測試方法，全專案（Feature+Unit）靜態
   計數是 147 個，`tests/Feature/Api/Work` 子目錄單獨算是 51 個——三個數字都
   對不上聲稱的 8 和 53。本機沒裝 `php`，無法直接跑 `phpunit` 復驗，建議找
   一台能跑測試的環境重新驗證一次「WorkShiftChangeTest 現在到底幾個測試、
   全過沒有」。
2. **「原本是 CASCADE」這個事實本身沒有 repo 內的獨立佐證**：整個 migration
   歷史從未建立過這個外鍵（本機 migration 本來就是事後對照正式環境補建的
   近似值，見上方說明），CASCADE 的存在只能來自 `969d817` 自己的敘述（含
   `down()` 要退回 CASCADE 這件事本身）。如果這個判斷是查正式環境資料字典
   得出的，建議在 commit message 或文件裡補一句「已用
   `SELECT ... FROM user_constraints/all_constraints WHERE constraint_name = 'fk_WORKS_PERSONAL_WORKS_1'`
   之類的查詢核對過」，讓這個關鍵前提有可追溯的查證紀錄，而不是純轉述。
3. **`WorkAmendmentController.php:302-306` 的 INNER JOIN 殘留風險**（見 Claim 1
   第 3 點）：`969d817` 讓 `work_id` 可為 NULL 之後，這個端點對「父 Work 已因
   換班被刪除、`work_id` 已變 NULL」的 `work_personal` 會誤回 404。是否要修
   由使用者決定，這裡只回報事實。
4. **正式環境是否真的執行過這次 migration，本報告完全無法驗證**（無 DB
   存取權限）——這件事目前只有使用者自己的說法可以確認。
5. **`work/CONTEXT.md:38-39`「孤兒 Work Personal」詞條可能已經過時**（見
   Claim 2 第 3 點分析），跟 `969d817` 之後的 FK 行為對不太起來，建議連帶
   review 一次，但這是文件維護問題，不影響 Claim 1/2 本身的技術結論。

## 引用來源清單

- `laravel/database/migrations/2026_01_01_000700_create_work_personals_table.php`（建表，無 FK 定義）
- `laravel/database/migrations/2026_07_10_000004_add_missing_prod_columns_to_work_tables.php`（本機 migration 是事後近似重建正式環境 schema 的說明）
- `laravel/database/migrations/2026_09_15_000001_change_work_personals_work_id_fk_to_set_null.php`（commit `969d817` 新增，FK CASCADE → SET NULL）
- commit `969d817a6c769f43b003c815ce91ea8f63e5025a`（`git show 969d817`，`laravel` repo）
- commit `a74d1b3eee367542d9e2e61a4829a0f8f797b5cc`（換班改回只記 `incoming_user_ids`，`969d817` 的前置條件）
- commit `958da850ed7d427d750a5ad61d2e314db48e9ef9`、`25f6911562773fba0a5b8fcfdc71aa8941139888`（歷史脈絡，詳見 `docs/research/work-shift-change-history.md`）
- `laravel/app/Http/Controllers/Api/Work/WorkController.php`（`shiftChange()` 現況）
- `laravel/app/Http/Controllers/Api/Work/WorkPersonalController.php`（`update()`，人員出站端點，無自動關閉 Work 邏輯）
- `laravel/app/Http/Controllers/Api/Work/WorkAmendmentController.php:302-306`（`updateWorkPersonalTime()` 的 INNER JOIN 殘留風險）
- `laravel/tests/Feature/Api/Work/WorkShiftChangeTest.php`（現況 7 個測試方法）
- `laravel/app/Providers/`、`find app -iname "*Observer*"`（無 Observer/EventServiceProvider）
- `work/CONTEXT.md:20-22`（換班定義）、`work/CONTEXT.md:38-39`（孤兒 Work Personal 詞條）
- `mes/CONTEXT.md`（32 行，與本題無關，全文掃過確認沒有相關詞條）
- `docs/research/work-shift-change-history.md`（前次研究，本報告的延伸與勘誤對象）
