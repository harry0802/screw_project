# 05 — design-system 批次 D：Overlay 與導覽元件

**What to build:** `core/design-system/` 下 Overlay（Dialog/Drawer/Pagination）與 Tabs 家族（5 個檔案）共 8 個檔案改用 Nuxt UI 對應元件重新實作，對外介面不變。

**Blocked by:** 01 — Nuxt UI 安裝與色彩 token 橋接

**Status:** done

- [x] `BaseDialog.vue`（原包 `primevue/dialog`）改用 Nuxt UI `Modal`
- [x] `BaseDrawer.vue`（原包 `primevue/drawer`）改用 Nuxt UI `Slideover`/`Drawer`
- [x] `BasePagination.vue`（原包 `primevue/paginator`）改用 Nuxt UI `Pagination`
- [x] `BaseTab.vue`、`BaseTabList.vue`、`BaseTabPanel.vue`、`BaseTabPanels.vue`、`BaseTabs.vue`（原包 `primevue/tab`、`tablist`、`tabpanel`、`tabpanels`、`tabs`）改用 Nuxt UI `Tabs` 家族，維持現有 5 檔拆分結構或視 Nuxt UI API 合理調整（若合併需確認呼叫端介面不受影響）
- [x] 全部元件維持 44px 觸控邊界與 focus ring 視覺
- [x] Vitest + Testing Library 補上行為測試：Dialog/Drawer 開關狀態與 emit、Pagination 頁碼變更 emit、Tabs 切換與可見面板內容

## Comments

實作筆記：

- Tabs 家族改用 `reka-ui` 的 headless `TabsRoot`/`TabsList`/`TabsTrigger`/`TabsContent`（Nuxt UI 自己的高階 `Tabs` 元件是 `items` 資料驅動，跟現有呼叫端的 slot 組合式用法對不上），維持 5 檔拆分結構與外部介面不變；`reka-ui` 補進 `package.json` 直接依賴（原本只是 `@nuxt/ui` 的 transitive dep）。`unmount-on-hide="false"` 讓未啟用分頁維持掛載（`hidden` 屬性隱藏），對齊遷移前 PrimeVue 版本「切換分頁不遺失表單狀態」的行為。
- `BaseDialog`/`BaseDrawer` 需要顯式傳 `portal="body"`：Nuxt UI 的 `usePortal` 預設值 `true` 只在包了 `<UApp>` 時才能透過 inject 解析出實際 teleport 目標，本專案沒有用 `<UApp>`，留預設值會讓 Teleport 收到 `undefined` target、彈窗完全不會出現在畫面上（這是既有的、與本票無關的專案缺口，這裡只在新遷移的兩個元件上補上明確值）。
- `BaseDialog`/`BaseDrawer` 的 `:ui="{ content: ... }"` 只會**附加** class，不會取代 Nuxt UI Modal/Slideover content 預設帶的版型 class（`max-w-lg`、置中 transform、`ring`/`shadow-lg` 等），跟自己的 `.cn-dialog-container`/`.cn-drawer-panel` 尺寸系統衝突，會夾住 `size="lg"/"xl"` 或造成雙重陰影/圓角——已在 `.cn-dialog-viewport`/`.cn-drawer-viewport` 逐項蓋掉衝突屬性修正（code review 抓到）。
- `BaseDialog` 補上 `hide` emit（`open` 由 true 變 false 時觸發），對齊遷移前 PrimeVue Dialog 的 `@hide` 事件，`PrepareEntryModal.vue` 依賴它做 reset + 交還掃描焦點。
- `BasePagination` 底層 API 從 offset 制（`first`/`rows`）換成頁碼制（`page`/`itemsPerPage`），內部做轉換維持對外 `first`/`rows`/`totalRecords`/`pageLinkSize`/`rowsPerPageOptions`/`template`/`currentPageReportTemplate` 介面不變；`RowsPerPageDropdown`/`CurrentPageReport`/`JumpToPageInput` 三個 template token 各自用小型自製元件補上（Nuxt UI `Pagination` 本身沒有對應功能）。
