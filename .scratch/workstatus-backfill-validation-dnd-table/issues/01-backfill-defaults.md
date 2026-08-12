# 01 — 補報工預設值：起訖時間 + 精抽工單/爐號自動帶入

**What to build:** 開啟補報工 Modal 時，系統依這個拆單（task）「最近一筆已完成」的 work 記錄自動預帶起訖時間（銜接上一筆的 `end_time` 作為新的 `start_time`）與精抽工單／爐號（僅 A01 站別），使用者可自行修改。若這個拆單完全沒有已完成 work，起訖時間退回帶目前時間，精抽工單/爐號留空。

實作上拆出一個純函式（例如 `findLastCompletedWork(works)`），輸入該拆單的 `works` 陣列，回傳「依 `end_time` 排序最新的一筆已完成（`end_time` 不為 null）work」；取其 `fine_drawn_work_orders`／`fine_drawn_heat_nos`（JSON 字串需 parse，仿照 `work/` repo 的 `parseJsonField` 防護寫法，parse 失敗需容錯不噴例外）。**不做**「進行中 REWORK 優先」判斷（`work/` 的 `activeRework` 分支這次不搬過來）。

**Blocked by:** None — can start immediately

**Status:** done（commit `89ce603`，mes repo）

- [x] `findLastCompletedWork(works)` 對「多筆已完成取最新一筆（依 end_time）」回傳正確
- [x] `findLastCompletedWork(works)` 對「全部未完成（end_time 皆為 null）」回傳 null
- [x] `findLastCompletedWork(works)` 對「空陣列」回傳 null
- [x] `findLastCompletedWork(works)` 對「`fine_drawn_work_orders`/`fine_drawn_heat_nos` JSON parse 失敗」容錯（不噴例外，欄位視為空）
- [x] 開啟補報工 Modal 時，`start_time` 自動帶入該拆單最近一筆已完成 work 的 `end_time`
- [x] 開啟補報工 Modal 時，A01 站別自動帶入該筆已完成 work 的 `fine_drawn_work_orders`/`fine_drawn_heat_nos`
- [x] 該拆單完全沒有已完成 work 時，起訖時間退回帶目前時間，精抽工單/爐號留空
- [x] Vitest 涵蓋上述 `findLastCompletedWork` 情境（9 個測試，含 `parseJsonField`）

**Note：** `fine_drawn_work_orders`/`fine_drawn_heat_nos` 目前只寫進 `backfillModal.form`，尚未接上 UI（爐號 multiselect 是後續 issue 的範圍）也未送進 `submitBackfill()` payload（後端 `WorkAmendmentController::backfill()` 這次不接收，見 spec.md Out of Scope）——這兩點都在 spec 規劃內，非本張票遺漏。
