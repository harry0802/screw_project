# 02 — 快速換班自動帶入站別 composable

**What to build:** 新增一個元件內部（非跨 session 持久化）的 composable，取代目前 `PrepareShiftChangeZone.vue` 直接綁定 `usePrepareShiftStationStore.operation` 的模式。此 composable 負責：監看掃描到的人員清單，清單從空變有內容的當下（第一位人員），用該人員的 `department_name` 跑 01 的正規化＋比對函式，比對成功則帶入對應站別；之後清單再增加人員不會改動已帶入的站別（先到先贏）。人員清單變回空（全數移除）時，把已帶入的站別狀態重置為「無」。針對清單中的每一位人員，衍生出「是否跨站」的布林值：只要該人員的部門正規化比對結果跟目前選定站別不同（含「比對到別站」與「完全比對不到」兩種情況），都視為跨站。也保留操作員手動選擇站別、隨時覆蓋自動帶入結果的路徑，手動選擇同樣不做跨 session 持久化。這張票也順手把 `PrepareUser`（`work/src/modules/prepare/lib/types.ts`）與 OpenAPI 生成的 `OracleUser` 型別補上 `department_name`/`department_id` 欄位，因為 composable 是這兩個欄位的消費者（後端 `/work/qrcode` 已經回傳，`2026_07_10_000001_add_hr_columns_to_users_table.php` migration 加上的）。這張票不涉及元件實際串接（那是 03 的範圍），composable 對外行為透過 MSW mock 的整合測試即可完整驗證。

**Blocked by:** 01

**Status:** done

- [x] `PrepareUser`/`OracleUser` 型別補上 `department_name`/`department_id`
- [x] 第一位人員掃入時，composable 用其 `department_name` 跑比對並帶入對應站別
- [x] 已帶入站別後，清單再新增人員不會改動已選的站別（先到先贏）
- [x] 第一位人員部門比對不到任何已知站別時，站別狀態維持「無」，composable 不拋錯、不影響後續掃描
- [x] 人員清單全數移除、變回空時，已帶入的站別狀態重置為「無」
- [x] composable 為清單中每位人員衍生「是否跨站」布林值：比對到別站、或完全比對不到，皆為 `true`
- [x] composable 暴露手動覆蓋站別的介面，覆蓋後續掃描不會再次觸發自動帶入邏輯覆寫手動選擇
- [x] composable 層級整合測試（MSW mock `/work/qrcode` 回傳含 `department_name` 的人員資料），涵蓋「先到先贏」「reset-on-empty」兩個核心行為，比照 `usePreparePersonnel.test.ts` 既有模式

## Comments

實作完成：
- `PrepareUser`（`work/src/modules/prepare/lib/types.ts`）與 OpenAPI 生成的 `OracleUser`（`work/src/api/types.generated.ts`）補上 `department_name`/`department_id`（選填、可為 `null`）
- composable 於 `work/src/modules/prepare/composables/useFastShiftStationAutofill.ts`：接收外部管理的 `users: Ref<PrepareUser[]>`，回傳 `station`（writable computed，可直接 `v-model`，get 依「是否手動覆蓋」在自動帶入值／手動值間切換）與 `crossStationUsers`（含 `isCrossStation` 布林值）
- 先到先贏：只在清單長度從 0 變為非 0 的當下、且尚未手動覆蓋時，用 `users.value[0]` 的部門跑比對
- reset-on-empty：清單變回空時，自動帶入值、手動值、手動覆蓋旗標三者一併重置，下一批人員可重新判斷
- 跨站旗標：`matchedStation === null || matchedStation !== station.value`，涵蓋「比對到別站」與「完全比對不到」兩種情況
- 測試 `useFastShiftStationAutofill.test.ts`：MSW mock `/work/qrcode`，8 個測試涵蓋先到先贏、比對不到不影響後續、reset-on-empty、手動覆蓋不被掃描覆寫、手動覆蓋在 reset 後失效、跨站旗標、同一 tick 內清空後立刻換下一批（見下）
- `/code-review` 抓到一個真實 bug：`watch(() => users.value.length, ...)` 預設 flush 會把同一 tick 內連續兩次同步替換 `users.value`（清空後立刻換下一批）合併成一次回呼，跳過中間的空清單狀態，導致重置與先到先贏誤判（沿用上一批已失效的站別）。修法：watch 加 `{ flush: 'sync' }`，讓每次 `users.value` 賦值都各自觸發一次回呼；已補上對應回歸測試
- `npx vue-tsc --noEmit`：新增/修改檔案無型別錯誤（既有錯誤與此次改動不相關）
- `npx vitest run`：全專案 113 個測試全過
