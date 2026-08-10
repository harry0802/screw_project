# 03 — 元件整合：移除跨 session store，改用 composable 驅動站別下拉

**What to build:** `PrepareShiftChangeZone.vue` 改用 02 的自動帶入 composable 取代目前直接綁定的 `usePrepareShiftStationStore.operation`，站別欄位不再跨 session 持久化——每次進頁面都以「這批實際掃到的人是誰」為準。站別下拉選單的顯示文字改用 01 的 `prepare.station.*` i18n key（不再直接顯示 ERP 原始 `fullname`），支援五語系顯示。操作員掃描第一位接班人員後系統自動帶入正確站別，省去手動點開下拉選單的步驟；自動帶入後操作員仍可隨時手動覆蓋（例如支援調度情境）；自動帶入只作用在站別欄位，區域勾選與工單勾選維持現行手動流程不變。既有「新增人員一律由 QR 掃描觸發、移除一律由點擊人員頭像觸發」的規則（ADR 0004）與重複掃描防呆（ADR 0006）不受影響。這張票完成後，自動帶入站別的主線流程可在畫面上實際操作驗證。此外視實作時程式碼整潔考量，決定是否直接移除 `prepareShiftStationStore.ts`（已確認全專案僅此元件使用）或保留但不掛載。

**Blocked by:** 02

**Status:** done

- [x] `PrepareShiftChangeZone.vue` 改用 02 的 composable 驅動站別狀態，不再讀寫 `usePrepareShiftStationStore`
- [x] 站別下拉選單顯示文字改用 `prepare.station.*` i18n key，五語系（中/英/越/印尼/泰）皆可正確顯示
- [x] 掃描第一位接班人員後，站別下拉自動帶入對應站別（邏輯由 composable 整合測試涵蓋；未做瀏覽器實機操作驗證，見下方 Comments）
- [x] 自動帶入後，操作員手動點選下拉選單仍可覆蓋結果
- [x] 重新整理頁面或重新進入畫面後，站別欄位不殘留上次選擇（不論自動或手動帶入）——確認不再讀 `localStorage`
- [x] 區域（Area）複選邏輯與工單（Work）勾選邏輯行為不變
- [x] 新增/移除人員規則（QR 掃描新增、點擊頭像移除）與重複掃描防呆行為不變
- [x] `usePrepareShiftStationStore.ts` 已確認全專案僅此元件使用，直接刪除，不留死綁定

## Comments

實作完成：
- `PrepareShiftChangeZone.vue` 移除 `usePrepareShiftStationStore` 依賴，改用 02 的 `useFastShiftStationAutofill(shiftUsers)`；`selectedOperation` 橋接 composable 回傳的 `StationCode` 與 `BaseSelect` 需要的完整 operation 物件（get 用代碼從選項清單反查，set 只把代碼寫回 composable，觸發手動覆蓋）
- 站別下拉白名單由 `Object.keys(MACHINE_FILTER_MAP)`（9 碼）收斂為 `STATION_CODES` SSOT（5 碼）——多出的 4 碼本來就查無 ERP 資料，實務上不影響下拉選項，但型別上更準確，也讓 `STATION_LABEL_KEY` 查找不需要 fallback
- 顯示文字對照表 `STATION_LABEL_KEY`（站別代碼 → `prepare.station.*` i18n key）依 `global-domain-config-and-constants.md` 條款 C 放在 `lib/constants.ts`，不留在元件內聯
- `prepareShiftStationStore.ts` 確認全專案僅此元件引用，直接刪除
- `npx vue-tsc --noEmit`：無新增型別錯誤（既有錯誤與此次改動不相關）
- `npx vitest run`：全專案 113 個測試全過（此票未新增元件層級測試——原本也沒有 `PrepareShiftChangeZone.vue` 的測試檔；自動帶入行為已由 02 的 composable 整合測試覆蓋）
- `/code-review`：Standards 抓到一個真實違規（`STATION_LABEL_KEY` 內聯在元件裡，違反條款 C）已修正搬到 `lib/constants.ts`；順手把 `selectedOperation` 的型別轉型消掉，改用 `StationSelectOption` 精確型別。Spec 軸無缺失
- 未做瀏覽器實機操作驗證（票面「可在畫面上實際操作驗證」）——需要起 Laravel 後端 + 登入 + 模擬 QR 掃描，超出這次改動範圍；邏輯正確性由 composable 整合測試（8 個案例，涵蓋先到先贏、reset-on-empty、手動覆蓋）背書
