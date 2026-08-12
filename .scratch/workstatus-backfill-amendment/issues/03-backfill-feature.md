# 03 — 補報工功能（API + 前端 Modal）

**What to build:** 後台維護人員在 WorkStatus.vue 點擊「補報工」開啟 Modal，針對已結束但當初漏報的生產區間，手動建立一筆完整報工資料（機台、人員、起訖時間、生產數量、桶數，欄位依 `operationNumber` 動態顯示，沿用現有 works 列表欄位邏輯）；人員用工號/姓名 autocomplete 搜尋加入清單，每位人員可個別編輯進出站時間（預設帶入 Modal 起訖時間，可覆蓋）並可移除。送出後端驗證與業務規則（時間不得晚於現在、不得跟同一 Task 進行中 Work 重疊），成功後純寫歷史資料、不開新 Work，前端表格即時更新；422 時把後端訊息顯示給使用者。同一次異動在背後記錄一筆 `work_amendments`（`action=backfill`），不提供任何前端 UI 查看。

人員 autocomplete 需要的工號/姓名關鍵字搜尋端點目前不存在（現有 `QrcodeController` 只做 QR code 精確比對），本票一併新建。

**Blocked by:** 01 — 資料庫與路由基礎建設

**Status:** done（laravel@4643fd3, mes@6d306f8；人工瀏覽器驗證未執行，見下方說明）

- [x] 新建人員工號/姓名關鍵字搜尋端點（供前端 autocomplete 使用）——`PersonnelController::search`，`GET work/personnel/search?keyword=`
- [x] `WorkAmendmentController::backfill`：驗證 `task_id`（required, exists）、`start_time`/`end_time`（required date，`end_time` 須晚於 `start_time`）、生產數量/桶數/機台（nullable）、`personnel` 陣列（每筆 `user_id` required+exists，`start_time`/`end_time` nullable 時取用 Work 的起訖時間）
- [x] 業務規則：`end_time` 不得晚於 `now()`；若該 `task_id` 目前有一筆 `works.end_time IS NULL` 的進行中紀錄，`end_time` 不得晚於那筆的 `start_time`；code review 額外補上 personnel 各筆 `end_time` 須晚於 `start_time` 的檢查
- [x] DB transaction 內：insert `works`（`created_by = auth()->id()`）→ 逐筆 insert `work_personals` → insert 一筆 `work_amendments`（`action=backfill`，`new_value` 存整包 payload 的 JSON snapshot）；不連帶開新 Work
- [x] 前端補報工 Modal：欄位依 `operationNumber` 動態顯示（沿用現有邏輯）、機台沿用既有 multiselect、人員 autocomplete 新增＋清單內個別編輯進出站時間＋移除（參考 `NonconformityForm.vue` 的 push/splice 陣列模式）
- [x] 422 驗證失敗訊息顯示給使用者（不能只 `console.log`）——`error.response.data.message` 顯示於 Modal 內 `BAlert`
- [x] Feature test：成功建立 work+work_personals+一筆 work_amendments；`end_time` 晚於 now 應 422；`end_time` 晚於進行中 Work 的 start_time 應 422；未帶 token 應 401（另補 personnel 時間倒置 422 測試）
- [ ] 人工驗證：補報工送出後表格即時更新，且沒有自動多開一筆空白 Work——**未執行**：本次環境沒有跑瀏覽器對這個 mes/ 頁面做人工操作驗證，只做了 `vite build` 過關、ESLint 無新增錯誤、後端 19 個 feature test 全過。建議之後有瀏覽器環境時手動點一次補報工流程再放行上線。
