# 11 — 拔除舊依賴與補丁

**What to build:** 所有模組完成替換後，移除不再被引用的 Bootstrap／PrimeVue 生態套件與補丁檔案，讓 `work/` 只剩單一樣式系統（Tailwind + Nuxt UI）。這張票只處理依賴拔除，不含視覺回歸驗證（見票 12），避免一張票同時扛「刪依賴」跟「全站像素比對」兩件事炸開範圍。

**Blocked by:** 07、08、09、10 — 所有模組替換完成

**Status:** done-as-scoped（PrimeVue／死依賴已拔除；Bootstrap／bootstrap-vue-next／`_component-patches.scss` 因 SelfCheck 仍在用刻意保留——2026-08-25 與使用者確認：SelfCheck 維持現狀運作，不排入停用/重寫排程，本票剩餘 4 項不是「延後」而是「不會做」，票視為完成）

- [x] 移除 PrimeVue 相關套件 — `primevue` 從 `package.json` 移除；`AppErrorProd.vue` 是全站唯一殘留直接 `import ... from "primevue/xxx"` 的檔案（票 02-06/08 都沒動到它，先前的假設「design-system 已在票 02-06 全數改用 Nuxt UI」不含這個檔案），已改用 `BaseButton`（design-system）+ 純 Tailwind/token 排版重寫；連帶移除 `src/modules/core/design-system/presets/bootstrap.ts`（PrimeVue PT preset）、`design-system/index.ts` 的 `PrimeVue`/`bootstrapPreset` export、`main.js` 的 `app.use(PrimeVue, ...)` 註冊、`patches/primevue+4.5.5.patch`（連帶的過時修補說明也一併從 `QueryDetailStationReportForm.vue` 註解移除）
- [x] 移除死依賴 `vue-multiselect`、`@vuepic/vue-datepicker` — 已確認全站零引用，`npm uninstall` 完成
- [x] 移除 6 個 working/prepare composable 測試檔裡殘留的 `vi.mock("bootstrap-vue-next", ...)`（`useToast` 早已改走 `useAppToast`/Nuxt UI，這幾個 mock 是遷移後留下的死代碼）
- [ ] **移除 `bootstrap`、`bootstrap-vue-next` 套件（`package.json` + lock file）— 做不到，非本票技術債，是 spec 既有的範圍衝突：**
  - `SelfCheck` 模組（`src/views/SelfCheck.vue`、`src/modules/selfCheck/components/SelfCheckTable.vue`）依 spec Out of Scope 明確排除在這次遷移外（「已規劃停用，不投入這次遷移的重寫成本，維持現有 Bootstrap/BVN/PrimeVue 實作直到停用」），目前仍是掛在 router 上的正式路由（`/self-check`），直接使用 `BContainer`/`BRow`/`BCol`/`BFormInput`/`BAvatar`/`BAlert`/`BFormRadioGroup` 等一串 BVN 元件
  - 拔掉 `bootstrap-vue-next` 套件會讓這些元件全部無法解析，直接讓 SelfCheck 頁面掛掉；拔掉 `bootstrap` CSS 則會讓 SelfCheck 失去所有視覺樣式（含 44px 觸控邊界、focus ring）
  - `_component-patches.scss` 同理不能刪：`.form-control`/`.form-select`/`.btn`/`.card`/`.modal-content` 這些 class 選擇器是 SelfCheck 的 BVN 元件在吃的高特異性覆寫（44px 高度、scanner-focused 高亮、focus ring token），刪掉會讓 SelfCheck 的 HMI 觸控/掃描槍聚焦樣式全部回退成 Bootstrap 預設藍色 focus ring 與非標準高度
  - `vite.config.js` 的 `BootstrapVueNextResolver()` 同理保留 — SelfCheck 仍靠它自動解析 `<B*>` 元件
  - 這不是「還沒做完」，而是這次遷移 spec 本身的既定決策（SelfCheck 排除在外但仍要正常運作）與本票字面目標（拔光 Bootstrap 生態）直接衝突。要解決只有兩條路：(a) 把 SelfCheck 也納入這次遷移範圍一併重寫（違反 spec 的 Out of Scope 決策），或 (b) 等 SelfCheck 真正停用/移除後才能拔 `bootstrap`/`bootstrap-vue-next`。這個決定不是本票該做的技術判斷，需要人決定要不要擴大這次遷移範圍
- [ ] `vite.config.js` 移除 `BootstrapVueNextResolver()` 及相關 unplugin-vue-components 設定 — 同上，因 SelfCheck 阻擋無法做
- [x] `npm run lint` / `npm run build` / `vitest run` 全數通過，確認移除後無殘留 import 或建置錯誤 — lint 僅剩 2 個與本票無關的既有錯誤（`dependency-cruiser.config.cjs`、`useSwitchShiftProgress.test.ts` 的 `no-undef`，非本次改動引入）；build 成功；`vitest run` 44 檔 316 測試全過
- [x] 全域搜尋確認無殘留 `bootstrap`、`primevue`、`BVN` 相關 import 或 class 名稱引用 — `primevue` 已零殘留（除 `.claude/rules/primevue.md` 文件路徑引用本身，該規範文件改寫是票 13 的範圍）；`bootstrap`/`bootstrap-vue-next` 殘留確認全部集中在 SelfCheck 模組，是預期中的必要殘留，非本票能清

**實作備註（供後續票券參考）：**

- `workbox.maximumFileSizeToCacheInBytes`（`vite.config.js`）原本設 4 MiB 並註記「票 11 拔除舊依賴後可調回預設值」，但因 Bootstrap/BVN 依上述原因無法拔除，bundle precache 仍 ~2.6 MiB、超過 workbox 預設 2 MiB 上限，這個設定值暫時無法調回，註解已更新說明原因與解除條件
- **2026-08-25 決定：不動 SelfCheck，讓它繼續用現有 Bootstrap/BVN/PrimeVue 運作，這次只處理遷移範圍內的四個模組。** 不另開「SelfCheck 停用/遷移」票。本票剩下的 4 個未完成項目（套件移除、`_component-patches.scss` 刪除、`vite.config.js` resolver 移除）因此是長期不會執行，不是暫緩——`bootstrap`/`bootstrap-vue-next`/`_component-patches.scss`/`BootstrapVueNextResolver()` 視為 SelfCheck 的固定依賴永久保留。若未來 SelfCheck 真的要停用/重寫，屆時可依原始 checklist 直接執行，技術上沒有其他阻礙。

**2026-08-25 後續更新：** 上述「不動 SelfCheck」的假設在實測後不成立——`nuxt-ui.css` 的 `layer(bootstrap)` 讓 Tailwind utilities 對所有一般宣告無條件贏過 Bootstrap，SelfCheck 的 `.nav-tabs`/`.btn-outline-primary` 等視覺被 Tailwind preflight 系統性歸零（見 `.scratch/selfcheck-nuxtui-migration/spec.md` 根因診斷）。SelfCheck 已依該 spec 完成 Nuxt UI 遷移，本票原本因 SelfCheck Out of Scope 而卡住的 4 個未完成項目（`bootstrap`/`bootstrap-vue-next` 套件移除、`_component-patches.scss` 清理、`vite.config.js` 的 `BootstrapVueNextResolver()` 移除）已全數補做完成，本票不再是 partially-blocked，SelfCheck Out of Scope 但書正式解除。
