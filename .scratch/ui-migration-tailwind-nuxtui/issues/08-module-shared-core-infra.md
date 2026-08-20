# 08 — 低風險模組替換：shared / core 基礎設施畫面

**What to build:** 共用元件與 App 層級的 BVN／Bootstrap 依賴改用 Nuxt UI／Tailwind。這批檔案分散在全站各處被引用，優先於業務模組（prepare/working）處理，確保底層元件先穩定。

**Blocked by:** 02、03、04、05、06 — design-system 批次 A-E 全部完成

**Status:** ready-for-agent

- [ ] `src/App.vue`：移除全域註冊的 `BOrchestrator`、`BSpinner`，改用對應的 layout/loading 實作
- [ ] `src/modules/core/design-system/AppErrorDev.vue`、`AppErrorProd.vue`：移除 `BRow`/`BCol`，改用 Tailwind grid/flex
- [ ] `src/components/AppError.vue`：移除 Bootstrap utility class
- [ ] `src/components/KeyboardPad.vue`：移除 `form-control`/`form-label` 等 Bootstrap class
- [ ] `src/devtools/DevPanel.vue`：移除 `btn`/`row` 等 Bootstrap class
- [ ] `src/layouts/AuthLayout.vue`：移除 Bootstrap utility class
- [ ] `src/modules/shared/components/PersonAvatar.vue`、`ScannerTrigger.vue`：移除 Bootstrap utility class
- [ ] `src/modules/shared/components/PwaInstallBanner.vue`：`BButton` 改用 Nuxt UI `Button`
- [ ] 排版、顏色、間距、44px 觸控邊界、focus ring 與遷移前一致
- [ ] 當天在實機/平板上跑過一次涉及這些共用元件的操作流程驗證（如錯誤畫面、PWA 安裝提示）
