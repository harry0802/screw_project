Status: ready-for-agent

# SelfCheck 模組遷移：Bootstrap/BootstrapVueNext → Tailwind CSS + Nuxt UI

Scope: `work/` 前端專案（Vue 3 + Vite）。純前端框架抽換，不涉及任何後端 API 變更。

## Problem Statement

`.scratch/ui-migration-tailwind-nuxtui/spec.md`（全站 Tailwind/Nuxt UI 遷移）明確把 SelfCheck 模組（`src/views/SelfCheck.vue`、`src/modules/selfCheck/**`）列為 Out of Scope，理由是「已規劃停用，不投入這次遷移的重寫成本」，維持 Bootstrap / BootstrapVueNext（BVN）現況直到停用。

這個假設在實測後不成立：`nuxt-ui.css` 把 Bootstrap 包進 `layer(bootstrap)`（刻意宣告在最前面 = 最低優先權，讓 Tailwind/Nuxt UI 能贏過新元件裡意外殘留的 Bootstrap class）。這代表 Tailwind 的 utilities layer 對所有一般（非 `!important`）宣告都無條件贏過 Bootstrap，不管選擇器特異性高低。用 Playwright 對 SelfCheck 實際頁面量測，證實這不是單一 class 撞名（如 `.container` 撞名 Tailwind 內建 `container` utility），而是系統性問題：`.nav-tabs`/`.nav-link`/`.btn-outline-primary` 的 `border`/`padding`/`margin` 全部被 Tailwind preflight 的 universal selector（`*{border-width:0;margin:0;padding:0}`）歸零。現場操作人員回報的症狀（機台分頁 A01~A26 失去 tab 外觀、按鈕排版跑掉、`BContainer` 版面被裁到左上角）都源自這個根因。

逐一 patch 撞名 class 沒有終點，SelfCheck 仍是一個每天在用的 production 畫面（自主檢驗流程），不能長期停留在「跟主框架搶 CSS 優先權、隨時可能因為其他模組新增的 Tailwind class 而跑版」的狀態。

## Solution

把 SelfCheck 模組從 Bootstrap/BVN 遷移到專案既有的 Nuxt UI 設計系統（`core/design-system/` 下已驗證過的 20 個 `BaseXxx` 元件），完全比照 `ui-migration-tailwind-nuxtui` 遷移案對 `prepare`/`working`/`queryDetail` 三個模組採用的手法與元件對應。遷移完成後同時解除 `ui-migration-tailwind-nuxtui` 的 issue 11（拔除 Bootstrap/BVN 依賴）目前唯一的 partially-blocked 原因，讓該遷移案真正收尾。

視覺要求：跟其餘已遷移模組看齊即可，不追求與 Bootstrap 版本像素級一致（機台分頁從「換行」變成「橫向捲動」是可接受的等效實作，`BaseTabList` 本身設計如此）。

## User Stories

1. As a 現場操作人員, I want SelfCheck 的分類/廠區按鈕群（打頭/輾牙/夾尾、各廠區代號）在選項變多時能正常換行, so that 按鈕不會被裁切或擠出畫面外
2. As a 現場操作人員, I want SelfCheck 的機台分頁列（A01~A26）維持清楚的分頁視覺（邊框、active 底線、可點擊範圍）, so that 我能快速找到並點選正確機台
3. As a 現場操作人員, I want 掃描員工/工單 QRCode 後的版面（工單資訊六欄、頭像列、量測表格）維持跟現在一樣的排版與配色, so that 我不需要重新適應介面
4. As a 現場操作人員, I want 量測表格裡通過/超標的數值繼續用綠色/紅色區分, so that 我能一眼判斷量測結果是否合格
5. As a 現場操作人員, I want 掃描槍輸入的自動對焦行為在元件庫替換後維持正常, so that 掃描流程不會因為底層框架改變而卡住或漏讀
6. As a 現場操作人員, I want 連續輸入 5 格量測值後自動送出並跳回第一格, so that 我可以不中斷地連續量測下一組工件
7. As a 前端工程師, I want SelfCheck 直接重用 `core/design-system/` 已驗證過的 `BaseXxx` 元件（`BaseSelectButton`、`BaseTabs`、`BaseInputNumber`、`BaseInput`）與 `shared/components/PersonAvatar.vue`, so that 不需要為這次遷移新造任何元件，維持「一個元件庫」的現況
8. As a 前端工程師, I want 量測值的讀取/清空邏輯從「直接操作 DOM `element.value`」改成「讀寫響應式 state」, so that 底層輸入元件換成 Reka UI 的 `NumberField`（逐字輸入不保證同步真實 DOM value）後行為仍然正確
9. As a 系統維護者, I want 這次遷移完成後移除 `bootstrap`、`bootstrap-vue-next` 套件與 `App.vue` 裡已無實際消費者的 `<BOrchestrator />`, so that 全站不再有兩套 CSS 優先權互搶的風險，套件體積也降低
10. As a 系統維護者, I want `_component-patches.scss` 逐條分類後只刪除純 Bootstrap/PrimeVue 遺留規則, so that 其他模組仍依賴的裸標籤 i18n 折行防線（`td`/`th`/`label`/`:lang(th)`）與 `BaseCard` 邊框陰影規則不會被誤刪
11. As a 系統維護者, I want `.claude/rules/primevue.md`、`frontend-dev-v2.md`、`architecture.md`、`design-system-colors.md`、`i18n.md` 五份規範文件裡「SelfCheck 例外」的敘述全部移除, so that 這些每次對話都會載入的強制規則不會誤導之後的 AI 協作或新人開發
12. As a 專案負責人, I want `.scratch/ui-migration-tailwind-nuxtui` 的 issue 11 與 12 補記一筆「SelfCheck 已遷移、Out of Scope 解除」, so that 遷移案的歷史紀錄跟實際狀態一致

## Implementation Decisions

- **元件對應**（全部沿用既有 `BaseXxx`，不新造元件）：
  - `BContainer`/`BRow`/`BCol` → 原生 `div` + Tailwind `container mx-auto` / `grid`/`flex`
  - `BAvatar` + badge 關閉鈕 → 直接重用 `@/modules/shared/components/PersonAvatar.vue`（`removable` + `@remove`，`prepare`/`working` 已在用同一顆元件）
  - `BAlert`（掃描提示／查無資料） → 純 `<div role="alert">` + scoped CSS token，比照 `prepare/components/PrepareEntryModal.vue` 的 `.entry-modal__alert` 寫法
  - 隱藏的 QRCode `BInput` → 純原生 `<input>`，比照 `prepare/components/PrepareScanner.vue`（`position:fixed; top:-9999px` 隱藏、ref 直接給 `useScannerInputFocus`）
  - `BFormRow`+`BFormGroup`+`BFormInput(plaintext)`（工單資訊六欄） → 就地寫 `<label>` + `BaseInput plaintext`，比照 `working/components/WorkingInfoField.vue` 的排法但不跨模組 import（只有兩處用到，未達 AHA 第三次重複門檻）
  - `BFormRadioGroup buttons`（category、factoryArea） → `BaseSelectButton`（本身已 `flex-wrap`）
  - `BTabs`/`BTab`（機台選擇） → `BaseTabs` + `BaseTabList` + `BaseTab`，`v-model="machine"` 直接綁機台代號（`eci01`），移除原本的 index 反查邏輯
  - `BImg` → 原生 `<img>` + `class="max-w-full h-auto"`
  - `SelfCheckTable.vue` 的 `<table class="table table-sm table-bordered table-hover caption-top">` → 語意化 `<table>` + scoped CSS，邊框改用 `box-shadow: inset 0 0 0 var(--border-thin) var(--border)`（跟 `BaseInput.vue`/`BaseInputNumber.vue` 已用過的手法一致，避開 Bootstrap `!important` 反轉排序打不贏的坑）
  - 5 個量測輸入的 `BFormInput` → `BaseInputNumber`，保留 `data-inspection-item`/`data-input="homnreen-input"` 兩個 data attribute（靠 `v-bind="$attrs"` 透傳，供 focus 導航用）
- **`useSelfCheckFlow.ts` 邏輯調整**：
  - `setMachineByIndex(index)` 改成直接接收機台代號，因為 `BaseTabs` 的 `v-model` 直接是值而非 index
  - `submitMeasurement`/`focusNext` 不再用 `document.querySelectorAll('[data-input="homnreen-input"]')` 讀寫 `element.value`（Reka UI 的 `NumberField` 逐字輸入不保證同步 DOM `.value`），改成讀寫已經是響應式的 `item.measurement_value1~5`；`document.querySelectorAll` 只保留給「移動 focus」這個正當的 DOM 操作
- **依賴清理**（完成 `ui-migration-tailwind-nuxtui` issue 11）：
  - 移除 `package.json`/`package-lock.json` 的 `bootstrap`、`bootstrap-vue-next`
  - `src/main.js` 移除 `createBootstrap()` 註冊；`src/App.vue` 移除 `<BOrchestrator />`（目前已無任何 Modal 消費者）
  - `nuxt-ui.css` 移除 `layer(bootstrap)` 的兩個 `@import`，同時撤掉先前為過渡期打的 `.container` unlayered 補丁（Bootstrap 拔除後這個撞名問題自然消失）
  - `_component-patches.scss` 逐條分類：保留裸標籤 i18n 折行防線（`td`/`th`/`label`/`:lang(th) *`，這些是 unlayered、兩套框架共用）與 `.cn-card-root` 那條，刪除其餘只認 Bootstrap/PrimeVue class 的規則；動手前先 grep 確認每個 selector 是否還有消費者
  - `vite.config.js` 的 `maximumFileSizeToCacheInBytes` 覆寫值改回 workbox 預設
- **規範文件同步更新**：`.claude/rules/primevue.md`、`frontend-dev-v2.md`、`architecture.md`、`design-system-colors.md`、`i18n.md` 移除「SelfCheck 例外」相關段落；`.scratch/ui-migration-tailwind-nuxtui/issues/11-remove-legacy-dependencies.md`、`12-final-visual-regression-sweep.md` 補記 SelfCheck 已遷移完成

## Testing Decisions

- **唯一自動化測試縫**：`useSelfCheckFlow.ts`。這是唯一有邏輯變動的地方（機台選擇從 index 查表改直接綁值、量測送出從讀 DOM `.value` 改讀響應式 state），比照 `usePersonnelManagement.test.ts`/`useWorkingFlow.test.ts` 的既有慣例，用 Vitest + MSW 隔離網路邊界，只驗證可觀察行為（送出的 API payload、v-model 綁定結果），不斷言內部呼叫細節，依循 `.claude/rules/vitest-testing-principle.md`。
- **`SelfCheck.vue`/`SelfCheckTable.vue`：人工瀏覽器驗證**，不新增元件測試——純粹是元件庫替換（Bootstrap → 已在 `ui-migration-tailwind-nuxtui` 遷移案驗證過的 `BaseXxx`），沒有新邏輯。跟原遷移案「其餘畫面走人工驗證、不新增自動化測試」的決策一致。
- 驗證項目沿用原遷移案的清單：(a) 遷移前後視覺等效（非像素級）、(b) 44px 觸控邊界／focus ring（`BaseSelectButton`/`BaseTabs`/`BaseInputNumber` 已內建）、(c) 掃描槍輸入自動對焦行為正常、(d) 連續輸入 5 格量測值自動送出並跳格。
- `npx vue-tsc --noEmit`、`npx vitest run`、`npm run build` 作為最低限度靜態檢查。

## Out of Scope

- **i18n key 抽取**：SelfCheck 現有中文字串全部是硬編碼，這是遷移前就存在的狀態，跟這次「修樣式衝突」無關，不在此次處理
- **`services/api.ts` 的後端呼叫邏輯/參數**：不變更任何 API 合約
- **像素級視覺一致**：跟其餘已遷移模組的視覺語言看齊即可（機台分頁「換行→橫向捲動」是可接受的等效實作）
- **新增視覺回歸測試工具**（Percy、Chromatic 等）：延續原遷移案的決策，不為此建置新基礎設施
- **任何 Laravel/後端 API 變更**

## Further Notes

- 這份 spec 是 `ui-migration-tailwind-nuxtui` 遷移案 Out of Scope 決策的**修正**，起因是實測發現「Bootstrap/BVN 與 Tailwind/Nuxt UI 並存」在 CSS Cascade Layers 下並不穩定（Tailwind layer 優先權高於 `layer(bootstrap)`），而非單純的美觀考量。
- 根因診斷過程：用 Playwright 對 SelfCheck 實際頁面的 `.container`、`.nav-tabs`、`.nav-link`、`.btn-outline-primary` 做 `getComputedStyle` 量測，證實 border/padding/margin 被 Tailwind preflight 的 universal selector 歸零，非個案。
- 遷移完成後，`ui-migration-tailwind-nuxtui` 的 issue 11（拔除 Bootstrap/BVN 依賴）與 issue 12（全站視覺回歸總驗收）的 SelfCheck Out of Scope 但書可以正式解除，兩份文件需要補記這個狀態變化。
