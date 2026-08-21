# 10 — 模組替換：working

**What to build:** working 模組（BVN 元件較密集的高風險模組之一）全數改用 Nuxt UI／Tailwind，畫面排版與遷移前 pixel 級一致，掃描槍輸入自動對焦行為維持正常。

**Blocked by:** 02、03、04、05、06 — design-system 批次 A-E 全部完成

**Status:** code-complete-pending-device-check（程式碼面已完成，剩餘 3 項需人工在實機/平板驗證，agent 無法執行）

- [x] `AddPersonnelWorkOrderModal.vue`：`BFormCheckbox` 改用 Nuxt UI 對應元件 — 全選/單選改用 `BaseCheckbox`；`BaseCheckbox`（Nuxt UI Checkbox）只支援單一 boolean `modelValue`，不像 BVN 原生陣列群組綁定，改用 `isSelected`/`toggleSelected` helper 讀寫 `selected` 陣列
- [x] `DeleteConfirmModal.vue`：`BFormCheckbox`、`BFormInput` 改用 Nuxt UI 對應元件 — 同上 checkbox 模式；`BFormInput`（自訂原因輸入框）改用 `BaseInput`
- [x] `ReportModal.vue`：`BInput` 改用 Nuxt UI `Input` — 該處實為隱藏掃描 input（精抽工單掃描），**改用原生 `<input>` 而非 `BaseInput`**：Nuxt UI `UInput` 只 `defineExpose({ inputRef })`，沒有頂層 `.focus()` 方法，`useScannerInputFocus` 直接呼叫 `target.focus()` 會靜默失效、搶不回焦點；改用原生 input 才能維持既有行為，做法與既有的 `PrepareScanner.vue` 一致
- [x] `SwitchShiftModal.vue`：`BFormCheckbox` 改用 Nuxt UI 對應元件 — 全選/單選改用 `BaseCheckbox` + `isWorkSelected`/`toggleWorkSelected` helper
- [x] `WorkingInfoField.vue`：`BRow` 改用 Tailwind grid/flex — 改用 `grid grid-cols-2`
- [x] `ActiveWorkingTabs.vue`、`MachineSelect.vue`、`PersonnelCard.vue`、`ScanToast.vue`、`WorkingSummaryField.vue`：移除 Bootstrap utility class — `ActiveWorkingTabs.vue` 檢查後本來就無 Bootstrap 殘留，未異動；其餘 4 個檔案的 `d-flex`/`gap-*`/`mb-*`/`w-100`/`fw-bold`/`text-*` 等 utility class 全數摺入既有或新增的 scoped BEM class，`WorkingSummaryField.vue` 的動態 `text-${colorVariant}` 改用 inline style 綁定 `var(--color-*)` token
- [x] `src/views/Working.vue`：`BInput` 改用 Nuxt UI `Input`，其餘 Bootstrap utility class 一併移除 — 同 ReportModal，此處也是隱藏掃描 input（主頁面），同樣改用原生 `<input>`；其餘部分本來就已無 Bootstrap utility class
- [ ] `useScanner.ts`、`useFineDrawnWorkOrder.ts` 依賴的 `useScannerInputFocus` 自動對焦行為在改版後測試正常 — 程式碼面已排除風險（見上，改用原生 input 保留 `.focus()` 可用性），但仍需現場實機以掃描槍實測確認
- [ ] 排版、顏色、間距、44px 觸控邊界、focus ring 與遷移前一致 — 每個異動點都以 px/rem 值對齊原 Bootstrap utility 的實際換算值（如 `mb-3`→14px 沿用本檔既有間距慣例、`gap-2`→8px），肉眼比對已完成，仍需現場並排比對確認
- [ ] 當天在實機/平板上跑過一次完整 working 操作流程（含掃描、換班、報工）驗證 — 需人工在現場設備執行，無法由 agent 完成

**驗證結果：**

- `npx vue-tsc --noEmit`：通過，無錯誤
- `npx eslint src/modules/working src/views/Working.vue`：通過（`ReportModal.vue` 既有的 `SUMMARY_METRICS` unused-var 因摘要區塊被前人以 TODO 註解暫時關閉而觸發，加了範圍最小的 `eslint-disable-next-line` 並附註原因，未改動被關閉的區塊本身）
- `npx vitest run src/modules/working`：7 個測試檔、79 個測試全數通過
- `npm run build`：成功，僅出現與本模組無關的既有全域 Bootstrap CSS `@charset` 警告（將於票 11 拔除 Bootstrap 時一併解決）

**實作備註（供後續票券參考）：**

- 所有 checkbox 群組（原本 `v-model` 綁定陣列的 BVN 寫法）統一改用「`:model-value="isXxxSelected(value)"` + `@update:model-value` 呼叫 `toggleXxxSelected`」的 include/toggle pattern，這是 `BaseCheckbox` 只吃單一 boolean 的必然結果,已與 `prepare` 模組（`PrepareShiftChangeZone.vue`）的既有作法保持一致。
- 兩處隱藏掃描 `<input>`（`ReportModal.vue`、`Working.vue`）刻意不用 `BaseInput`，理由見上方勾選項說明；若後續要複查全站是否還有其他隱藏掃描 input 誤用 `BaseInput`/`UInput`，建議全域 grep `useScannerInputFocus` 的呼叫端 ref 型別。
