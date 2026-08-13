# 07 — 工作紀錄表套用 DnD/欄寬 + 移除「拆單」欄

**What to build:** 工作紀錄表套用 05 建立的 `useResizableColumns` composable，`tableKey` 需併入 `operation_number`（例如 `work-A01`、`work-default`），因為不同作業的欄位組合不同（`WORK_FIELDS_BY_OPERATION`），排列不該互相覆蓋。使用者可以拖曳調整工作紀錄表欄位順序、拖拉調整欄寬，欄位太窄時內容截斷並有 title tooltip，調整過的排列重新整理頁面後還在（依 `operation_number` 各自獨立記憶），且有「重設欄位」按鈕可恢復預設排列。

同時移除工作紀錄表的「拆單」欄：`workFieldsFor()` 移除 `includeTaskNo` 參數與相關過濾邏輯，`task_no` 一律不進入回傳的欄位陣列（不管 `workGroupsFor()` 回傳單一 flat 分組或多個 task 分組），`WORK_FIELDS_PREFIX` 常數本身移除 `task_no` 這筆定義。

**Blocked by:** 05 — 表格 DnD/欄寬 composable + 套用在主表

**Status:** ready-for-agent

- [ ] 工作紀錄表欄位可用滑鼠拖曳調整順序
- [ ] 工作紀錄表欄寬可用滑鼠拖拉調整
- [ ] 工作紀錄表欄位太窄時內容截斷，滑鼠移上去可看到完整內容（title tooltip）
- [ ] 工作紀錄表調整過的排列，重新整理頁面後還在
- [ ] 不同 `operation_number` 的工作紀錄表欄位排列各自獨立記憶，互不覆蓋（如 A01 跟其他站別）
- [ ] 工作紀錄表右上角有「重設欄位」按鈕，點擊後恢復預設欄位排列
- [ ] 工作紀錄表不再顯示「拆單」欄（不論單一拆單或多拆單分組情境）
- [ ] `workFieldsFor()` 不再接受 `includeTaskNo` 參數，呼叫端同步更新
