# 03 — design-system 批次 B：選擇與日期元件

**What to build:** `core/design-system/` 下 4 個包裝 PrimeVue 的選擇/日期類元件改用 Nuxt UI 對應元件重新實作，對外介面不變。

**Blocked by:** 01 — Nuxt UI 安裝與色彩 token 橋接

**Status:** done

- [x] `BaseCombobox.vue`（原包 `primevue/autocomplete`）改用 Nuxt UI `InputMenu`/`Combobox` 或等效元件
- [x] `BaseSelectButton.vue`（原包 `primevue/selectbutton`）改用 Nuxt UI 對應元件
- [x] `BaseRadioGroup.vue`（原包 `primevue/radiobutton` + `radiobuttongroup`）改用 Nuxt UI `RadioGroup`
- [x] `BaseDatePicker.vue`（原包 `primevue/datepicker`）改用 Nuxt UI `Calendar`/`DatePicker` 或等效元件（注意 `@vuepic/vue-datepicker` 是死依賴，與此無關，不要誤引入）
- [x] 4 個元件皆維持 44px 觸控邊界與 focus ring 視覺
- [x] Vitest + Testing Library 補上行為測試：v-model 雙向綁定、disabled/invalid 狀態呈現、emit 事件觸發

**實作備註（供後續票券參考）：**

- Nuxt UI 沒有直接對應 PrimeVue `SelectButton`（單選按鈕組）的元件，改直接用 `reka-ui`（Nuxt UI
  底層引擎，`@nuxt/ui` 的 transitive dependency，已在 lockfile 內）的 `ToggleGroupRoot`/
  `ToggleGroupItem` 原語自己封裝＋全套自訂 CSS，行為語意（single-select toggle）與 PrimeVue
  版本一致。**ToggleGroup 的 `:value` 必須用陣列 index 當 key，不能用 `String(value)`**——
  沒給 `optionValue` 時 model 是整個選項物件，`String(object)` 全部塌縮成
  `"[object Object]"`，會讓每個選項的 key 撞在一起、永遠只能選到第一個（code review 抓到後已修正，
  見 `BaseSelectButton.vue` 的 `keyOf`/`selectedKey`）。
- `BaseCombobox.vue` 改用 Nuxt UI `InputMenu`，`mode` 依 `forceSelection` 切換：`forceSelection`
  為 `true` 時用 `mode="combobox"`（強制選單內選項），為 `false` 時用 `mode="autocomplete"`
  （modelValue 直接變成打字當下的字串，對應遷移前 PrimeVue `force-selection:false` 的「自由輸入」
  語意）。`serverSideSearch` 用 `ignore-filter` 關掉 InputMenu 內建的 client 端過濾，搭配
  `v-model:search-term` watch 後 emit `search` 事件。
  - **已知取捨**：`autocomplete` 模式下 InputMenu 不會顯示選項打勾標記（`combobox` 模式才有），
    影響範圍是 `ReportModal.vue` 兩個 `force-selection="false"` 的手動輸入欄位——這是刻意選擇
    （為了保留「打字當下 model 即時更新」這個更重要的行為，若改用 `combobox` + `createItem` 需要
    使用者額外選取「新增」項目才會提交，UX 倒退更多），不算 bug。
  - Chevron 展開動畫的 `data-state` 是掛在 InputMenu 的 `trailing`（觸發下拉的按鈕）slot 上，
    不是 `base`（輸入框本體）——CSS 選錯節點會讓動畫變成永遠不轉動的死 CSS（code review 抓到後
    已修正）。
- `BaseDatePicker.vue` 沒有現成的 Nuxt UI「輸入框+彈出日曆」單一元件可用（`InputDate` 是純鍵盤輸入
  的 `DateField`，沒有下拉日曆），改用 `Popover` + `Calendar`（`@internationalized/date` 的
  `CalendarDate` negotiataion）+ 兩個 `BaseInputNumber`（時、分）手動組裝，等效實作。時間精度只到
  分鐘。`showTime` 為 `false` 時只顯示日期，呼叫端不再需要傳 `hour-format`/`date-format`
  （格式已內部固定為 `YYYY/MM/DD`／`YYYY/MM/DD HH:mm`，呼叫端唯一使用場景
  `QueryDetailStationReportForm.vue` 已同步移除這兩個死 prop）。
  - 尚未選過日期時只調時、分欄位，fallback 基準日一律用「今天」（`baseDate()`），不要跟日曆的
    fallback 各自 `new Date()`／`new Date(0,0,0,0,0)`——两邊 fallback 不一致會讓「只調時間」
    這個操作在 UI 上顯示今天日期，但日曆本身沒有任何格子被標記選取，資料與畫面對不上
    （code review 抓到後已修正）。
- `PrepareDevSearch.vue` 呼叫 `BaseCombobox` 時原本帶了 PrimeVue AutoComplete 專屬的
  `:virtual-scroller-options="{ itemSize: 50 }"`，遷移後 Nuxt UI `InputMenu` 沒有這個 prop，
  會透過 `v-bind="attrs"` 落地成無意義的 DOM attribute（不報錯但完全不生效）——已移除；
  這個下拉選單的選項數量不大，不需要 Nuxt UI `InputMenu` 自己的 `virtualize` prop 替代。
- `vitest.config.ts` 新增 `unplugin-vue-components`（`dirs: []`，只靠 `resolvers` 逐檔解析）
  + `unplugin-icons`，讓 `BaseCombobox`/`BaseDatePicker` 用到的全域 `<ILucideXxx>` 圖示元件在
  測試環境也能解析（先前批次 A 沒有元件用到這類全域圖示，沒踩到這個設定缺口）。
- Nuxt UI `RadioGroup`/`InputMenu` 等元件在 jsdom 測試環境下，選取狀態的 `getByRole(..., { name })`
  比對容易因為第三方套件本身的 a11y name 計算時機問題而不穩定（如 reka-ui `Radio.vue` 用
  `document.querySelector` 同步讀取 sibling `<label for>` 的 `innerText`，在 jsdom 底下不一定
  即時可靠）——改用 `getByLabelText` 或先確認彈出層真的展開（`findByRole('dialog')`）再查詢，
  不要依賴 `getByRole` 的 `name` 選項比對選取狀態。
