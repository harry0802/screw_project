# 05 — design-system 批次 D：Overlay 與導覽元件

**What to build:** `core/design-system/` 下 Overlay（Dialog/Drawer/Pagination）與 Tabs 家族（5 個檔案）共 8 個檔案改用 Nuxt UI 對應元件重新實作，對外介面不變。

**Blocked by:** 01 — Nuxt UI 安裝與色彩 token 橋接

**Status:** ready-for-agent

- [ ] `BaseDialog.vue`（原包 `primevue/dialog`）改用 Nuxt UI `Modal`
- [ ] `BaseDrawer.vue`（原包 `primevue/drawer`）改用 Nuxt UI `Slideover`/`Drawer`
- [ ] `BasePagination.vue`（原包 `primevue/paginator`）改用 Nuxt UI `Pagination`
- [ ] `BaseTab.vue`、`BaseTabList.vue`、`BaseTabPanel.vue`、`BaseTabPanels.vue`、`BaseTabs.vue`（原包 `primevue/tab`、`tablist`、`tabpanel`、`tabpanels`、`tabs`）改用 Nuxt UI `Tabs` 家族，維持現有 5 檔拆分結構或視 Nuxt UI API 合理調整（若合併需確認呼叫端介面不受影響）
- [ ] 全部元件維持 44px 觸控邊界與 focus ring 視覺
- [ ] Vitest + Testing Library 補上行為測試：Dialog/Drawer 開關狀態與 emit、Pagination 頁碼變更 emit、Tabs 切換與可見面板內容
