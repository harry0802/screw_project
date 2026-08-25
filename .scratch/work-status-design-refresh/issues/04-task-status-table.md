# 04 — 拆單狀態表格重繪

**What to build:** 展開一個 schedule 的明細（`#row-details`）後最上面的「拆單狀態」子表格（`taskFields`：功能／狀態／拆單號碼／分配數量／分配重量），換上跟票 03 一致的新視覺語言，維持獨立表格結構，不與下方的工作紀錄卡片合併。

重繪內容：狀態欄同樣改成色條＋淡底 pill 樣式（沿用票 01 token）、表格外框圓角/陰影跟主表格一致、多拆單時的色帶（`task-band-a~e`）改用票 01 搬進 `design-tokens.css` 的 token。欄位拖曳排序、resize、「重設欄位」按鈕（`resetTaskColumns`）、狀態下拉編輯（`patchTask`）、補報工按鈕（`openBackfillModal`）功能全部不變。

**Blocked by:** 01, 03（沿用主表格建立的視覺語言，維持一致）

**Status:** done

- [x] 展開 schedule 明細後，「拆單狀態」表格套用跟主表格一致的新視覺樣式（圓角、陰影、狀態 pill）——工具列＋表格合成同一張卡片，重用票 03 的 `.main-table-card`/`.main-table-toolbar`/`.status-pill` 樣式，標題字級用 `--sm` 修飾做出層次區隔（一級「製程清單」20px，二級「拆單狀態」15px）
- [x] 多拆單時的色帶視覺（左側色條）套用票 01 的 token，顏色與現有一致（票 01 就已搬進 `design-tokens.css`，這票沒有再改）
- [x] 拖曳排序、resize、「重設欄位」、狀態下拉編輯、補報工按鈕功能全部維持原樣
- [x] 拆單只有 1 筆時的顯示（原本狀態欄直接顯示下拉，不顯示「N 個拆單」文字）不受影響——這是主表格的邏輯，這票沒有動到

**Note:** 狀態欄跟票 03 一樣改用 `STATUS_OPTIONS_SHORT`（短版中文），欄寬跟著從 110 加到 180px，維持跟主表格一致的可讀性。
