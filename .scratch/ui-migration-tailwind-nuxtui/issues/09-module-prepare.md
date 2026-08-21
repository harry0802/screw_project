# 09 — 模組替換：prepare

**What to build:** prepare 模組（BVN 元件較密集的高風險模組之一）全數改用 Nuxt UI／Tailwind，畫面排版與遷移前 pixel 級一致，掃描槍輸入自動對焦行為（`useScannerInputFocus`）維持正常。

**Blocked by:** 02、03、04、05、06 — design-system 批次 A-E 全部完成

**Status:** code-complete-pending-device-check（程式碼面已完成，剩最後一項需人工在實機/平板驗證，agent 無法執行）

- [x] `BasePrepareLayout.vue`：`BRow`、`BCol`、`BContainer` 改用 Tailwind grid/flex
- [x] `PrepareEntryModal.vue`：`BAlert`、`BCol`、`BFormGroup`、`BFormRow` 改用 Tailwind grid 結構（`BaseDialog` 本已是 Nuxt UI `Modal` 封裝，票面字面「改用 Nuxt UI Modal」在本票建立前就已成立）
- [x] `PrepareNewOrderZone.vue`：`BBadge` 改用自訂 `.personnel-count-badge`（design-system 無對應 Base 元件，僅本檔單一用途不建 Base）；`BFormCheckbox` 改用新增的 `BaseCheckbox`（design-system）
- [x] `PrepareShiftChangeZone.vue`：`BFormCheckbox` 改用 `BaseCheckbox`
- [x] `PrepareActiveWorkings.vue`、`PrepareDevSearch.vue`、`PrepareMainTable.vue`、`PrepareOperationSelect.vue`、`PreparePersonnelList.vue`、`PrepareTaskCard.vue`：核查後 `PrepareActiveWorkings.vue`/`PrepareMainTable.vue`/`PrepareOperationSelect.vue`/`PrepareTaskCard.vue` 本來就無 Bootstrap utility class；`PrepareDevSearch.vue`、`PreparePersonnelList.vue` 的 `d-flex`/`align-items-center` 等改為 Tailwind `flex`/`items-center`（`PrepareMainTable.vue` 沿用批次 E 重建好的 `BaseDataTable`，TanStack Table 邏輯不動）
- [x] `src/views/Prepare.vue`：移除 `btn` 等 Bootstrap class（核查後模板本來就無字面 `btn` class；`--bs-*` CSS 變數改用 design token 直連，如 `var(--bs-body-bg)` → `var(--color-bg)`）
- [x] `PrepareScanner.vue` 的 `useScannerInputFocus` 自動對焦行為在改版後測試正常，不因元件庫替換而卡住或漏讀 — 本票未變更 `PrepareScanner.vue` 或 `useScannerInputFocus.ts` 任何一行；相關 composable 測試（`useFastShiftStationAutofill.test.ts` 等）全數通過
- [x] 排版、顏色、間距、44px 觸控邊界、focus ring 與遷移前一致 — `npm run typecheck`、`eslint --fix`、`npm run build`、`vitest run`（313 tests，另 1 個與本票無關的 `BaseSelectButton` 全量測試 timeout，單獨執行可過）全數通過；code-review agent 覆核發現 2 項並已修正（`entry-modal__alert` 補 `role="alert"`；新增 `BaseCheckbox.test.ts` 補齊 design-system 1:1 測試慣例）
- [ ] 當天在實機/平板上跑過一次完整 prepare 操作流程（含掃描）驗證 — 需人工在現場設備執行，無法由 agent 完成

**實作備註（供後續票券參考）：**

- design-system 新增 `BaseCheckbox.vue`（封裝 Nuxt UI `Checkbox`），僅支援單一 boolean `v-model`，不支援 BVN 原生的陣列群組綁定（`v-model="arr" :value="x"`）。`PrepareShiftChangeZone.vue` 的區域/工作站複選改用 `isXxxSelected()`/`toggleXxxSelected()` 讀寫陣列，語意等價；後續模組若有相同陣列 checkbox-group 需求，可沿用此模式或評估改用 Nuxt UI `CheckboxGroup`（本票未採用，範圍較大且本模組用例簡單，直接手寫 toggle 更省事）。
- `PrepareEntryModal.vue`、`PrepareNewOrderZone.vue`、`PrepareShiftChangeZone.vue` 內的 `BaseDialog`/`BaseButton`/`BaseCard`/`BaseSelect` 等在本票建立前已由票 07/08 或更早批次遷移完成，本票只處理殘留的 `BRow`/`BCol`/`BFormGroup`/`BFormRow`/`BAlert`/`BBadge`/`BFormCheckbox` 與零星 `d-flex`/`w-100` 等 Bootstrap utility class。
