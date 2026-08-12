# 03 — 主表格欄位精簡與版面捲動樣式

**What to build:** 主表格從 16 欄減到 12 欄，把 `net_weight_sum`／`ok_qty_sum`／`small_drum_sum`／`medium_drum_sum`／`large_drum_sum` 5 個「累計 xxx」統計欄位合併成一欄「累計統計」（多行文字呈現），解決主表格橫向超出視窗的問題。主表格與明細面板內的表格都包一層 `.table-scroll-wrap { overflow-x: auto }`，處理欄位過寬時的橫向捲動。明細面板套用 `.detail-panel { max-height: 45vh; overflow-y: auto }`，讓面板有獨立捲動範圍，不會把整頁撐到無限長。`thead th` 套用 `mes/CLAUDE.md` 記載的既有 sticky header 樣式慣例。

**Blocked by:** 01 — 拉平巢狀結構為 master-detail（欄位定義與明細面板 DOM 結構要先確定）

**Status:** done（commit `3fc498f`，mes repo）

- [x] 主表格 5 個累計統計欄合併成 1 欄「累計統計」，多行文字呈現（淨重／數量／小中大桶）
- [x] 主表格欄數從 16 欄減到 12 欄
- [x] 主表格與明細面板內的兩個表格（拆單狀態、工作紀錄）都套 `.table-scroll-wrap`，欄位過寬時可橫向捲動、不超出視窗
- [x] 明細面板套用 `.detail-panel`（`max-height: 45vh; overflow-y: auto`），面板內容過多時面板本身可捲動、頁面高度不會無限增長
- [x] `thead th` 套用 sticky header 樣式（`position: sticky; top: 0`），符合 `mes/CLAUDE.md` 既有慣例
- [x] `npm run lint`／`npm run build` 通過
