# 10 — 模組替換：working

**What to build:** working 模組（BVN 元件較密集的高風險模組之一）全數改用 Nuxt UI／Tailwind，畫面排版與遷移前 pixel 級一致，掃描槍輸入自動對焦行為維持正常。

**Blocked by:** 02、03、04、05、06 — design-system 批次 A-E 全部完成

**Status:** ready-for-agent

- [ ] `AddPersonnelWorkOrderModal.vue`：`BFormCheckbox` 改用 Nuxt UI 對應元件
- [ ] `DeleteConfirmModal.vue`：`BFormCheckbox`、`BFormInput` 改用 Nuxt UI 對應元件
- [ ] `ReportModal.vue`：`BInput` 改用 Nuxt UI `Input`
- [ ] `SwitchShiftModal.vue`：`BFormCheckbox` 改用 Nuxt UI 對應元件
- [ ] `WorkingInfoField.vue`：`BRow` 改用 Tailwind grid/flex
- [ ] `ActiveWorkingTabs.vue`、`MachineSelect.vue`、`PersonnelCard.vue`、`ScanToast.vue`、`WorkingSummaryField.vue`：移除 Bootstrap utility class
- [ ] `src/views/Working.vue`：`BInput` 改用 Nuxt UI `Input`，其餘 Bootstrap utility class 一併移除
- [ ] `useScanner.ts`、`useFineDrawnWorkOrder.ts` 依賴的 `useScannerInputFocus` 自動對焦行為在改版後測試正常
- [ ] 排版、顏色、間距、44px 觸控邊界、focus ring 與遷移前一致
- [ ] 當天在實機/平板上跑過一次完整 working 操作流程（含掃描、換班、報工）驗證
