# 02 — 後端：精抽工單/爐號事後編輯 API

**What to build:** `laravel/` 新增一支比照 `updateWorkTime` 骨架的端點，讓已結案的 Work 可以事後修正精抽工單、精抽爐號兩個欄位。

`WorkAmendmentController` 新增 `updateFineDrawn(Request $request, string $work)`，路由 `PATCH work-amendment/work/{work}/fine-drawn`，放在既有 `work-amendment` 路由群組內。

- Validation：`fine_drawn_work_orders`／`fine_drawn_heat_nos` 皆為 `nullable|array` + 每項 `string`，與 `backfill` 現有規則一致。
- 讀取既有 Work；不存在回 404；`end_time` 為 `null`（進行中）一律 422 拒絕，訊息比照 `updateWorkTime` 的「進行中的報工無法修改時間」語氣。
- 若送出的 `fine_drawn_heat_nos` 非空，重用既有 `assertFineDrawnHeatNosValid($work->task_id, ...)` 做合法性驗證（依這筆 Work 所屬 Task 反查工單號碼），比對邏輯與 `backfill` 完全一致。精抽工單不驗證合法性（維持現況）。
- 只針對請求中實際帶到、且值與現存 JSON 字串不同的欄位寫入 `work_amendments`（新增 `action` 值 `fine_drawn_edit`，與既有 `backfill`／`time_range_edit` 區分），`target_type` 沿用 `work`。送出跟現存值相同的資料不留痕。
- 更新成功後回傳 `showWork($work)`（沿用既有私有方法），資料形狀與其他端點一致。

**Blocked by:** None — can start immediately

**Status:** done

- [x] `PATCH work-amendment/work/{work}/fine-drawn` 路由存在，掛在既有 `work-amendment` 群組（需登入）
- [x] 已結案 Work 送出合法資料可成功更新，回傳新值（`showWork` 形狀）
- [x] 進行中（`end_time IS NULL`）的 Work 送出任何資料一律回 422
- [x] `fine_drawn_heat_nos` 內含不屬於該工單合法清單的爐號時回 422，且不寫入 `works` 或 `work_amendments`
- [x] Work 不存在時回 404
- [x] 成功更新時，`work_amendments` 新增對應紀錄，`action=fine_drawn_edit`、`target_type=work`
- [x] 只有實際變動的欄位才寫入 amendment；送出跟現存值相同的資料不留痕
- [x] 新增 Laravel Feature test（比照 `tests/Feature/Api/Work/WorkAmendmentTimeEditTest.php` 的 seam 與寫法，`DatabaseTransactions` + closed/in-progress 兩種 Work fixture），覆蓋上述已結案成功、進行中 422、不合法爐號 422、amendment 正確記錄、未變動不留痕
