# 03 — design-system 批次 B：選擇與日期元件

**What to build:** `core/design-system/` 下 4 個包裝 PrimeVue 的選擇/日期類元件改用 Nuxt UI 對應元件重新實作，對外介面不變。

**Blocked by:** 01 — Nuxt UI 安裝與色彩 token 橋接

**Status:** ready-for-agent

- [ ] `BaseCombobox.vue`（原包 `primevue/autocomplete`）改用 Nuxt UI `InputMenu`/`Combobox` 或等效元件
- [ ] `BaseSelectButton.vue`（原包 `primevue/selectbutton`）改用 Nuxt UI 對應元件
- [ ] `BaseRadioGroup.vue`（原包 `primevue/radiobutton` + `radiobuttongroup`）改用 Nuxt UI `RadioGroup`
- [ ] `BaseDatePicker.vue`（原包 `primevue/datepicker`）改用 Nuxt UI `Calendar`/`DatePicker` 或等效元件（注意 `@vuepic/vue-datepicker` 是死依賴，與此無關，不要誤引入）
- [ ] 4 個元件皆維持 44px 觸控邊界與 focus ring 視覺
- [ ] Vitest + Testing Library 補上行為測試：v-model 雙向綁定、disabled/invalid 狀態呈現、emit 事件觸發
