Status: ready-for-agent

# 前端樣式系統遷移：Bootstrap + BootstrapVueNext + PrimeVue Unstyled → Tailwind CSS + Nuxt UI v4

Scope: `work/` 前端專案（Vue 3 + Vite）。純前端框架抽換，不涉及任何後端 API 變更。

## Problem Statement

`work/` 目前的樣式系統是 Bootstrap 5 + BootstrapVueNext（BVN）與 PrimeVue（Unstyled 模式 + 自製 `presets/bootstrap.ts` 對齊 Bootstrap 視覺）雙軌並存。開發者反映 Bootstrap 的高特異性 class 難以覆寫、常需要 `:deep()` 或額外補丁（`_component-patches.scss`）硬幹樣式；BVN 元件本身功能陽春、客製化空間小；且 Bootstrap 的預設視覺風格不符合團隊想要的現代簡潔美學。另一方面，團隊原本考慮繼續深化 PrimeVue（Aura 主題或 `tailwindcss-primeui`），但在評估過程中確認 PrimeTek 已將 PrimeVue 未來版本（5+）轉為商業授權（每開發者 $599 起，官方 repo 已封存、開發轉移至 PrimeUI 品牌），僅 PrimeVue 4（現用版本）永久維持 MIT。繼續投入 PrimeVue 生態等於把長期樣式系統賭在一個未來可能收費或停止更新的套件上。

## Solution

以 Tailwind CSS 為底層 utility 系統，元件庫改用 **Nuxt UI v4**（Tailwind CSS + Reka UI 組成，MIT 全開源免費，125+ 元件，官方支援獨立 Vue + Vite 專案，透過 `@nuxt/ui/vite` plugin 與 `@nuxt/ui/vue-plugin` 整合），完全取代 Bootstrap、BootstrapVueNext 與 PrimeVue。遷移分四階段、預計 3-4 週完成：

1. **design-system 骨幹重建**：現有 `core/design-system/` 下 20 個 `BaseXxx` 封裝元件，改用 Nuxt UI 對應元件重新實作，內部樣式全面改寫成 Tailwind class；`_primitives.scss` 既有色彩 SSOT（`$design-tokens` map）直接映射進 Nuxt UI 的 `--ui-*` 語意 token 系統，確保換色 SOP 仍是「改一個地方、全站連動」。
2. **分模組替換**：依風險由低到高分批替換業務畫面，每個模組替換完成當天即在實機/平板上做一次操作流程驗證，不集中到最後才測。
3. **整合回歸 + 拔除舊依賴**：所有模組替換完成後，移除 `bootstrap`、`bootstrap-vue-next` 套件，順手清除未使用的死依賴 `vue-multiselect`、`@vuepic/vue-datepicker`；逐畫面比對遷移前後視覺是否一致（像素級：排版、顏色、間距、44px 觸控邊界、focus ring）；同步改寫 `.claude/rules/primevue.md`、`design-system-colors.md`、`i18n.md` 三份與舊架構綁定的規範文件。
4. **觀察期 buffer**：完成後保留一週不排新功能開發，現場若回報異常可快速處理。

視覺要求：這次遷移**不做任何視覺改版**，遷移後畫面必須與遷移前 pixel 級一致，只是底層實作從 Bootstrap/PrimeVue 換成 Tailwind/Nuxt UI。

## User Stories

1. As a 前端工程師, I want Bootstrap／BootstrapVueNext 的樣式與元件全面替換成 Tailwind CSS + Nuxt UI, so that 之後客製化樣式時不用再跟 Bootstrap 的高特異性與 `!important` 對抗
2. As a 前端工程師, I want design-system 骨幹（20 個 `BaseXxx` 元件）先於業務畫面重建完成並驗證, so that 後續每個模組的替換都是套用已驗證過的元件，而不是邊做元件邊做業務畫面
3. As a 現場操作人員, I want 遷移後畫面的排版、顏色、間距、觸控範圍與遷移前完全一致, so that 我不需要重新適應介面，也不會因為誤觸而影響生產
4. As a 現場操作人員, I want 掃描槍輸入的自動對焦行為（`useScannerInputFocus`）在元件庫替換後維持正常, so that 掃描流程不會因為底層框架改變而卡住或漏讀
5. As a 系統維護者, I want 遷移完成後移除 `bootstrap`、`bootstrap-vue-next`、`vue-multiselect`、`@vuepic/vue-datepicker` 這些不再使用或已死的依賴, so that 套件體積與潛在的安全更新負擔降低
6. As a 系統維護者, I want 遷移過程不引入 PrimeVue 新版或任何已知會走向商業授權的套件, so that 之後不會面臨突然要繳授權費或被鎖在舊版本的風險
7. As a 系統維護者, I want `.claude/rules/primevue.md`、`design-system-colors.md`、`i18n.md` 三份規範文件同步更新成 Nuxt UI + Tailwind 的寫法, so that 之後的 AI 協作或新人開發不會照著已經失效的 Bootstrap/PrimeVue 規範寫程式
8. As a 前端工程師, I want 現有的色彩 SSOT（`_primitives.scss` 的 `$design-tokens`）直接映射進 Nuxt UI 的 `--ui-*` 語意 token, so that 換色的 SOP 保持只改一個地方就能全站連動，不因為換框架而多出第二套色彩來源
9. As a 前端工程師, I want 目前使用 BootstrapVueNext 元件（`BModal`／`BTable`／`BFormInput`／`BCard` 等，共 16 個檔案）的畫面改用 Nuxt UI 對應元件重寫, so that 全站不再同時依賴兩套元件庫
10. As a 前端工程師, I want 每個模組替換完成當天就在實機/平板上跑過一次操作流程, so that 問題能在模組範圍內被抓到，不會累積到最後整合階段才發現
11. As a 前端工程師, I want 表格類元件（如 prepare 模組主表格）延用既有的 TanStack Table 邏輯，只替換外層樣式容器, so that 剛完成的 TanStack Table 重構成果不被推翻重做
12. As a 開發者, I want 拔除 Bootstrap 相關套件前先完成全畫面的視覺比對（遷移前後並排/截圖比對）, so that 能在正式拔除前抓出任何非預期的視覺跑版
13. As a 專案負責人, I want 遷移完成後保留一週觀察期、不安排新功能開發, so that 上線後如果現場回報異常，團隊有餘裕快速修復而不被其他工作打斷
14. As a 前端工程師, I want SelfCheck 模組排除在這次遷移範圍外, so that 不會為了一個即將停用的模組投入重寫成本
15. As a 前端工程師, I want 換到 Nuxt UI 後元件仍維持可控的客製化能力（不是被迫套用 Nuxt UI 預設外觀）, so that 現有工廠 HMI 的視覺規範（44px 觸控邊界、focus ring 樣式等）可以完整保留
16. As a 前端工程師, I want `_component-patches.scss` 這類為了壓制 Bootstrap 高特異性而寫的補丁, so that 遷移後可以直接刪除，不需要再維護

## Implementation Decisions

- **元件庫選型**：捨棄 PrimeVue（因未來版本商業授權風險）與純 shadcn-vue（元件覆蓋度與官方資源較弱），改用 **Nuxt UI v4**：Tailwind CSS + Reka UI 底層、MIT 授權、官方 125+ 元件全免費、官方文件支援獨立 Vue + Vite 專案安裝方式。
- **安裝方式**：`vite.config.ts` 加入 `@nuxt/ui/vite` plugin，搭配 `@nuxt/ui/vue-plugin` 註冊為 Vue plugin（非 Nuxt 專案的官方標準用法）。
- **design-system 層**：`core/design-system/` 下的 20 個 `BaseXxx` 元件全部改為包裝對應的 Nuxt UI 元件；原本包裝 PrimeVue（`Select`、`DatePicker`、`AutoComplete` 等）與 BVN 的邏輯一併替換。`presets/bootstrap.ts`（PrimeVue PT preset）整份移除，改為 Nuxt UI 的 `app.config.ts` 主題設定檔。
- **色彩 token 映射**：`_primitives.scss` 的 `$design-tokens` map 維持為唯一色彩來源，新增一層把既有語意 token（`color-primary`、`color-destructive` 等）對應到 Nuxt UI 的 `--ui-*` 命名（如 `--ui-primary`），透過 `app.config.ts` 或 CSS variable override 完成，不建立第二套色票來源。
- **BVN 元件替換**：現有 16 個使用 BVN 元件（`BModal`、`BTable`、`BFormInput`、`BCard` 等）的檔案，改用 Nuxt UI 對應元件（`Modal`、`Table`、`Input`、`Card`）或既有的 `BaseXxx` 封裝。其中涉及 TanStack Table 的表格畫面（prepare 模組已完成 TanStack Table 重構），只替換外層樣式容器，不動資料層與互動邏輯。
- **替換順序**：先處理只有 Bootstrap utility class（`row`/`col-`/`d-flex`/`btn-` 等）、沒有 BVN 元件依賴的模組作為練手與驗證流程；再處理 BVN 元件較密集的模組（working、prepare）。SelfCheck 模組排除在替換範圍外。
- **依賴清理**：遷移完成後移除 `bootstrap`、`bootstrap-vue-next`；順手移除確認無任何檔案使用的死依賴 `vue-multiselect`、`@vuepic/vue-datepicker`；刪除 `_component-patches.scss`（原本用於壓制 Bootstrap `:focus` 特異性，Tailwind 架構下不再需要）。
- **規範文件同步更新**：
  - `.claude/rules/primevue.md` → 改寫為 Nuxt UI 客製化準則（沿用原本「行為交給框架、視覺自己刻」的心智模型，但對象從 PrimeVue PT 改成 Nuxt UI 的 `app.config.ts` / slot props）
  - `.claude/rules/design-system-colors.md` → 新增 Nuxt UI `--ui-*` token 映射章節，SSOT 仍是 `_primitives.scss`
  - `.claude/rules/i18n.md` → CSS 排版防禦章節裡寫死的 `.btn`、`.badge` class 選擇器改為 Nuxt UI 對應的 class 名稱
- **時程與階段**：3-4 週，分四階段：(1) design-system 骨幹重建與獨立驗證；(2) 分模組替換＋當日實機驗證；(3) 整合回歸＋拔除 Bootstrap／BVN／PrimeVue 相關依賴＋像素級視覺比對＋規範文件更新；(4) 一週觀察期，不排新功能開發。

## Testing Decisions

- **好測試的標準**：只驗證可觀察行為（v-model 是否正確雙向綁定、disabled/invalid 狀態是否呈現、emit 事件是否觸發），不斷言 DOM 實作細節（class 名稱、內部是否呼叫了 Nuxt UI 的哪個 prop），依循 `.claude/rules/vitest-testing-principle.md`。
- **唯一自動化測試縫**：`core/design-system/` 的 20 個 `BaseXxx` 元件。這是全站最高點的縫——測過這層，所有引用它們的業務畫面理論上不需要逐一補測試，因為業務邏輯本身完全沒有變更，只是底層元件庫替換。使用 Vitest + Testing Library，比照專案既有的測試慣例（`getByRole`/`getByText`，不用 class selector）。
- **其餘畫面：人工瀏覽器/實機驗證**，不新增自動化測試——27 個動 Bootstrap class、16 個重寫 BVN 元件的業務畫面沒有邏輯變更可測，純粹是視覺/框架替換。驗證項目：(a) 遷移前後視覺一致（像素級比對）、(b) 44px 觸控邊界、focus ring 未跑位、(c) 掃描槍輸入自動對焦行為正常、(d) i18n 泰文/越南文長字串換行未跑版。此驗證方式與 `.scratch/workstatus-ux-flatten/spec.md` 對「純前端調整、無新邏輯」的測試決策一致。
- **不新增視覺回歸測試工具**（Percy、Chromatic 等）——2-3 週的專案規模不值得為此建置新基礎設施。
- `npm run lint` / `npm run build` / `vitest run`（design-system 元件測試）作為最低限度靜態檢查，不能取代人工實機驗證。

## Out of Scope

- **任何視覺改版**：遷移目標是框架抽換後畫面與現況 pixel 級一致，不在這次做任何美觀調整或版面重新設計。
- **SelfCheck 模組**：已規劃停用，不投入這次遷移的重寫成本，維持現有 Bootstrap/BVN/PrimeVue 實作直到停用。
- **PrimeVue 相關路線的任何延伸評估**（Aura 主題、`tailwindcss-primeui`）：已在決策過程中否決，因商業授權風險。
- **shadcn-vue 或 Reka UI 直接使用**：已評估後選擇 Nuxt UI，不在這次範圍內再引入這兩者。
- **新增視覺回歸測試工具或流程**（Percy、Chromatic、Storybook 等）。
- **任何 Laravel/後端 API 變更**——純前端樣式與元件庫抽換，不影響任何後端合約。
- **`vue-multiselect`／`@vuepic/vue-datepicker` 以外的功能行為變更**——這兩個套件目前已無任何檔案使用，此次只是移除死依賴，不影響任何使用者可見行為。

## Further Notes

- 這份 spec 是透過 `/grilling` 逐輪確認產出，過程中的關鍵轉折：原本考慮的 PrimeVue 路線（Aura 主題或 `tailwindcss-primeui`），在查證 PrimeTek 官方公告（[The Next Chapter of PrimeTek](https://primeui.dev/nextchapter)）後確認 PrimeVue 5+ 將收商業授權（$599/開發者起，官方 repo 已封存），因此放棄；shadcn-vue（4.9k GitHub stars，`unovue` 維護）曾是候選但使用量規模不如預期，最終定案 Nuxt UI v4（MIT、125+ 元件、官方支援獨立 Vue + Vite 專案、Nuxt UI Pro 已併入免費版）。
- 時程原提案為 2 週（壓縮版，測試時間不足），經討論後定案 3-4 週分四階段，把測試時間分散到各階段而非集中在最後補一天。
- Nuxt UI 對純 Vue（非 Nuxt）專案的支援雖然官方文件已涵蓋，但實務上以 Nuxt 專案為主戰場，社群案例相對少，實作階段若遇到獨立 Vue + Vite 整合的邊角問題，文件可能不如 Nuxt 專案完整，需要多花時間排查。
- design-system 骨幹（20 個 `BaseXxx`）與 16 個 BVN 檔案是這次遷移工作量的主體，其餘 27 個僅涉及 Bootstrap utility class（`row`/`d-flex` 等）的檔案屬於機械性替換，風險相對低，適合作為第一批練手模組。
