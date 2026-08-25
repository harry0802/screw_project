Status: ready-for-agent

# 新增以 stone 為主色調的 design token CSS 檔案

Scope: 新增 `mes/src/assets/design-tokens.css`，並在 `mes/src/main.js` 引入；刪除未被引用的 Vue 模板死碼 `mes/src/assets/base.css`、`mes/src/assets/main.css`。**不修改**任何既有元件、不覆寫 Bootstrap 的 `--bs-*` 全域變數、不改動任何現有畫面的視覺呈現。

## Problem Statement

MES 目前完全吃 Bootstrap 5 的預設藍色主色（`#0d6efd`），沒有做過任何主題客製化，也沒有一套統一、有意識設計的顏色 design token 系統。唯一一組「有意識設計」的中性色 token（`WorkStatus.vue` 裡的 `--bf-*` shadcn/ui Zinc 色階）是單一元件的局部作用域變數，不是可複用的全域系統。使用者想要一套以 stone（暖灰）為主色調的正式 design token，供之後開發新功能時使用，但團隊裡還有其他人在同步協作既有畫面，這套 token 不能有任何機會影響到他們正在進行的工作。

## Solution

建立一套兩層式（primitive → semantic）CSS custom properties token 系統，命名空間為 `--stone-*`（primitive，11 階，數值採用 Tailwind CSS 官方 stone 色盤）與 `--color-*`（semantic，語意化角色如 primary／背景／表面／文字／邊框／狀態色）。整組變數只定義在新檔案 `src/assets/design-tokens.css` 的 `:root` 下，不覆寫、不引用任何 `--bs-*` 變數，因此定義本身對現有畫面零視覺影響——現有元件沒有引用這些新變數，就不會被套用。Dark mode 架構採 Bootstrap 5.3+ 原生的 `[data-bs-theme="dark"]` 屬性機制先佔位（selector 與變數名稱到位），但這次只填淺色（light）值，深色值留待之後有手動切換開關需求時再補。這次交付範圍只到「token 定義本身」，不套用到 `WorkStatus.vue` 或任何既有畫面，作為之後新功能可以隨插即用的額外擴充。

## User Stories

1. As a 前端開發者, I want 一份定義完整的 stone 色階 primitive token（`--stone-50` ~ `--stone-950`）, so that 我在做新功能時有一致的中性色可以用，不用每次自己挑十六進位色碼
2. As a 前端開發者, I want 語意化的 semantic token（`--color-primary`、`--color-bg`、`--color-surface`、`--color-text` 等）, so that 我寫樣式時用「這是主色」「這是次要文字」這種意圖清楚的變數名稱，不用直接寫 `var(--stone-700)` 猜色階數字代表什麼語意
3. As a 前端開發者, I want 狀態色（成功／警告／危險／資訊）token, so that 新功能裡的合格／不合格／待驗這類狀態顯示可以用統一變數，而不是像 `WorkStatus.vue` 那樣寫死十六進位色碼
4. As a 正在同步開發其他功能的協作者, I want 這次新增的 token 完全不影響我手上任何既有畫面的顏色, so that 我的工作不會被這個 CSS 改動打斷或需要額外處理衝突
5. As a 專案維護者, I want token 只定義在一個新檔案裡、不覆寫 Bootstrap 全域變數, so that 這個改動的影響範圍可以用「有沒有人主動引用這些新變數」精準判斷，不用擔心隱藏的全站副作用
6. As a 專案維護者, I want 清掉沒被引用的 Vue 模板死碼 (`base.css`／`main.css`), so that 之後有人維護樣式時不會誤以為那兩個檔案的內容有在生效
7. As a 未來要做 dark mode 切換功能的開發者, I want dark mode 的變數命名與觸發機制（`[data-bs-theme="dark"]`）現在就先定案, so that 之後只需要補深色數值，不用重新設計整個機制
8. As a 前端開發者, I want semantic token 裡文字／背景／表面／邊框各有明確的色階對應（例如主要文字用 stone-900、次要文字用 stone-500）, so that 我不用每次自己判斷該用哪一階
9. As a 生管系統的使用者, I want 這套色系維持清楚、有辨識度的狀態色（沿用 Bootstrap 預設飽和色）, so that 現場人員一眼還是能分辨成功／警告／危險狀態，不會因為追求風格統一而犧牲辨識度
10. As a 前端開發者, I want token 檔案本身通過 `npm run lint` 與 `npm run build`, so that 我能確認這個新檔案的語法正確、不會破壞既有建置流程

## Implementation Decisions

- **檔案**：新增 `mes/src/assets/design-tokens.css`；在 `mes/src/main.js` 新增一行 import（放在既有 Bootstrap CSS import 之後即可，順序不影響——新變數命名空間跟 `--bs-*` 不衝突）。
- **刪除死碼**：`mes/src/assets/base.css`、`mes/src/assets/main.css` 目前未被 `main.js` 或任何元件引入（已確認），是 Vue 官方模板殘留，直接刪除。
- **Primitive 層**（`--stone-50` ~ `--stone-950`，Tailwind CSS 官方 stone 色盤數值）：

  ```css
  --stone-50: #fafaf9;
  --stone-100: #f5f5f4;
  --stone-200: #e7e5e4;
  --stone-300: #d6d3d1;
  --stone-400: #a8a29e;
  --stone-500: #78716c;
  --stone-600: #57534e;
  --stone-700: #44403c;
  --stone-800: #292524;
  --stone-900: #1c1917;
  --stone-950: #0c0a09;
  ```

- **Semantic 層**（light，`:root` 下）：

  ```css
  --color-primary: var(--stone-700);
  --color-primary-hover: var(--stone-800);
  --color-primary-subtle: var(--stone-100);
  --color-text-on-primary: #ffffff;

  --color-bg: var(--stone-50);
  --color-surface: #ffffff;
  --color-surface-alt: var(--stone-100);

  --color-text: var(--stone-900);
  --color-text-muted: var(--stone-500);
  --color-text-disabled: var(--stone-400);

  --color-border: var(--stone-200);
  --color-border-strong: var(--stone-300);

  --color-success: #198754;
  --color-warning: #ffc107;
  --color-danger: #dc3545;
  --color-info: #0dcaf0;
  ```

  `--color-primary` 選 `stone-700` 是因為要跟 `--color-text-on-primary`（白字）搭配時符合 WCAG AA 對比度（stone-600 以上跟白字才夠安全）；`stone-600` 留給 hover 以外的次要強調用途、`stone-800` 作 hover/active 加深。狀態色四色直接沿用 Bootstrap 5 預設值，不重新設計，理由見 Solution。
- **Dark mode 佔位**：新增 `[data-bs-theme="dark"] { }` selector 區塊，先留空或加註解標記「深色值待補」，不在這次填入任何深色數值。
- **不做的事（刻意的架構邊界）**：不新增／修改 `bootstrap/scss` 來源、不安裝 `sass`，維持純 CSS 方案；不覆寫任何 `--bs-*` Bootstrap 變數；不修改 `WorkStatus.vue` 或任何其他既有 `.vue` 檔案；不在這次的改動裡把新 token 實際套用到任何畫面。

## Testing Decisions

- `mes/` 沒有前端測試框架（沿用專案既有慣例，見 `workstatus-ux-flatten`／`workstatus-backfill-amendment` spec 的既有決策），這次也不引入。
- 這是純 CSS 變數定義、沒有任何互動邏輯，不需要也不適合寫自動化測試。
- 驗證方式：
  1. `npm run lint`、`npm run build` 過（語法正確、不破壞既有建置）
  2. `npm run dev` 啟動後，用瀏覽器 devtools 檢查 `:root` 上這些新 CSS 變數確實存在、數值正確
  3. 開發者可自行寫一個暫時的測試頁面（例如在瀏覽器 console 跑 `getComputedStyle(document.documentElement).getPropertyValue('--color-primary')`）人工比對色票，驗證完後移除測試頁面
  4. 巡一遍現有畫面（例如 `WorkStatus.vue`、`DefectItem.vue`）確認視覺沒有任何變化，證明這次改動確實零副作用

## Out of Scope

- 把新 token 套用到任何既有畫面或元件（包含 `WorkStatus.vue` 裡既有的 `--bf-*` 局部 token）——這次刻意不做，避免影響協作中的其他工作
- Dark mode 的深色數值——只做機制佔位，數值留待之後有實際需求（例如手動切換開關）時再補
- 覆寫 Bootstrap `$primary`／`--bs-*` 系列變數，讓 `BButton`／`BTable` 等既有元件自動套用新色——這次刻意選擇獨立平行系統，不做全站套用
- 引入 SCSS 建置管線（`sass`、`bootstrap/scss` 客製化）——維持純 CSS 方案
- 狀態色的重新設計（改成跟 stone 協調的低彩度版本）——這次沿用 Bootstrap 預設飽和色

## Further Notes

- 這次的決策透過 `/grilling` 逐一確認，過程中的關鍵轉折是：一開始考慮要不要覆寫 Bootstrap 全域變數讓現有元件自動套用新色，但使用者明確表示「不要影響到其他協作者」，因此改成完全獨立、零副作用的平行 token 系統。
- stone 色階數值、以及 slate/gray/zinc/neutral 等其他 Tailwind 中性色階、和完整的彩色色票（red/orange/amber/...），使用者透過 `/ui-ux-pro-max` 提供了完整 JSON 參考——這次只用到其中的 stone 色階，其餘色票留存作為未來需要其他中性色或彩色語意色時的參考基準。
- `WorkStatus.vue` 裡既有的 `--bf-*` zinc 局部 token 是很好的既有命名慣例參考範例，但這次刻意不去動它、也不用它取代——升級或整合是之後的獨立決策。
