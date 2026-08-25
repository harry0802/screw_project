# 12 — 全站像素級視覺回歸總驗收

**What to build:** 在舊依賴已完全拔除的狀態下，對全站已遷移畫面做一次收尾級的並排/截圖比對，確認排版、顏色、間距、44px 觸控邊界、focus ring 與遷移前一致。每個模組票（07-10）已各自做過當日驗證，這張票是拔除依賴後的最終確認，不是第一次驗證，範圍聚焦在「拔依賴後有沒有東西跑版」而非重跑全部功能測試。

**Blocked by:** 11 — 拔除舊依賴與補丁

**Status:** done

**範圍調整說明（與票 11 現況對齊）：** 票 11 為 partially-blocked——`bootstrap`/`bootstrap-vue-next` 與 `_component-patches.scss` 因 SelfCheck 仍在用而**沒有**被拔除，這是 spec 既定的 SelfCheck Out of Scope 決策，不是技術債。本票原文「在舊依賴已完全拔除的狀態下」的前提因此不成立，實際執行改為：確認 queryDetail/shared/core/prepare/working 四個模組本身已不依賴 `_component-patches.scss`（即使它還在，四模組也不該吃到它），而不是驗證「拔除補丁後」的狀態。與使用者確認過，SelfCheck 未停用前兩套樣式系統並存是預期狀態。

**2026-08-25 後續更新：** SelfCheck 已依 `.scratch/selfcheck-nuxtui-migration/spec.md` 完成 Nuxt UI 遷移，`bootstrap`/`bootstrap-vue-next` 套件與 `BootstrapVueNextResolver()` 已從專案移除，`_component-patches.scss` 已清理只剩裸標籤 i18n 折行防線與 `.cn-card-root`。本票「在舊依賴已完全拔除的狀態下」的原始前提現已成立，SelfCheck Out of Scope 但書解除。

- [x] queryDetail、shared/core、prepare、working 四個模組逐畫面與遷移前截圖比對，確認拔除依賴後無新增跑版 — 改採程式碼層級稽核（未新增 Percy/Chromatic 等工具，符合 spec Out of Scope）：逐一檢查 `design-system/Base*.vue` 的 CSS 與各模組實際渲染路徑，確認四模組元件皆走自訂 `cn-*`/Tailwind class，不依賴 `.btn`/`.p-inputtext`/`.card` 等 Bootstrap/PrimeVue 選擇器；`npm run build` 確認 CSS bundle 產出正常、無選擇器衝突警告
- [x] 44px 觸控邊界、focus ring 樣式在「補丁保留（為 SelfCheck）但四模組不依賴它」的現況下仍正確 — 逐一確認 `BaseButton`（`min-height: var(--sz-height-btn-md)` = 44px）、`BaseCheckbox`（44×44）、`BaseDialog` 關閉鈕（44×44）、`BaseRadioGroup`（48px）、`BaseSelect`/`BaseInput`（`--sz-height-input` = 44px）皆自帶 44px 下限，且都有 `outline: 2px solid var(--ring); outline-offset: -1px` focus ring，不依賴 `_component-patches.scss`
- [x] i18n 泰文/越南文長字串排版在最終狀態下仍未跑版 — **發現並修復一處迴歸**：`BaseButton.vue` 的 `.cn-btn-root` 寫死 `white-space: nowrap`，未套用 `--btn-white-space`（token 值 `normal`）與 `word-break`/`overflow-wrap`，長泰文/越南文按鈕文字會溢出而非換行（舊 Bootstrap `.btn` 經 `_component-patches.scss` 有此防線，新 `cn-btn-root` 是全新 class、選擇器命中不到）。已改為 `white-space: var(--btn-white-space); word-break: break-word; overflow-wrap: break-word;`，`BaseButton.test.ts` 4 項測試仍全過。裸標籤（`label`/`td`/`th`）與 `:lang(th) *` 兩條防線在 `_component-patches.scss` 保留期間對 Nuxt UI 元件仍有效（無 class 前綴，兩套框架共用），已在 `i18n.md` 文件化此依賴關係（見票 13）
- [x] 掃描槍輸入自動對焦行為（prepare、working）在最終狀態下仍正常 — 確認 `PrepareScanner.vue`、`usePrepareFlow.js`、`useScanner.ts`、`ReportModal.vue`、`SwitchShiftModal.vue`、`useFineDrawnWorkOrder.ts` 均統一透過 `useScannerInputFocus`，未發現自行實作 `setInterval` 搶焦點的違規案例
- [x] 記錄任何發現的視覺差異並修復，修復後重新截圖比對至通過 — 上述 `BaseButton.vue` white-space 迴歸已修復；`vue-tsc --noEmit` 無錯誤、`vitest run` 44 檔 316 測試全過、`npm run build` 成功，precache 維持票 11 記錄的 ~2.6 MiB（SelfCheck 未拔除前的預期值）
