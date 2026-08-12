# 03 — 表單 zod 驗證規則與錯誤訊息

**What to build:** 補報工表單改用 `zod` 定義 schema 做前端結構化驗證，取代目前完全沒有驗證、機台留空也能送出的狀態。驗證規則：

- `machine`：必填
- `start_time`/`end_time`：必填 date，`end_time > start_time`
- `end_time <= now()`（鏡射後端 `WorkAmendmentController::backfill()` 既有規則，提前在前端攔阻）
- 若該 task 目前有進行中 work（`end_time IS NULL`），`end_time <= 該筆進行中 work 的 start_time`（同樣鏡射後端既有規則）
- `personnel`：陣列，至少 1 筆
- A01 限定：`fine_drawn_heat_nos` 必填（min 1），`fine_drawn_work_orders` 選填
- 其餘數量類欄位（`start_quantity`/`end_quantity`/`ok_quantity`/`gross_production_weight`/`small_drum`/`medium_drum`/`large_drum`）維持現況選填，不列入必填規則

Schema 拆成獨立建構函式 `buildBackfillSchema({ operationNumber, inProgressStartTime })`（因為「A01 限定必填」與「進行中 work 時間上限」是執行期才知道的動態規則）。送出前驗證，失敗時取 zod error 第一條訊息塞進既有 `backfillModal.errorMessage`，顯示在既有頂部 `BAlert`（沿用現有樣式，不新增 inline per-field 錯誤 UI，跟「改時間」「編輯人員」兩個既有 Modal 一致）。

安裝 `zod` 為 `mes/` 專案的相依套件。

**Blocked by:** 01 — 補報工預設值：起訖時間 + 精抽工單/爐號自動帶入, 02 — 爐號合法清單複選（A01）

**Status:** done（commit `6127a2f`，mes repo）

- [x] `buildBackfillSchema`：A01 缺爐號時驗證失敗
- [x] `buildBackfillSchema`：非 A01 不檢查爐號
- [x] `buildBackfillSchema`：機台留空時驗證失敗
- [x] `buildBackfillSchema`：`end_time` 晚於注入的 `now` 時驗證失敗（不直接呼叫 `Date.now()`，`now` 可注入以便測試）
- [x] `buildBackfillSchema`：`end_time` 晚於 `inProgressStartTime` 時驗證失敗
- [x] `buildBackfillSchema`：`personnel` 空陣列時驗證失敗
- [x] `buildBackfillSchema`：合法輸入驗證成功
- [x] 機台欄位留空送出時，Modal 頂部 BAlert 顯示對應錯誤訊息，且不會發出送出請求
- [x] 結束時間晚於目前時間、或晚於同拆單進行中 work 的開始時間時，前端在送出前即攔阻並顯示錯誤（不用等後端 422）
- [x] Vitest 涵蓋上述 `buildBackfillSchema` 情境（10 個測試）

**Note：** 實作途中追加一項需求調整（非原始 spec 範圍）——人員清單不需要記錄個別進出站時間，因為是同組人員，只看補報工這筆單子本身的起訖時間即可。因此除了 zod schema 之外，一併把補報工 Modal 人員表格的「進站時間」「出站時間」欄位拿掉，`addPersonnel`／送出 payload 都只保留 `user_id`。`isInProgressWork` 相關的 `end_time <= inProgressStartTime` 規則邏輯不受影響，仍鏡射後端既有規則。「改時間」`timeEditModal`／「編輯人員」`personnelEditModal` 這兩個既有獨立功能（維護已存在 work 的個別人員時間）未受影響，本次沒有調整。已同步更新 `spec.md` 記錄這項決策。
