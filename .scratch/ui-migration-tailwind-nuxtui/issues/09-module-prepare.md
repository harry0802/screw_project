# 09 — 模組替換：prepare

**What to build:** prepare 模組（BVN 元件較密集的高風險模組之一）全數改用 Nuxt UI／Tailwind，畫面排版與遷移前 pixel 級一致，掃描槍輸入自動對焦行為（`useScannerInputFocus`）維持正常。

**Blocked by:** 02、03、04、05、06 — design-system 批次 A-E 全部完成

**Status:** ready-for-agent

- [ ] `BasePrepareLayout.vue`：`BRow`、`BCol`、`BContainer` 改用 Tailwind grid/flex
- [ ] `PrepareEntryModal.vue`：`BAlert`、`BCol`、`BFormGroup`、`BFormRow` 改用 Nuxt UI `Modal`/Tailwind 對應結構
- [ ] `PrepareNewOrderZone.vue`：`BBadge`、`BFormCheckbox` 改用 Nuxt UI 對應元件
- [ ] `PrepareShiftChangeZone.vue`：`BFormCheckbox` 改用 Nuxt UI 對應元件
- [ ] `PrepareActiveWorkings.vue`、`PrepareDevSearch.vue`、`PrepareMainTable.vue`、`PrepareOperationSelect.vue`、`PreparePersonnelList.vue`、`PrepareTaskCard.vue`：移除 Bootstrap utility class（`PrepareMainTable.vue` 沿用批次 E 重建好的 `BaseDataTable`，TanStack Table 邏輯不動）
- [ ] `src/views/Prepare.vue`：移除 `btn` 等 Bootstrap class
- [ ] `PrepareScanner.vue` 的 `useScannerInputFocus` 自動對焦行為在改版後測試正常，不因元件庫替換而卡住或漏讀
- [ ] 排版、顏色、間距、44px 觸控邊界、focus ring 與遷移前一致
- [ ] 當天在實機/平板上跑過一次完整 prepare 操作流程（含掃描）驗證
