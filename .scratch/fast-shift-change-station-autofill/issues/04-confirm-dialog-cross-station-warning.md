# 04 — 確認換班視窗：跨站人員紅字提示

**What to build:** 快速換班的「確認換班」Dialog 新增紅字提示區塊，列出目前人員清單中被 02 composable 判定為跨站的成員（含「掃到的人員部門對到別站」與「完全比對不到任何站別」兩種情況）。這只是提醒，不影響「確認換班」按鈕的可用狀態，不新增任何阻擋送出的驗證邏輯——現場本來就存在跨站支援的合理情境，就算清單裡有跨站或對不到站別的人員，操作員也還是能正常按下「確認換班」送出。此票完成後，spec 描述的完整 user-facing 行為（自動帶入 → 可覆蓋 → 確認前跨站提示 → 不擋送出）在畫面上端到端可 demo。

**Blocked by:** 03

**Status:** done

- [x] 確認換班 Dialog 新增紅字提示區塊，列出跨站人員名單
- [x] 「對到別站」與「完全比對不到任何站別」兩種情況皆會被列入紅字提示
- [x] 清單中無任何跨站人員時，不顯示紅字提示區塊（或顯示為空，不造成視覺雜訊）
- [x] 「確認換班」按鈕的可用狀態不受跨站提示影響，清單有跨站人員時仍可正常點擊送出
- [x] 不新增元件層級測試（紅字提示為純樣板綁定，由 02 composable 吐出的跨站布林值驅動，02 的 composable 測試已足夠涵蓋正確性）

## Comments

實作完成：
- `PrepareShiftChangeZone.vue` 解構 02 composable 新增的 `crossStationUsers`，`crossStationWarningUsers` computed 過濾出 `isCrossStation === true` 的成員
- 確認換班 Dialog 的 `<dl>` 之後新增 `<p class="shift-zone__cross-station-warning">`，`v-if="crossStationWarningUsers.length"` 控制顯示/隱藏，空清單時完全不渲染（不留視覺雜訊）
- 純樣板綁定，不影響 `canConfirm`／`handleConfirm`／`executeShiftChange`，「確認換班」按鈕邏輯完全未觸碰
- 文案走 `prepare.shiftChangeZone.crossStationWarning` i18n key（具名變數 `{names}`），五語系（zh-TW/en-US/vi-VN/id-ID/th-TH）皆已補上
- 樣式用 `var(--color-destructive)` token，未寫死色碼
- 依票面指示未新增元件層級測試
- `npx vue-tsc --noEmit`：新增/修改檔案無型別錯誤（既有錯誤與此次改動不相關）
- `npx vitest run`：全專案 113 個測試全過
- `/code-review`：找到兩個真實問題，但都位於 `useFastShiftStationAutofill.ts`（02 的既有 composable，此票未修改該檔案，`git diff --stat` 確認變更僅限本票範圍的 6 個檔案）——(1) 只在人員清單「整批歸零」時重置已帶入站別，若移除的剛好是決定站別的第一位人員、清單未歸零，站別與跨站判定會沿用舊值；(2) 該 composable 函式本體約 37 行，超過專案 30 行上限。此票範圍不涉及該檔案，未在此提交中修正，記錄於此供後續票處理
