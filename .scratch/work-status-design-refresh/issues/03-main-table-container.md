# 03 — 主表格容器重繪

**What to build:** 主表格（工單查詢結果的那張 BTable，含它上方的工具列）換上新視覺語言，純視覺重繪，不改變任何互動行為。

工具列：只保留「製程清單」標題＋工單號碼徽章＋既有的「重設欄位」按鈕，新樣式（圓角、間距、底色）。不新增篩選按鈕、不新增分頁箭頭——這兩個 mockup 裡有但現有頁面沒有對應功能，不做視覺佔位的假按鈕。

表格本身：
- 外框圓角、陰影、sticky header 沿用/強化現有 `.table :deep(thead) th { position: sticky }` 規則
- 狀態欄從純文字顏色改成「左側色條 + 淡底色」的 pill 樣式，欄位仍是可編輯的 `BFormSelect`，顏色沿用票 01 的狀態色 token（不是照 mockup 字母重新設計語意）
- hover、選取列（`schedule-row-active`）、欄位拖曳排序時的視覺提示（`th-content`、`drop-before`/`drop-after`、`sort-indicator`）全部維持現有 `--bs-primary` 作為唯一互動色，不引入 mockup 自己的藍
- 密度／列高／可點擊區域大小維持現狀不動，只換色彩、圓角、字重、陰影這類不影響點擊區域的視覺元素

欄位集合、拖曳排序、resize、inline 編輯（`cold_heading_unit_weight`、狀態下拉）全部功能不變，不新增/刪減欄位。

**Blocked by:** 01（套用其狀態色與互動色 token）

**Status:** done

- [x] 工具列只顯示標題／工單號碼徽章／重設欄位按鈕，套用新視覺樣式，沒有篩選或分頁的假按鈕
- [x] 表格外框圓角、陰影、sticky header 套用新視覺語言（工具列＋表格合成同一張卡片）
- [x] 狀態欄改成色條＋淡底 pill 樣式，仍可透過下拉編輯並觸發 `patchTask`，顏色套用票 01 的狀態色 token
- [x] hover / 選取列 / 拖曳排序視覺提示維持使用 `--bs-primary`，沒有第二支藍
- [x] 現有欄位集合、拖曳排序、resize、`重設欄位`、inline 編輯功能全部維持原樣（沒改動邏輯，只改樣式）
- [x] 列高／可點擊區域大小：**與原規格不同**，見下方 Note

**Note（跟原規格的落差，使用者確認過）：**
- 使用者提供了實際 mockup（`tmp/stitch_production_control_dashboard`），過程中先照 mockup 結構/數值 1:1 還原（卡片 8px 圓角、標題 20px/600、pill 2px 近直角等），但狀態 pill 用 mockup 原尺寸太小、現場操作看不清楚，使用者要求放大：字級 13px→15px、pill 上下 padding 2px→6.4px、圓角 2px→4px、狀態欄欄寬 110→180px。這違反了本票原本「列高／可點擊區域大小維持現狀不動」的條件，但是使用者本人直接要求，可讀性優先。
- 字型（Inter）與互動色（mockup 自己的 `#0052cc`）兩點沒有採用，維持系統字與 `--bs-primary`，原因見對話紀錄——這兩點是有意識的取捨，不是遺漏。
