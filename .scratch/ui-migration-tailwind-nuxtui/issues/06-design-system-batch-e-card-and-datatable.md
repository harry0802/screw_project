# 06 — design-system 批次 E：Card 與 DataTable

**What to build:** `BaseCard.vue` 改用 Nuxt UI `Card` 重新實作；`BaseDataTable.vue`（原包 `primevue/datatable` + `primevue/column`）只替換外層樣式容器改用 Nuxt UI `Table`，不動任何資料層與互動邏輯——prepare 模組的主表格已完成 TanStack Table 重構，這裡的目標是讓 TanStack Table 套上 Nuxt UI 的視覺容器，而不是重寫 TanStack Table 本身。

**Blocked by:** 01 — Nuxt UI 安裝與色彩 token 橋接

**Status:** ready-for-agent

- [ ] `BaseCard.vue`（無直接 PrimeVue import，需先確認內部實作方式）改用 Nuxt UI `Card`
- [ ] `BaseDataTable.vue` 移除 `primevue/datatable` + `primevue/column`，改用 Nuxt UI `Table` 作為外層容器；確認呼叫端（prepare 模組主表格）的 TanStack Table 資料源、排序、篩選邏輯完全未變動
- [ ] 44px 觸控邊界與 focus ring 視覺維持
- [ ] Vitest + Testing Library 補上行為測試：Card 插槽內容渲染、DataTable 資料列渲染與既有互動（排序/篩選 callback）觸發正確
