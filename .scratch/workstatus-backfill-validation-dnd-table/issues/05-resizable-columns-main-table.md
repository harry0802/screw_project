# 05 — 表格 DnD/欄寬 composable + 套用在主表

**What to build:** 新增共用 composable `useResizableColumns(tableKey, defaultFields)`，提供欄位順序拖曳、欄寬拖拉、reset、localStorage 持久化能力，並套用在批次主表（`fields`）上，使用者可以拖曳調整主表欄位順序、拖拉調整欄寬，欄位太窄時內容截斷並用 `title` 屬性顯示完整內容，調整過的排列重新整理頁面後還在，且有「重設欄位」按鈕可恢復預設排列。

Composable 內容：
- 欄位順序：`vuedraggable` 包住 `<th>` 群組，`v-model` 綁定欄位陣列順序，拖曳結束後寫回內部狀態並存 localStorage
- 欄寬：監聽欄位邊界的 `mousedown` → `mousemove`（調整該欄 width px 值）→ `mouseup` 結束，結束後寫入 localStorage
- localStorage key：`workstatus-cols-{tableKey}`
- `resetColumns()`：清除該表格對應的 localStorage、回復傳入的 `defaultFields`
- 欄位資料的持久化/還原/reset 是純狀態操作，這次 Vitest 覆蓋的重點；實際 mousedown/mousemove 拖曳互動邏輯用人工驗證
- 太窄的儲存格內容用 CSS `text-overflow: ellipsis` 搭配既有 `title` 屬性慣例（不引入 `BTooltip`）

**Blocked by:** None — can start immediately

**Status:** done（mes repo）

- [x] `useResizableColumns`：reorder 後寫入 localStorage，且可從 localStorage 還原欄位順序
- [x] `useResizableColumns`：resize 後寫入 localStorage，且可從 localStorage 還原欄寬
- [x] `useResizableColumns`：`resetColumns()` 清除該 tableKey 對應的 localStorage 並回復傳入的 `defaultFields`
- [x] `useResizableColumns`：不同 `tableKey` 的狀態互不影響
- [x] 主表欄位可用滑鼠拖曳調整順序
- [x] 主表欄寬可用滑鼠拖拉調整
- [x] 主表欄位太窄時內容截斷，滑鼠移上去可看到完整內容（title tooltip）
- [x] 主表調整過的排列，重新整理頁面後還在
- [x] 主表右上角有「重設欄位」按鈕，點擊後恢復預設欄位排列
- [x] Vitest 涵蓋上述 composable 狀態邏輯情境（10 個測試）

**Note：** BTable 的 thead 是套件內部生成的 `<th>`，`vuedraggable` 無法照 spec 字面「包住 th 群組」，改用原生 HTML5 drag-and-drop（`dragstart`/`dragover`/`drop`）搭配 BTable 的 `#head()` slot 達成一樣的拖曳排序效果；欄寬則透過 `#table-colgroup` slot + `table-layout: fixed` 套用，而不是直接改 th 的 inline width。mousedown/mousemove 拖曳互動邏輯未寫自動化測試，需人工在瀏覽器驗證。
