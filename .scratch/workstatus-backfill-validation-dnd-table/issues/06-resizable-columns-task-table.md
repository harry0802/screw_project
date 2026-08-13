# 06 — 拆單狀態表套用 DnD/欄寬

**What to build:** 拆單狀態表（`taskFields`）套用 05 建立的 `useResizableColumns` composable（獨立 `tableKey`），使用者可以拖曳調整拆單狀態表欄位順序、拖拉調整欄寬，欄位太窄時內容截斷並有 title tooltip，調整過的排列重新整理頁面後還在，且有「重設欄位」按鈕可恢復預設排列。

**Blocked by:** 05 — 表格 DnD/欄寬 composable + 套用在主表

**Status:** ready-for-agent

- [ ] 拆單狀態表欄位可用滑鼠拖曳調整順序
- [ ] 拆單狀態表欄寬可用滑鼠拖拉調整
- [ ] 拆單狀態表欄位太窄時內容截斷，滑鼠移上去可看到完整內容（title tooltip）
- [ ] 拆單狀態表調整過的排列，重新整理頁面後還在
- [ ] 拆單狀態表右上角有「重設欄位」按鈕，點擊後恢復預設欄位排列
- [ ] 拆單狀態表的 localStorage key 與主表（05）互不覆蓋
