# `mes` 導入 Tailwind CSS + Nuxt UI 調查

調查目的：`mes`（Vue 3 + Vite + Bootstrap 5 + bootstrap-vue-next）想比照姊妹前端 `work` 導入
Tailwind CSS v4 + Nuxt UI v4，逐步或一次性淘汰 Bootstrap。本報告只調查「現在導入會遇到什麼問題」，
不做決策，取捨留給使用者自行判斷。

調查方式：以 `work` 專案的實際遷移紀錄（git log、ADR、`.claude/rules/*.md`、design-system 原始碼）
作為第一手參考實作，逐一核對其 `vite.config.js`、`app.config.ts`、Tailwind v4 `@theme` 橋接、
CSS Cascade Layers 處理 Bootstrap 共存期衝突的實際寫法；再用 `grep -c`／`git log` 估算 `mes`
現有 Bootstrap Vue Next 用量與遷移規模；同時查 Nuxt UI v4 官方安裝文件（ui.nuxt.com）與
Tailwind v4 官方升級指南（tailwindcss.com）確認 peer dependency、CSS-first 設定與瀏覽器最低支援門檻。

---

## 結論摘要

| 項目 | 結論 |
|---|---|
| `work` 是否為可直接參考的一手案例 | **是，且不只是「共存中」，是已經走完全程的真實遷移紀錄**：2026-08-20 安裝 Nuxt UI，2026-08-25 移除 PrimeVue + Bootstrap 相關 devDeps，2026-09-02 最後一批元件收尾。整段共存期約 5 個工作天（見「三、`work` 的實際遷移路徑」）。 |
| 漸進式共存期最大風險 | Bootstrap 全域 CSS（`.container`/`.row`/`.btn`/`.bg-primary`/`.border` 等 unlayered class）會**無條件贏過** Tailwind/Nuxt UI 的 layered utilities，不分特異性、不分宣告順序——`work` 已驗證此問題並用 CSS Cascade Layers 解掉（見「一」）。 |
| 一次性淘汰的改動規模 | `mes` 目前 **30/47 個 `.vue` 檔**（約 64%）使用 Bootstrap Vue Next 元件，B-前綴標籤共 **610 處**；重災區是 `NonconformityForm.vue`（單檔 100+ 處）、`staff-schedule/` 系列排班表、`WorkStatus.vue`。（見「二」） |
| `mes` 能否直接照搬 `work` 的 vite/build 整合方式 | **可以，工具鏈完全對得上**：`mes` 已經在用 `unplugin-vue-components` + `unplugin-auto-import` + `unplugin-icons`，跟 `work` 一致，只需比照 `ui({ autoImport: false, components: false })` 關掉 Nuxt UI 自帶掃描、換掉 `BootstrapVueNextResolver`。但 `mes` **沒有** `modules/core/design-system/` 這層 facade（`work` 遷移前就已存在），需要先補這一層才能落地 `work` 那套「先重建 design-system 再遷 feature」的分批順序。（見「三」） |
| 業務特有行為要重做 | `homnreen-required`（`BFormGroup` 紅色必填星號）、sticky table header `:deep(thead) th` 覆寫、`BFormGroup`/`BCol`/grid 版面等，Nuxt UI 沒有對應元件，需重新設計（見「四」）。 |
| 瀏覽器需求 | Tailwind v4 官方最低支援 Safari 16.4+ / Chrome 111+ / Firefox 128+；`mes`/`work` 均無 `.browserslistrc` 明文約束，`mes/CLAUDE.md` 只標注開發機 host `192.168.1.8`，**未查到 mes 使用場境（現場平板/PC 瀏覽器版本）的門檻資訊，此項需向使用者確認，不可用 `work` 已導入的事實反推 mes 現場設備也達標**。 |

---

## 一、漸進式淘汰路徑的問題：Bootstrap 5 與 Tailwind v4 Preflight 共存

### 1-1. 核心衝突：CSS Cascade Layers 順序，不是單純 specificity 戰

Tailwind v4 的 utilities 預設全部包在具名 `@layer` 里（`theme`/`base`/`components`/`utilities`），
Nuxt UI 的樣式也走同一套 layer 機制。而 Bootstrap 5 的 CSS **完全沒有分層**（plain unlayered rule）。

根據 CSS Cascade Layers 規範：**任何 unlayered 的宣告，優先權永遠高於任何 layered 宣告**，無論
specificity 或宣告順序，也不管有沒有 `!important`（`!important` 只會反轉「layer 內部」的優先順序，
管不到 unlayered vs layered 的跨層對比）。也就是說，只要 Bootstrap 的 CSS 原封不動照舊 `import`，
它的 `.container`/`.row`/`.col`/`.btn`/`.card`/`.bg-primary`/`.border`/`.rounded` 這些 class
會**無條件蓋掉**任何 Nuxt UI 元件或 Tailwind utility 產生的樣式——這正是兩邊都有的撞名 class
（如 `.border-0`、`.bg-primary`、`.rounded`）实际会踩到的坑，且不是「改高 specificity」或
「多加 `!important`」能解的，因為 Bootstrap 這邊根本没进 layer 系统去比。

`work` 在 2026-08-20 的遷移第一個 commit 就先解決了這個問題，見
`work/src/modules/core/design-system/styles/nuxt-ui.css`（`work` 現在已移除 Bootstrap，以下是
git history 中共存期的實際寫法，commit `9750dde`）：

```css
/* Bootstrap 包進具名 layer(bootstrap)，是全站第一個被提及的 layer，
   CSS Cascade Layers 規則下最先提及＝最低優先權。沒有這層包裝，Bootstrap
   完全沒分層的 utility class（.bg-primary/.border/.rounded 等）會無條件贏過
   Tailwind/Nuxt UI 已分層的 utilities（不分特異性、不分宣告順序），
   新元件會被舊樣式蓋掉。此區塊隨拔除 Bootstrap（見票 11 整合回歸）一併移除。 */
@import "bootstrap/dist/css/bootstrap.css" layer(bootstrap);
@import "bootstrap-vue-next/dist/bootstrap-vue-next.css" layer(bootstrap);
@import "tailwindcss";
@import "@nuxt/ui";
```

原理：CSS `@layer` 規則下「先宣告的 layer 優先權最低」，把 Bootstrap 明確指定成第一個
被提及的具名 layer，Tailwind/Nuxt UI 緊接著 `@import "tailwindcss"` 產生的預設 layer
（`theme`/`base`/`components`/`utilities`）自動排在 `bootstrap` 之後，優先權因此反而高於
Bootstrap——不用改任何 Bootstrap/BVN 元件內部的 class，也不用碰 Nuxt UI 元件的 `:ui` prop，
單靠一個 import 順序就把「共存期哪邊贏」的規則收斂到一處。

即使拆解到元件層級仍有殘餘衝突：`work` 的 `BaseInput.vue`（`work/src/modules/core/design-system/BaseInput.vue:58-63`）
記錄了一個 layer 機制本身解不掉的個案——Nuxt UI 的 `Input` base slot 固定帶 Tailwind 的
`border-0` class，而 Bootstrap 也有一個字面完全相同、帶 `!important` 的 `.border-0{border:0!important}`。
因為 `bootstrap` layer 是「最先宣告」，*layer 內部帶 `!important` 的宣告優先權規則會反轉*——
帶 `!important` 的 Bootstrap `.border-0` 因此贏過任何本地 unlayered 的 border 覆寫，不管有沒有
再加 `!important` 都打不贏。`work` 的解法是**繞開撞名戰場**，改用 `box-shadow` 模擬邊框而非
覆寫 `border`：

```css
.cn-input-root {
  /* 改用 box-shadow 模擬邊框，完全繞開 border/border-0 這個撞名戰場。 */
  box-shadow: inset 0 0 0 var(--border-thin) var(--border);
}
```

`BaseCombobox.vue`、`BaseSelect.vue`、`BaseTextarea.vue`、`BaseInputNumber.vue` 都重複記錄了
同一個 `border-0` 撞名問題，代表這不是單一元件的孤例，是 Bootstrap + Nuxt UI 共存期會反覆
出現的固定摩擦點，只要業務層自己疊 `border` 相關樣式都可能撞上。**推測**：這是 Bootstrap
utility class 命名（`.border-0`、`.rounded`、`.bg-*`、`.text-*` 等單字詞）與 Tailwind
單字詞 utility 高度重疊的必然結果，`mes` 走漸進共存也大機率會遇到同一組撞名清單，因為
`mes` 用的正是同一版 Bootstrap 5 + bootstrap-vue-next。

官方文件對「Bootstrap 共存」沒有給出正式建議（Tailwind 官方 upgrade guide 未提及跟其他
CSS 框架共存的做法），社群討論區（非官方）提出的替代方案是跳過 preflight import
（手動 `@import 'tailwindcss/utilities.css' layer(utilities)` 略過 `preflight.css`）或加
`tw-` prefix 避免 class 撞名，但這兩個做法在 Tailwind v4 的 CSS-first 設定下都有已知未解的
issue（[tailwindlabs/tailwindcss#15723](https://github.com/tailwindlabs/tailwindcss/issues/15723)、
[tailwindlabs/tailwindcss#17072](https://github.com/tailwindlabs/tailwindcss/discussions/17072)、
[tailwindlabs/tailwindcss#17481](https://github.com/tailwindlabs/tailwindcss/discussions/17481)），
屬於**推測性/未經 `work` 實測**的替代路線，可信度低於 `work` 已經跑通、驗證過建置產物的
`layer(bootstrap)` 做法。

### 1-2. Preflight 對既有 Bootstrap Vue Next 元件外觀的風險

Tailwind 的 Preflight 是一份 modern CSS reset（移除瀏覽器預設 margin、統一 `box-sizing:
border-box`、`button`/`input` 繼承字型等）。放進 `layer(base)`，理論上優先權仍低於任何
unlayered 規則，但**高於**沒有明確覆寫的元件預設樣式。`mes` 目前大量使用原生 HTML 語意元素
（`<label>`、`<td>`/`<th>`，見 `mes/CLAUDE.md`「Watch out for」段的 sticky header 範例）搭配
Bootstrap Vue Next 元件渲染出的原生節點，Preflight 生效後若 Bootstrap 的 `reboot.css` 沒能
維持優先權（見上一節，`layer(bootstrap)` 是刻意讓它優先權低於 Preflight 一截，只贏在
「unlayered vs layered」這個特例上——Preflight 本身也在 layered 範圍內，兩者相對順序取決於
哪個 layer 先宣告），實際渲染可能出現表單元素邊框、間距、字型消失或跑版，需要逐頁面目視驗證，
無法只靠程式碼審閱判斷（`mes/CLAUDE.local.md` 已記錄沙盒環境沒有 Docker、無法做這類視覺驗證，
只能在有 docker-dev 的環境人工驗證）。

### 1-3. Bundle size 疊加

共存期兩套框架的 CSS 都要下載：Bootstrap 5 完整版 `bootstrap.css` 未壓縮約 200+ KB、
`bootstrap-vue-next.css` 另計，加上 Tailwind v4 + Nuxt UI 的 CSS（Tailwind 走 utility-first、
只產生實際用到的 class，體積隨頁面增長但通常遠小於 Bootstrap 全量 CSS）。JS 側 Bootstrap Vue
Next 元件與 Nuxt UI（Reka UI 底層）元件會同時被打包，直到舊元件被換掉為止都是雙倍體積。
`work` 沒有留下共存期 bundle size 的量化數據（未在 commit message 或 ADR 記錄具體 KB 數），
**此項為推測**：因為共存期只有約 5 個工作天（見下節），且範圍是一次性全站鋪底後快速分批替換，
bundle size 疊加的窗口期短，`work` 顯然評估這個成本可接受；`mes` 若走漸進式且拖更久（例如
分好幾個 sprint 才替換完 30 個檔案），疊加期會更長，值得在啟動前先評估。

---

## 二、一次性淘汰路徑的問題：`mes` 現有 Bootstrap Vue Next 用量

用 `grep -rEo "<B[A-Z][a-zA-Z]*" mes/src --include="*.vue"` 估算：

- 全專案 47 個 `.vue` 檔，其中 **30 個檔案（約 64%）** 至少用了一個 `<B*` 元件
- B-前綴標籤總出現次數 **610 處**
- 用量最集中的檔案：
  - `views/qa/NonconformityForm.vue`：`BCol` 53、`BFormGroup` 43、`BFormInput` 18、`BButton` 11、`BFormCheckbox` 8（單檔超過 130 處，是目前最大改動風險點）
  - `views/maintain/WorkStatus.vue`：`BFormInput` 15、`BButton` 14、`BFormGroup` 7、`BCol` 4
  - `views/staff-schedule/`（`TrimCutSchedule.vue`／`ThreadRollingSchedule.vue`／`HeadingSchedule.vue`）：三支排班表各自 `BFormInput` 12、`BAlert` 6、`BButton` 4-6，是同構重複的一組
  - `App.vue`：`BDropdownItem` 12（全站導覽，牽動全站入口）

`mes` 目前是**扁平結構**（`src/views/`、`src/components/`、`src/stores/`），沒有 `modules/` 分層，
也沒有 `work` 遷移前就已存在的 `core/design-system/` facade。這代表 610 處 B-元件散落在各
view 檔案裡直接使用，沒有一層封裝可以「改一處、全站生效」——每個 `<BFormGroup>`/`<BCol>`
都要在各自的檔案裡手動替換或重新排版，改動範圍是**逐檔案**而非透過 facade 收斂。

### 2-1. 依賴 Bootstrap 特定行為，需重新設計的地方

`mes/CLAUDE.md`「Watch out for」明確列出兩項：

- **`homnreen-required`**：`class="homnreen-required"` 加在 `BFormGroup` 上，靠 CSS
  `label::after`／`legend::after` 畫紅色必填星號（`mes/src/App.vue:135,349`、
  `mes/src/views/maintain/DefectItem.vue:52,68,272`，共 12 處）。這是純 CSS 技巧，理論上
  能原樣沿用（Nuxt UI 的 `FormField` 元件本身有 `required` prop 會自動加星號，可能可以
  直接用官方機制取代，但需要對照 Nuxt UI `FormField` 的星號樣式是否符合現場需求）。
- **Sticky table header**：`.table :deep(thead) th { position: sticky !important; ... }`
  複製貼上到每個用到表格的 view（見 `mes/CLAUDE.md`）。Nuxt UI `Table` 底層是 TanStack
  Table（跟 `work` 的 `QueryDetailStationReportTable.vue` 同一套），sticky header 需要重新
  設計成 Nuxt UI 的寫法；`work` 的 ADR
  （`work/docs/adr/0006-station-report-nuxt-ui-table-bypasses-design-system-facade.md`）
  記錄了 Nuxt UI Table 在複雜表格場景（分組表頭、欄寬鎖定、sticky 偏移量）上需要不少手動
  處理，不是無腦替換就能達到原本效果，`mes` 的排班表（`TrimCutSchedule.vue` 等）如果也有
  複雜表頭/凍結欄需求，要預留同等工作量。
- **`BFormGroup`/`BCol`/Bootstrap Grid**：`NonconformityForm.vue` 大量使用 `BCol` +
  `BFormGroup` 做表單版面（響應式欄寬）。Nuxt UI 沒有對應的 12 欄 grid 元件，需要改用
  Tailwind 的 `grid`/`flex` utility 重新刻版面，這是純體力活但涉及大量欄位，逐一核對響應式
  斷點行為是主要工作量來源。
- **`vue-multiselect`、`@vuepic/vue-datepicker`、`vue-esign`、`sortablejs`/`vuedraggable`**：
  這些是 `mes` 額外裝的第三方元件（不在 `work` 的依賴清單內），本身不依賴 Bootstrap CSS，
  遷移風險較低，但仍要逐一確認跟 Tailwind Preflight／Nuxt UI 的 z-index 分層 token
  （`work/.claude/rules/nuxt-ui.md` 點 2）有沒有衝突，`work` 沒有這幾個套件的參考經驗。

---

## 三、`work` 的整合方式能否直接照搬到 `mes`

### 3-1. `work` 的實際遷移路徑（git log 實錄）

```
2026-07-31  （遷移前）站點日報表改用 PrimeVue DatePicker —— 遷移前仍在擴充 PrimeVue，代表決定是後來才下的
2026-08-20  feat(design-system): install Nuxt UI v4 and bridge brand colors into --ui-* tokens
2026-08-20  feat(design-system): rebuild batch A base inputs on Nuxt UI
2026-08-20  feat(design-system): rebuild batch B selection/date inputs on Nuxt UI
2026-08-20  feat(design-system): rebuild batch C buttons/display components on Nuxt UI
2026-08-21  feat(design-system): rebuild batch D overlay/nav components on Nuxt UI
2026-08-21  feat(design-system): rebuild batch E card/datatable components on Nuxt UI
2026-08-21  refactor(ui-migration): replace shared/core Bootstrap deps with Tailwind/Nuxt UI
2026-08-21  refactor(ui-migration): replace prepare module Bootstrap deps with Tailwind/Nuxt UI
2026-08-21  feat(working): migrate working module to Nuxt UI / Tailwind
2026-08-25  refactor(design-system): 統一 z-index 分層 token，Toast/Select overlay 全面改用 Nuxt UI
2026-08-25  chore(deps): remove PrimeVue and confirmed-dead legacy packages   ← Bootstrap/BVN devDeps 移除
2026-08-25  refactor(selfCheck): migrate SelfCheck module from Bootstrap/BVN to Nuxt UI
2026-09-01  feat(queryDetail): migrate station report table to Nuxt UI Table（behavior-preserving）
2026-09-02  refactor(design-system): strip BaseSwitch back to a thin Nuxt UI pass-through
```

順序是：**先裝套件＋建立色彩橋接 → 用 5 個「batch」重建 `design-system/` 的 `BaseXxx`
facade（輸入、選擇、按鈕、overlay/導覽、卡片/表格各一批）→ 再依模組（`shared/core` →
`prepare` → `working` → `selfCheck` → `queryDetail`）逐一替換 view 層 → 最後才移除
Bootstrap/BVN/PrimeVue 依賴**。整個「Bootstrap 仍安裝、Nuxt UI 已可用」的共存窗口期
（8/20 裝上 → 8/25 移除 Bootstrap devDep）約 **5 個工作天**；最後一個複雜表格場景
（`queryDetail`）又晚了將近一週才收尾，靠上一節的 ADR 記錄的例外處理。

### 3-2. 工具鏈可以直接照搬的部分

`mes/vite.config.js` 現有設定：

```js
import { BootstrapVueNextResolver } from "bootstrap-vue-next/resolvers";
...
Components({
  dirs: ["src/components"],
  dts: "src/components.d.ts",
  resolvers: [BootstrapVueNextResolver(), IconsResolve()],
}),
```

跟 `work/vite.config.js` 的 `Components({ resolvers: [IconsResolve(), BaseXxx resolver] })`
是同一套 `unplugin-vue-components` 機制，`mes` 也已經有 `unplugin-auto-import`、
`unplugin-icons`，工具鏈版本可直接對齊（見兩專案 `package.json` 的 `unplugin-*` 依賴）。
照搬 `work` 的做法只需要：

1. 加 `@nuxt/ui` + `@nuxt/ui/vite` plugin，比照 `ui({ ui: appConfig.ui, autoImport: false,
   components: false })` 關掉 Nuxt UI 自帶掃描（避免跟既有 `unplugin-vue-components` 打架，
   這正是 `work/vite.config.js` 註解說明的用意）。
2. 把 `resolvers: [BootstrapVueNextResolver(), IconsResolve()]` 換成指向 `mes` 未來要建的
   `design-system/BaseXxx` 目錄的 resolver（`work` 的寫法是 `name => /^Base[A-Z]/.test(name)
   ? { from: '@/modules/core/design-system/${name}.vue' } : undefined`）。

### 3-3. 現成障礙：`mes` 缺一層 `design-system/` facade

`work` 遷移前就已經有 `modules/core/design-system/` 這層（色彩 token SSOT 在
`_primitives.scss`、`BaseXxx` 封裝元件庫），遷移工作本質上是「把 `BaseXxx` 的底層实现從
PrimeVue 換成 Nuxt UI，业务层 import 路徑不變」。`mes` 目前是**扁平結構**，色彩/樣式散落在
各 view 的 scoped style 或直接吃 Bootstrap class，沒有這層中介。

這代表 `mes` 沒辦法直接複製 `work` 的「先建 5 個 batch 的 BaseXxx → 業務層 import 路徑不變」
節奏，得先补一道 `feature-slice-architecture.md` 规定的 `core/design-system/` facade（本專案
強制規則要求前端改動先套用 `.claude/rules/*.md`，這條直接適用），才谈得上分批替换。这一步在
`work` 的时间线里是「已完成的前提」，不算在上面 5 天的窗口内——`mes` 若要走同样路径，实际
总工时会比 `work` 的表面数字更长，因为多了「从零搭 design-system facade」这一段 `work` 没有
计入的前置工作。

### 3-4. `work` 混用 PrimeVue 的經驗，對「Bootstrap + Nuxt UI 共存」的參考價值

`work` 曾經是 Bootstrap + BVN + PrimeVue 三套並存（`app.config.ts` 註解：「取代未來會被移除
的 `presets/bootstrap.ts`（PrimeVue PT preset）」），過渡期比 Bootstrap↔Nuxt UI 更複雜。
但 `work` 現在**兩套都已移除**（`6867517 chore(deps): remove PrimeVue and confirmed-dead
legacy packages`），`.claude/rules/nuxt-ui.md`／`architecture.md` 明文寫「PrimeVue／Bootstrap
已全站移除」，`work/package.json` 目前仍列 `@primeuix/themes`，但 `grep` 顯示僅剩 12 個檔案
提及 `primevue`/`primeuix` 字樣（多半是遺留註解說明「為什麼這樣設計」而非實際 import PrimeVue
元件，需要另外驗證是否为死依赖）——這代表 `work` 目前不是「兩套 UI 系統同時作用於同個畫面」的
穩態共存範例，而是**已完成遷移、只剩少量歷史註解殘留**的終態。`mes` 若想參考「多套 UI 系統
同時運作」的即時摩擦處理經驗，`work` 能提供的是**遷移期間**（8/20-9/2）的 commit 記錄與
上述 ADR，而非現狀截圖。

---

## 四、官方一手文件補充

### 4-1. Nuxt UI v4 Vue-only 安裝（[ui.nuxt.com](https://ui.nuxt.com/getting-started/installation/vue)）

安裝步驟：`pnpm/npm add @nuxt/ui tailwindcss` → `vite.config.ts` 加 `@nuxt/ui/vite` plugin
→ `main.ts` `app.use(ui)`（`@nuxt/ui/vue-plugin`）→ CSS 入口 `@import "tailwindcss"; @import
"@nuxt/ui";` → 根元件包一層 `UApp` → `index.html` 根容器加 `isolate` class。`work` 的
`vite.config.js`／`nuxt-ui.css` 走的正是這套官方 Vue-only 安裝路徑，peer dependency 是
Vue 3 + Tailwind CSS + Vite，官方文件沒有列出具體 Tailwind 最低版本號或瀏覽器支援門檻
（門檻資訊實際來自 Tailwind v4 自己的升級指南，見下）。

**待確認**：`work` 目前是否已經在 `App.vue`／`index.html` 落地 `UApp`／`isolate` 這兩步，
本次調查未逐檔核對，`mes` 導入時建議直接對照官方步驟清單逐項確認，不要只照抄 `work` 現狀
（`work` 可能有專案特有的省略或调整）。

### 4-2. Tailwind CSS v4 官方升級指南（[tailwindcss.com/docs/upgrade-guide](https://tailwindcss.com/docs/upgrade-guide)）

- `@tailwind base/components/utilities` 三行指令被單一 `@import "tailwindcss"` 取代
- **不再需要 `tailwind.config.js`**：CSS-first，用 `@theme` 直接在 CSS 裡註冊 design token
  （`tailwind.config.js` 仍可用但不再自動偵測，需要 `@config` 明確指向），`work` 專案裡
  `find work -iname tailwind.config*` 確認**沒有殘留任何 JS config 檔**，純 CSS-first，
  與官方文件一致
- 大量 utility 改名（`shadow-sm`→`shadow-xs`、`outline-none`→`outline-hidden`、
  `ring`→`ring-3` 等）與 `!important` 修飾語法位置從前綴 `!flex` 改成後綴 `flex!`——這些
  改名只影響 `mes` **新寫的 Tailwind class**，不影響既有 Bootstrap class，但代表遷移期間
  不能直接照抄網路上找到的 v3 語法範例
  - 官方提供 `npx @tailwindcss/upgrade` 自動化升級工具（需 Node 20+），`mes`/`work` 的
    `engines` 都已是 `^20.19.0 || >=22.12.0`，滿足門檻
- **瀏覽器最低支援：Safari 16.4+ / Chrome 111+ / Firefox 128+**（v4.0 起使用
  `@property`、`color-mix()` 等現代 CSS 特性，比 v3.4 的支援範圍窄）。`mes`/`work` 均未在
  repo 內找到 `.browserslistrc` 或等效設定明文約束目標瀏覽器，`mes/CLAUDE.md` 僅提及開發機
  host `192.168.1.8`，**沒有查到 mes 實際部署環境（廠區平板/電腦的瀏覽器版本）的資訊**——
  這點必須向使用者確認，`work` 已導入不代表 `mes` 現場設備必然達標，兩個系統的終端使用場景
  可能不同（`mes` 是「內部 ERP 系統」，`work` 是「工單生產報工」現場系統，兩者的終端設備
  規格未必一致）。

### 4-3. Reka UI 與 Bootstrap Vue Next 共用同頁的行為衝突（推測，`work` 無直接記錄）

Nuxt UI 底層 Reka UI（前身 Radix Vue）走 floating-ui 做 overlay 定位，`work/src/modules/core/
design-system/styles/nuxt-ui.css` 記錄了一個實際遇到的問題：Reka UI 幫每個 teleport 出去的
Popover/Select/Combobox 內容包一層 wrapper，用**行內 style** 寫死 `z-index:auto`，行內
style 優先權天生高於任何一般 CSS 規則，唯一能贏的是帶 `!important` 的規則，`work` 因此在
`[data-reka-popper-content-wrapper]` 上用 `!important` 統一套用 `--z-overlay` token。這是
Reka UI 自己的行內樣式，跟 Bootstrap Vue Next 元件本身沒有直接關係，**但如果 `mes` 同一頁面
內同時有 BVN 的 `BModal`/`BDropdown` 與 Nuxt UI 的 `UModal`/`USelect`，兩套 overlay 系統的
z-index 基準不同源（BVN 走 Bootstrap 的 `$zindex-*` SCSS 變數靜態量表，Nuxt UI 走 Reka UI
動態算的行內 style），共存期若沒有像 `work` 一樣統一 token 化，疊層順序有機會互相蓋過**——
此為推測，`work` 的 ADR／commit 記錄中沒有出現「BVN Modal 疊在 Nuxt UI Popover 之上/之下」
的具體衝突案例，可能是因為 `work` 的 batch 遷移速度夠快（單一頁面內兩套元件共存的視窗很短），
`mes` 若走更長的漸進式路徑，同頁面混用的機率與時長都會提高，值得列入風險觀察但無法給出
已驗證的具體衝突現象。

---

## 五、觀察到的取捨（非結論，供參考）

- **`work` 走的是「快速批次」而非「長期漸進」**：整個共存窗口約 5 個工作天，用 5 個
  design-system batch + 5 個 feature 模組的節奏收斂，不是拖著兩套系統跑好幾個月。這代表
  `work` 的成功經驗某種程度上**驗證的是「短窗口共存」的可行性**，不完全等同於「`mes` 可以
  放心地讓 Bootstrap 與 Tailwind 長期並存、依 sprint 慢慢替換」——共存期越長，CSS Cascade
  Layers 那套繞開撞名的補丁（`border-0` 那類）出現頻率可能越高，維護負擔隨時間疊加。
- **`mes` 起跑點比 `work` 遷移前更落後一步**：`work` 遷移前已有 `design-system/` facade，
  `mes` 沒有，代表 `mes` 不論選漸進或一次性，都要先補這層架構（本身是 `feature-slice-
  architecture.md` 早就要求但尚未落地的部分），這筆前置工作在 `work` 的時間線裡不存在。
- **一次性淘汰的改動量集中但可預期**：610 處 B-元件分散在 30 個檔案，其中 `NonconformityForm.vue`
  一個檔案就佔了超過 130 處，改動量高度不均——若採一次性，`NonconformityForm.vue` 與
  `staff-schedule/` 系列會是工時大頭；若採漸進式，這兩塊反而適合放最後處理（風險與工作量
  都最高，等 design-system facade 跟其他小頁面都驗證過模式後再啃）。
- **瀏覽器支援門檻是本次調查唯一沒有查到答案、必須由使用者補充的關鍵前提**：Tailwind v4 的
  Safari 16.4+/Chrome 111+/Firefox 128+ 門檻不算新（2023-2024 年區間的版本），但 `mes` 是否
  有更舊的現場設備仍在服役，本報告無法從 repo 內容判斷。
