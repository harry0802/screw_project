# 02 — design-system 批次 A：基礎表單輸入元件

**What to build:** `core/design-system/` 下 5 個包裝 PrimeVue 的基礎輸入元件改用 Nuxt UI 對應元件重新實作，對外 props/emits/v-model 介面不變，讓所有引用它們的業務畫面不需要跟著改動呼叫方式。

**Blocked by:** 01 — Nuxt UI 安裝與色彩 token 橋接

**Status:** done

- [x] `BaseInput.vue`（原包 `primevue/inputtext`）改用 Nuxt UI `Input`
- [x] `BaseInputGroup.vue`（原包 `primevue/inputgroup`）改用 Nuxt UI 對應群組元件（`FieldGroup`）
- [x] `BaseInputNumber.vue`（原包 `primevue/inputnumber`）改用 Nuxt UI `InputNumber` 或等效實作
- [x] `BaseTextarea.vue`（原包 `primevue/textarea`）改用 Nuxt UI `Textarea`
- [x] `BaseSelect.vue`（原包 `primevue/select`）改用 Nuxt UI `Select`
- [x] 5 個元件皆維持 44px 觸控邊界與 focus ring 視覺（沿用 token，不套用 Nuxt UI 預設外觀）
- [x] Vitest + Testing Library 補上行為測試：v-model 雙向綁定、disabled/invalid 狀態呈現、emit 事件觸發（`getByRole`/`getByText`，不斷言 class/內部實作）

**實作備註（供後續票券參考）：**

- 專案先前完全沒有元件層級測試（只有純函數測試），這張票補裝了 `@testing-library/vue`、
  `@testing-library/user-event`、`@testing-library/jest-dom`，並讓 `vitest.config.ts` 也加上
  `@nuxt/ui/vite` 的 `ui()` plugin（跟 `vite.config.js` 同設定，關掉 autoImport/components）——
  否則 `@nuxt/ui/components/*.vue` 內部 `import theme from "#build/ui/xxx"` 這個虛擬模組在
  vitest 底下解不到。`vitest.setup.ts` 另外 polyfill 了 `hasPointerCapture` /
  `setPointerCapture` / `releasePointerCapture` / `scrollIntoView`——jsdom 沒實作這幾個
  Pointer Events API，Reka UI（USelect/UInputNumber 等）的互動邏輯會直接噴 TypeError。
- `BaseInput`/`BaseTextarea`/`BaseInputNumber`/`BaseSelect` 的 Nuxt UI 根節點都是一層
  `display:contents` 的 wrapper div（`.cn-field-wrap`），PrimeVue 版本沒有這層——`BaseInputGroup`
  的 flex 排版規則因此要往下穿一層才吃得到真正的可視元素，見該檔案 CSS 註解。
- `BaseInputNumber`：Nuxt UI `InputNumber` 沒有 PrimeVue 的 inline `suffix`/`prefix`（把單位字串
  直接接進 input value），改用外層 relative 容器 + 絕對定位裝飾字的「等效實作」，數值本身保持
  純數字。increment/decrement 兩顆按鈕用 CSS Grid（`data-slot` 選擇器）疊成一欄，不需要額外包 DOM。
- `BaseSelect` 改成泛型元件（`generic="T extends object | string | number"`），才能讓
  `#option`/`#optiongroup` slot 與 `option-disabled` callback 對業務畫面保留原本的強型別（如
  `option.eci01`），行為對齊原本 PrimeVue 版本。群組標頭（`option-group-label`/
  `option-group-children`）刻意不用 Nuxt UI 原生的 `type:'label'`（那個只能純文字、不吃 slot），
  改成「disabled 的一般項目」讓它照樣走 `#item` slot，才保得住 `#optiongroup` 可以放互動內容
  （如摺疊按鈕）的能力。v-model 型別維持 `unknown`（跟遷移前一致）——沒給 `option-value` 時
  model 是整個選項物件，有給時是某個欄位的原始值，這個依 prop 值决定的條件型別 Vue 泛型元件表達不出來。
- `npm run build` 這次會失敗在 `vite-plugin-pwa` 的 workbox 2 MiB 單檔 precache 上限（新舊兩套
  元件庫暫時並存，主 bundle 從 ~2.08MB 漲到 ~2.31MB）——已把 `maximumFileSizeToCacheInBytes` 暫時
  調到 4 MiB（`vite.config.js`），票 11 拔除 Bootstrap/PrimeVue 依賴後應該調回預設值再確認實際大小。
