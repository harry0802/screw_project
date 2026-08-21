# 06 — design-system 批次 E：Card 與 DataTable

**What to build:** `BaseCard.vue` 改用 Nuxt UI `Card` 重新實作；`BaseDataTable.vue`（原包 `primevue/datatable` + `primevue/column`）只替換外層樣式容器改用 Nuxt UI `Table`，不動任何資料層與互動邏輯——prepare 模組的主表格已完成 TanStack Table 重構，這裡的目標是讓 TanStack Table 套上 Nuxt UI 的視覺容器，而不是重寫 TanStack Table 本身。

**Blocked by:** 01 — Nuxt UI 安裝與色彩 token 橋接

**Status:** done

- [x] `BaseCard.vue`（無直接 PrimeVue import，需先確認內部實作方式）改用 Nuxt UI `Card`
- [x] `BaseDataTable.vue` 移除 `primevue/datatable` + `primevue/column`，改用 Nuxt UI `Table` 作為外層容器；確認呼叫端（prepare 模組主表格）的 TanStack Table 資料源、排序、篩選邏輯完全未變動
- [x] 44px 觸控邊界與 focus ring 視覺維持
- [x] Vitest + Testing Library 補上行為測試：Card 插槽內容渲染、DataTable 資料列渲染與既有互動（排序/篩選 callback）觸發正確

**實作備註（供後續票券參考）：**

- `PrepareMainTable.vue` 目前是卡片式版型（非表格），沒有 `useVueTable`；spec 提到「prepare 模組主表格已完成 TanStack Table 重構」目前尚未在此檔案發生，`BaseDataTable` 三個實際呼叫端（`PrepareShiftChangeZone`、`WorkLogTable`、`QueryDetailWorkLogTable`）走的都是 `BaseDataTable` 自己的 `value`/`columns` API，本票只需確保這個 API 不變。
- Nuxt UI `Table` 本體是 `@tanstack/vue-table` 包裝，內部只在有 `v-model:sorting` 綁定時才會套用排序 state（不綁的話 `state.sorting` 固定回傳 `undefined` 蓋掉內部狀態，排序完全失效）；`BaseDataTable` 用一個內部 `sorting` ref 綁 `v-model:sorting` 復刻 PrimeVue 原本「不必外部控制、點頭就會 client-side 排序」的行為，不對外暴露。
- Nuxt UI `Table` 的 `:ui.tr` 是 thead 列與 tbody 列共用同一份 class，`:deep()` 覆寫斑馬紋／hover 樣式時務必加上 `.cn-data-table-tbody` 前綴限定範圍，否則 hover 效果會誤套到表頭列。
- Column 對齊／欄寬改用 TanStack `columnDef.meta.class.th/td`、`meta.style.th/td`（Nuxt UI 有做 module augmentation），比外層再包一層 wrapper class 乾淨。
