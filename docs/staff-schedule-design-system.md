# 排班系統設計規範（staff-schedule 模組）

記錄排班系統（`mes/src/views/staff-schedule/`）目前拍板的色系／字體／間距／圖示規則，
供之後做 prototype 或新增頁面時快速套用，不必重新試色或臨時決定風格。

**這套規範只給排班系統模組用，不是全站規範。** 全站的 design token 在
`mes/src/assets/design-tokens.css`（stone 色階，目前尚未套用到既有頁面），
兩者刻意分開、互不覆蓋。

## 來源

色票最初在 throwaway 原型分支（`throwaway/staff-schedule-prototype`，commit `debc5a0`
的 `VariantATable.vue`）拍板，先套用在排班結果表格（`ScheduleResultTable.vue`）。
2026-09 把它抽成模組共用 token（`staff-schedule/lib/design-tokens.css`），
首頁 `StaffScheduleHome.vue` 改版時一併套用，往後模組內新頁面／新元件都直接
`@import "../lib/design-tokens.css";`（或視相對路徑調整），不要重新複製一份變數。

## 色票

| Token | 值 | 用途 |
|---|---|---|
| `--sg-primary` | `#1e40af` | 主色：CTA、active 狀態、hover 邊框、icon |
| `--sg-primary-hover` | `#1e3a8a` | 主色 hover／pressed |
| `--sg-primary-soft` | `#dbeafe` | 主色淡底（icon 背景圓角方塊等） |
| `--sg-muted` | `#e9eef6` | 表頭底色、hover 底色、readonly pill 底色 |
| `--sg-fg` | `#1e3a8a` | 標題／強調文字色 |
| `--sg-border` | `#dbeafe` | 邊框、分隔線 |
| `--sg-surface` | `#ffffff` | 卡片／表格底色 |
| `--sg-bg` | `#f8fafc` | 頁面底色（保留，目前沿用 BContainer 預設白底） |
| `--sg-text-muted` | `#64748b` | 次要文字（說明、subtitle） |
| `--sg-text-faint` | `#94a3b8` | 更弱的裝飾性文字／icon（如卡片箭頭預設色） |

刻意沿用藍色系單一主色，不额外引入語意色（成功綠／警告黃／危險紅仍用 Bootstrap
既有的 `variant="danger"` 等，不用 `--sg-*` 覆蓋，避免跟全站語意色衝突）。

### 課別識別色（三課三色，2026-09 首頁改版新增）

首頁 `StaffScheduleHome.vue` 改版參考 `tmp/stitch_mes_schedule_portal_redesign` 後拍板：
三張課別卡片各自要有識別色，不再共用單一 `--sg-primary`。範圍**只限課別識別**
（卡片 icon 底色、hover 邊框、CTA 按鈕 hover），其餘結構色／語意色不受影響。

| Token | 值 | 課別 |
|---|---|---|
| `--sg-dept-heading` / `--sg-dept-heading-soft` | `#2563eb` / `#eff6ff` | 打頭課 |
| `--sg-dept-trim-cut` / `--sg-dept-trim-cut-soft` | `#4f46e5` / `#eef2ff` | 夾尾與割尾課 |
| `--sg-dept-thread-roll` / `--sg-dept-thread-roll-soft` | `#0891b2` / `#ecfeff` | 輾牙課 |

課別文案（英文名／說明／識別色 token／路由名稱）集中在
`lib/constants.ts` 的 `STAFF_SCHEDULE_DEPARTMENT_PRESENTATION`，新增課別只加資料，
不動渲染邏輯（Object Map 取代 switch）。

## 字體

`Fira Sans`（400/500/600/700）為主要文字字體，`Fira Code`（500）保留給日後需要
等寬對齊的欄位（如結果表格數字欄）。透過 `design-tokens.css` 裡的 Google Fonts
`@import` 載入，模組內元件只要 import 這份 token 檔就會一併載入字體，不用各自
再宣告一次 `@import url(...)`。

## 間距與圓角

| Token | 值 |
|---|---|
| `--sg-space-1` ~ `--sg-space-8` | 4 / 8 / 12 / 16 / 24 / 32px |
| `--sg-radius-sm` | 6px（小型元素） |
| `--sg-radius-md` | 10px（卡片、表格外框） |
| `--sg-radius-lg` | 16px（大型裝飾區塊，如首頁 hero icon 底） |
| `--sg-shadow-sm` / `--sg-shadow-md` | 卡片預設陰影／hover 陰影 |
| `--sg-motion-fast` | `150ms ease-out`，micro-interaction 統一節奏 |

## 兩種既有視覺調性

模組內目前並存兩種調性，依頁面性質選用，不強求全部統一：

1. **表格調性**（`ScheduleResultTable.vue`）：sticky 表頭、大寫字距、實線邊框、
   批次分隔粗上框線——資料密集、操作導向的頁面（各課排班表本體）用這個。
2. **導覽／留白調性**（`StaffScheduleHome.vue`）：卡片式導覽、大留白、hover 位移
   陰影、圓角 icon 底——入口／總覽性質的頁面用這個，刻意避免一進來就是滿版表格的
   「工廠系統」既視感。

兩者共用同一組色票／字體/間距 token，差異只在版面密度與元件形狀，維持模組整體
「同一套配色語言、不同頁面性質可以有不同呼吸感」。

### 首頁改版範圍排除項（2026-09，刻意不做）

`tmp/stitch_mes_schedule_portal_redesign` 參考來源裡以下三塊**刻意不做**，
不是漏做，是現有 schema／API 撐不起來或需要新開發功能票，這次改版範圍排除：

- **KPI 數據列**（本週在籍人數／今日已排班人次／待確認請假代班）：需要新統計 API。
- **近期班表異動活動流水**：schema 明確不做 `schedule_audit_logs`
  （見 `docs/staff-schedule-schema.dbml`），沒有變更歷史可查，且「代班」這個指派
  關係目前完全沒有欄位建模（`attendance_exceptions.exception_type` 沒有「代班」）。
- **常用排班小工具**（下載範本／匯出月度工時總表／複製上週班表）：全部是全新功能，
  現有 API 一個都沒有，工作量各自都是獨立票的規模。

課別卡片本身的「機台站別／班別設定」統計，改用現有 `useZonesQuery`／
`useShiftPresetsQuery` 撈真實資料組出來，不是假資料；卡片沒有放「課別編制人數」
（需要新查 `USERS` 表的統計端點，這次沒有一併做)、「今日出勤狀態」（同樣依賴上面
排除的代班／異動資料）與「本週班表已發佈」徽章（schema 沒有 publish 狀態概念）。

## 圖示

- 圖示庫沿用專案既有的 `unplugin-icons` + Material Symbols（`@iconify-json/material-symbols`），
  template 內直接寫 `<IMaterialSymbolsXxxOutlineRounded />`，不用另外 import。
- **限制**：圖示 tag 必須在 template 原始碼中以固定字面量出現，`unplugin-vue-components`
  才能在編譯期靜態掃描並自動註冊；不能把圖示名稱存成字串變數再用
  `<component :is="iconName">` 動態組出來（那樣編譯器掃不到，圖示不會被打包）。
  courses 對應多個圖示時，用 `v-if`/`v-else-if` 條列固定 tag（見
  `StaffScheduleHome.vue` 課別卡片圖示的寫法），不要為了「資料驅動」硬套
  Object Map + 動態元件。
- 目前已用到的圖示：
  - `schedule-outline-rounded`：首頁 hero
  - `shield-lock-outline-rounded`：唯讀權限提示
  - `precision-manufacturing-outline-rounded`：打頭課
  - `content-cut-rounded`：夾尾與割尾課
  - `conveyor-belt-outline-rounded`：輾牙課
  - `arrow-right-alt-rounded`：卡片導覽箭頭

## 怎麼在新頁面套用

1. 元件 `<style scoped>` 最上面加 `@import "相對路徑/lib/design-tokens.css";`
2. 顏色／間距／圓角一律用 `var(--sg-*)`，不要重新寫死 hex／px 數字。
3. 語意色（成功／警告／危險）維持用 Bootstrap Vue Next 的 `variant`，不要用 `--sg-*` 覆蓋。
4. 圖示照上面「圖示」段落的限制寫固定 tag，不要動態組字串。
5. 决定這個頁面是「表格調性」還是「導覽調性」，套用對應的密度與動效手感即可，
   不用整份重新設計。
