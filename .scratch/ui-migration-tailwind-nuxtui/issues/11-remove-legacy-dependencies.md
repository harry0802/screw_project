# 11 — 拔除舊依賴與補丁

**What to build:** 所有模組完成替換後，移除不再被引用的 Bootstrap／PrimeVue 生態套件與補丁檔案，讓 `work/` 只剩單一樣式系統（Tailwind + Nuxt UI）。這張票只處理依賴拔除，不含視覺回歸驗證（見票 12），避免一張票同時扛「刪依賴」跟「全站像素比對」兩件事炸開範圍。

**Blocked by:** 07、08、09、10 — 所有模組替換完成

**Status:** ready-for-agent

- [ ] 移除 `bootstrap`、`bootstrap-vue-next` 套件（`package.json` + lock file）
- [ ] 移除 PrimeVue 相關套件（design-system 已在票 02-06 全數改用 Nuxt UI）
- [ ] 移除死依賴 `vue-multiselect`、`@vuepic/vue-datepicker`（已確認全站無任何檔案引用）
- [ ] 刪除 `src/modules/core/design-system/presets/bootstrap.ts`
- [ ] 刪除 `src/modules/core/design-system/styles/_component-patches.scss`
- [ ] `vite.config.js` 移除 `BootstrapVueNextResolver()` 及相關 unplugin-vue-components 設定
- [ ] `npm run lint` / `npm run build` / `vitest run` 全數通過，確認移除後無殘留 import 或建置錯誤
- [ ] 全域搜尋確認無殘留 `bootstrap`、`primevue`、`BVN` 相關 import 或 class 名稱引用
