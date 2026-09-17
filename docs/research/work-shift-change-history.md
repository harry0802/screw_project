# 換班 (shift-change) 人員轉掛邏輯：歷史與現狀

研究範圍：`laravel/app/Http/Controllers/Api/Work/WorkController.php` 的
`shiftChange()` 方法（端點 `POST /api/work/work/{id}/shift-change`），
從此功能第一次進 `main` 開始，到這次 pull（`958da85..5a989eb`）為止。
唯讀調查，未修改任何程式碼。

## 時間軸

### 1. 初版設計（commit `25f6911`，2026-09-11）

commit message：「`feat(work): 合併報工系統改動至 main（換班 Transaction + 刪除留痕拆分 + 站別日報單重）`」——這是把功能分支 `feature/work-delete-log-split-and-shift-change` 的內容重建進 `main` 的合併提交，是 `shiftChange()` 第一次出現在 `main`。

原始邏輯（`app/Http/Controllers/Api/Work/WorkController.php`，該 commit 內的完整方法）：

```php
$newWorkId = DB::connection('webapp')->transaction(function () use ($id, $outgoingIds, $incomingUserIds) {
    $oldWork = $this->lockWorkForShiftChange($id);
    $this->assertOutgoingIdsBelongToWork($outgoingIds, $id);

    if (! empty($outgoingIds)) {
        DB::connection('webapp')
            ->table('work_personals')
            ->whereIn('id', $outgoingIds)
            ->update(['end_time' => now(), 'updated_at' => now()]);
    }

    DB::connection('webapp')->table('works')->where('id', $id)->delete();

    $newWorkId = DB::connection('webapp')->table('works')->insertGetId([
        'task_id' => $oldWork->task_id,
        'machine' => $oldWork->machine,
        'start_time' => now(),
        'created_at' => now(),
    ]);

    foreach ($incomingUserIds as $userId) {
        DB::connection('webapp')->table('work_personals')->insert([
            'work_id' => $newWorkId,
            'user_id' => $userId,
            'start_time' => now(),
            'created_at' => now(),
        ]);
    }

    return $newWorkId;
});
```

**原始行為**：
- `outgoing_work_personal_ids` 指到的舊 `work_personals` 只被標記 `end_time`，**work_id 仍指向被刪除的舊 Work**（沒有被搬到新 Work）。
- 舊 Work 被刪除後，其餘沒被列進 `outgoing_work_personal_ids`、也沒被標記 `end_time` 的 `work_personals` 紀錄，`work_id` 外鍵指向已不存在的 Work（此時尚未確認是否有 `ON DELETE CASCADE`，見下方第 2 節說明）。
- **新 Work 只透過 `incoming_user_ids` 建立 `work_personals`**，即新 Work 一開始只記錄「接班」的人，不記錄任何舊人員。這與使用者描述的「換班新 Work 不應該記錄舊版的人」一致——這是最初的設計意圖。

`mes/CONTEXT.md` 第 20 行對「換班 (Switch Shift)」的領域定義也呼應此設計：
> 換班會把目前的 Work **刪除**、建立一筆全新的 Work 給接班人員，而不是像報工那樣把舊 Work 關閉留底。

### 2. 修整：無條件轉掛全部在場人員（commit `958da85`，2026-09-10 23:23，早於上面合併 commit 但落地順序在後）

commit message：「`fix(work): 換班轉掛全部在場人員，避免 cascade 誤刪未列入 outgoing 名單的紀錄`」

commit 內文明確指出動機：

> `WorkController::shiftChange()` 原本只把 `outgoing_work_personal_ids` 名單裡的人員轉掛到新 Work，其餘掛在舊 Work 底下但未被列入名單的人員紀錄，會在刪除舊 Work 時被外鍵 cascade 一併砍掉且無任何警告。改為無條件先轉掛舊 Work 底下所有人員紀錄，再對 outgoing 名單額外標記 `end_time`。

即：原始設計裡，「沒被前端列進 outgoing 名單、但邏輯上仍在場」的人員紀錄，會因為舊 Work 被刪除而被資料庫外鍵 cascade 一併刪除、且無任何補救，這是被判定要修的 bug。修法是把邏輯反過來：

```php
$newWorkId = DB::connection('webapp')->table('works')->insertGetId([...]);

// 舊 Work 底下所有人員紀錄一律先轉掛到新 Work（不限 outgoing 名單），
// 避免舊 Work 被刪除時 work_personals 的外鍵 cascade 把沒被前端列進
// outgoing 名單的在場人員紀錄一併誤刪
DB::connection('webapp')
    ->table('work_personals')
    ->where('work_id', $id)
    ->update(['work_id' => $newWorkId, 'updated_at' => now()]);

if (! empty($outgoingIds)) {
    DB::connection('webapp')
        ->table('work_personals')
        ->whereIn('id', $outgoingIds)
        ->update(['end_time' => now(), 'updated_at' => now()]);
}

DB::connection('webapp')->table('works')->where('id', $id)->delete();

foreach ($incomingUserIds as $userId) {
    DB::connection('webapp')->table('work_personals')->insert([...]);
}
```

**這就是使用者所說「我們修整後」的那次修整**：從此之後，**新 Work 一定會繼承舊 Work 底下全部 `work_personals` 紀錄**（不論是否在 `outgoing_work_personal_ids` 名單內），只是 outgoing 名單內的人額外被標記 `end_time`（視為「已下班但紀錄仍掛在新 Work 上」），沒被列進 outgoing 名單的人則視為「繼續在場」原樣留在新 Work 上，`end_time` 維持 `NULL`。

同一 commit 也新增了對應測試 `test_shift_change_moves_personnel_not_listed_as_outgoing_to_new_work`（見第 4 節），把這個「無條件轉掛」行為明文斷言為預期行為，鎖進測試。

### 3. 這次 pull 帶進來的後續修正（commit `5a989eb`，2026-09-15 02:31）

commit message：「`fix: prevent duplicate user assignment during work shift change`」

背景：commit 2 的「無條件轉掛」邏輯上線後，若前端把「本來就還在場、繼續留任」的人也一併放進 `incoming_user_ids`（例如 userA 沒被列進 outgoing，前端卻又把 userA 塞進 incoming），就會對同一個 `(work_id, user_id)` 各寫一次——一次來自無條件轉掛，一次來自 `incoming_user_ids` 的 insert——撞上 `work_personals` 表的 `UNIQ_WORK_USER` 唯一鍵，Oracle 回 `ORA-00001`。

修法：insert 新 `incoming_user_ids` 前，先查出「已經在新 Work 上」的 `user_id` 清單（來自無條件轉掛），排除掉這些，只 insert 真正新的人：

```php
$alreadyPresentUserIds = DB::connection('webapp')
    ->table('work_personals')
    ->where('work_id', $newWorkId)
    ->pluck('user_id')
    ->map(fn ($userId) => (int) $userId)
    ->all();

foreach ($incomingUserIds as $userId) {
    if (in_array((int) $userId, $alreadyPresentUserIds, true)) {
        continue;
    }
    DB::connection('webapp')->table('work_personals')->insert([...]);
}
```

這次修正**沒有改變「新 Work 是否該繼承舊人員」這件事本身**，只是在「無條件轉掛全部舊人員」這個既有行為之上，修掉因此衍生出的重複插入例外。

## 現在（`5a989eb`）程式碼實際做的事

`app/Http/Controllers/Api/Work/WorkController.php:201-277`（`shiftChange()`）：

1. `works.id = $id` 的舊 Work 全部 `work_personals`（不論是否在 outgoing 名單），`work_id` 一律改指向新建立的 `$newWorkId`（第 231-234 行）。
2. 被列在 `outgoing_work_personal_ids` 裡的那幾筆，額外標記 `end_time = now()`（第 236-241 行）。
3. 舊 Work 被刪除（第 243 行）。
4. `incoming_user_ids` 裡尚未出現在新 Work 上的人，才新增一筆 `work_personals`（第 250-267 行，本次 pull 新增的去重邏輯）。

**結論：新 Work 目前一定會記錄舊 Work 底下全部人員**（不管是否列在 outgoing 名單），只差在 outgoing 的人多一個 `end_time` 標記。只有 `incoming_user_ids` 這批是「真正新建的紀錄」；其餘全是舊紀錄原地把 `work_id` 改指向新 Work。這正是使用者描述的「新 work 記錄了舊版的人」現象的直接成因，而且是 commit `958da85`（修整）刻意造成的行為，不是意外副作用。

## 現在的測試 (`tests/Feature/Api/Work/WorkShiftChangeTest.php`) 斷言了什麼

檔案共 231 行，4 個既有測試（不含本次新增第 5 個）：

- `test_shift_change_replaces_work_and_closes_outgoing_binds_incoming`（第 53-79 行）：斷言 outgoing 的人 `end_time` 被標記非空；沒直接斷言 outgoing 的人是否還掛在新 Work 上。
- `test_shift_change_moves_personnel_not_listed_as_outgoing_to_new_work`（第 81-104 行，commit `958da85` 新增）：**明確斷言**「沒列進 outgoing 名單的人」`work_id` 變成新 Work、`end_time` 仍為 `NULL`（視為繼續在場）；也斷言「列進 outgoing 名單的人」`work_id` 一樣變成新 Work（只是多了 `end_time`）。這個測試把「全部人員無條件轉掛」寫死成規格。
- `test_shift_change_allows_empty_outgoing_and_incoming_lists`（第 106-124 行）：舊 Work 沒人在場時的邊界案例，跟本次問題無關。
- `test_shift_change_deduplicates_incoming_user_already_carried_over`（第 126-161 行，commit `5a989eb` 新增，本次 pull 帶進來）：明確斷言 userA（沒列進 outgoing、視為留任）即使又出現在 `incoming_user_ids`，在新 Work 上也只會有 **1 筆** `work_personals`（不重複），且該筆記錄 `end_time` 仍為 `NULL`。這個測試同樣把「留任者的舊紀錄會轉掛到新 Work」當成規格斷言，不是把「新 Work 不該有舊人員」當規格。

**目前程式碼與目前測試是一致的**：兩者都認定「新 Work 繼承舊 Work 全部人員（除非明確走 outgoing 流程留下 `end_time` 標記）」是正確行為，且此行為在測試層級被鎖死。

## 開放問題／落差（不下結論，列給人決定）

1. **與最初設計（commit `25f6911`）的落差**：最初版本裡，新 Work 只記錄 `incoming_user_ids`，完全不繼承舊人員；`outgoing` 名單以外、沒被處理到的人員紀錄會因 cascade 被誤刪（這是 `958da85` 要修的 bug）。`958da85` 的修法選擇了「全部轉掛、事後用 end_time 區分去留」，而不是「只轉掛真正繼續在場、但沒被前端明確列出的那批人」或其他更窄的修法。使用者這次描述的期待（「新的 work 就不應該記錄舊版的人」）與 `25f6911` 最初設計相符，但與 `958da85` 之後、直到現在（含這次 pull）的行為及其測試斷言不符。

2. **「舊版的人」在使用者描述中的範圍不明**：現在的程式碼與測試區分「outgoing（明確離站，仍轉掛但標記 end_time）」與「非 outgoing（視為留任，轉掛且不標記 end_time）」兩種舊人員，兩種目前都會出現在新 Work 上。使用者的問題陳述沒有區分這兩種情況；「不應該記錄舊版的人」若照字面解讀，會與 `958da85` 想解決的「留任者不該因為 cascade 被誤刪」這個目標直接衝突（如果新 Work 完全不記錄任何舊人員，留任者的在場紀錄要嘛得用別的機制保留，要嘛真的會消失）。這一點需要使用者釐清：是「outgoing 的人也不該出現在新 Work」，還是「所有沒被明確列進 incoming 的人都不該出現在新 Work」，還是別的期待。

3. **`mes/CONTEXT.md` 第 39 行**提到一個「已知但尚未修復的資料缺口」：`work_id` 指向已被換班刪除的 Work、但自身紀錄仍留在資料庫裡的孤兒 `work_personals`（特徵是 `end_time` 永遠是 `null`，因為此文件成文時 `958da85` 這次修正尚未發生或未被文件更新反映）。這份 CONTEXT.md 條目目前可能已經過時（`958da85` 之後，「全部轉掛」讓這個孤兒場景理論上不會再發生，除非轉掛邏輯本身漏了某些邊界），值得連帶確認 CONTEXT.md 是否需要更新。

## 引用來源清單

- `laravel/app/Http/Controllers/Api/Work/WorkController.php:201-296`（現況程式碼）
- commit `25f6911562773fba0a5b8fcfdc71aa8941139888`（初版 `shiftChange()`，`git show 25f6911`）
- commit `958da850ed7d427d750a5ad61d2e314db48e9ef9`（修整：無條件轉掛全部人員，`git show 958da85`）
- commit `5a989ebc2ff75db57c91c16faecb802def135458`（本次 pull 帶進來的去重修正，`git show 5a989eb`）
- `laravel/tests/Feature/Api/Work/WorkShiftChangeTest.php:53-161`
- `mes/CONTEXT.md:20`（換班領域定義）、`mes/CONTEXT.md:39`（孤兒 work_personals 已知缺口敘述）
