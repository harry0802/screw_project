# 04 — design-system 批次 C：按鈕與展示元件

**What to build:** `core/design-system/` 下 6 個包裝 PrimeVue 的按鈕/展示類元件改用 Nuxt UI 對應元件重新實作，對外介面不變。

**Blocked by:** 01 — Nuxt UI 安裝與色彩 token 橋接

**Status:** ready-for-agent

- [ ] `BaseButton.vue`（原包 `primevue/button`）改用 Nuxt UI `Button`
- [ ] `BaseAvatar.vue`（原包 `primevue/avatar`）改用 Nuxt UI `Avatar`
- [ ] `BaseSkeleton.vue`（無直接 PrimeVue import，需先確認內部實作方式）改用 Nuxt UI `Skeleton` 或 Tailwind 原生實作
- [ ] `BaseLoadingOverlay.vue`（無直接 PrimeVue import，需先確認內部實作方式）改用 Nuxt UI 對應元件或 Tailwind 原生實作
- [ ] `BaseProgressSpinner.vue`（原包 `primevue/progressspinner`）改用 Nuxt UI 對應 loading 元件
- [ ] `BaseTooltip.vue`（原包 `primevue/popover`）改用 Nuxt UI `Tooltip`/`Popover`
- [ ] 6 個元件皆維持 44px 觸控邊界與 focus ring 視覺
- [ ] Vitest + Testing Library 補上行為測試：disabled 狀態、emit 事件觸發、可見文字/角色斷言
