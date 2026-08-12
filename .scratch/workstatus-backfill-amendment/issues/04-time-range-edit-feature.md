# 04 — 改報工時間範圍功能（API + 前端 Modal）

**What to build:** works 列表每筆新增「改時間」動作，`end_time` 為 null（進行中）時停用該動作。點擊後開啟 Modal，可修正已結案報工的起訖時間（Work 層級），以及該筆 Work 底下每位人員各自的進出站時間（人員層級）。進行中的報工（不論 Work 或人員層級）一律不能改，後端拒絕（422）。每次實際變更的欄位都在背後各自記錄一筆 `work_amendments`（`action=time_range_edit`），不提供任何前端 UI 查看。

**Blocked by:** 01 — 資料庫與路由基礎建設

**Status:** ready-for-agent

- [ ] `WorkAmendmentController::updateWorkTime`：修改指定 `work` 的 `start_time`/`end_time`（nullable，至少一個）；目標 Work 的 `end_time` 若為 NULL（進行中）則 422；對每個實際變更的欄位各 insert 一筆 `work_amendments`（`target_type=work`），再更新 `works`
- [ ] `WorkAmendmentController::updateWorkPersonalTime`：邏輯同上，但業務規則檢查該 `work_personal` 所屬 `work.end_time` 是否已結案（需 join `works`），`target_type=work_personal`
- [ ] 前端「改時間」Modal：可編輯 Work 本身起訖時間，以及底下每位人員各自進出站時間；存檔後畫面更新
- [ ] 進行中報工（`end_time` 為 null）的「改時間」按鈕停用
- [ ] Feature test：對已結案紀錄成功修改並各自新增對應 work_amendments 紀錄；對進行中紀錄應 422（Work 層級與人員層級都要覆蓋）；未帶 token 應 401
- [ ] 人工驗證：改時間存檔後畫面正確更新，進行中報工的「改時間」按鈕確實停用
