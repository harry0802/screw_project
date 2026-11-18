# work 報工前端 KPI 紀錄（最近 12 筆）

分支：`feat/station-report-whole-station`　範圍：最近 12 筆 commit（2026-11-06 ～ 2026-11-11）

---

## 1. 割尾、割邊報工不再要求單位重（a9ddfd0｜11/11）

- **項目類型**：Bug 修復
- **核心動作**：割尾、割邊報工改為不必填單位重。
- **專業說明**：現場確認只有打頭、輾牙需要單位重；割尾（E01）與割邊（D01）同一台複合機都不填，原本擋住現場送出。站別註冊表與表單測試同步更新。
- **改了哪裡**：`stationRegistry.ts`、`stationRegistry.test.ts`、`useWorkingForm.test.ts`

## 2. 重新產生首件 API 型別（新增 lot_no 查詢參數）（0f546a3｜11/11）

- **項目類型**：技術重構
- **核心動作**：依後端 OpenAPI 重新產生 API 型別。
- **專業說明**：首件 API 新增 `lot_no` 查詢參數，前端型別由文件產生，不手寫。
- **改了哪裡**：`src/api/types.generated.ts`

## 3. 重新產生首件型別（站別改英文代碼 enum）（f2f88a8｜11/11）

- **項目類型**：技術重構
- **核心動作**：依後端更新，把站別型別改為英文代碼 enum。
- **專業說明**：對應 laravel 的站別參數改成 `heading`、`thread_rolling` 等代碼，前端型別同步，避免中文字串比對。
- **改了哪裡**：`src/api/types.generated.ts`

## 4. 重新產生首件型別（新增 station 查詢參數）（039be4d｜11/11）

- **項目類型**：技術重構
- **核心動作**：同步首件 API 的 `station` 查詢參數型別。
- **改了哪裡**：`src/api/types.generated.ts`

## 5. 重新產生首件型別（新增 station 欄位）（65edabc｜11/11）

- **項目類型**：技術重構
- **核心動作**：同步回傳內容新增的站別欄位型別。
- **專業說明**：後端回傳加上站別後，前端型別跟著更新，才能分辨同工單多站的單位重。
- **改了哪裡**：`src/api/types.generated.ts`

## 6. 重新產生首件型別（說明文字更新）（dd04e46｜11/11）

- **項目類型**：技術重構（文件）
- **核心動作**：同步 OpenAPI 說明文字的變更。
- **專業說明**：只改註解文字，行為不變；讓型別檔與後端文件一致。
- **改了哪裡**：`src/api/types.generated.ts`

## 7. gen:types 改讀本機 OpenAPI 檔（949ae1a｜11/11）

- **項目類型**：技術重構
- **核心動作**：型別產生改讀本機文件，不再連正式機。
- **專業說明**：原本產生型別會連正式機且關掉 TLS 驗證，有安全與穩定性問題。現在改讀本機 OpenAPI 檔，產生後用 prettier 排版，避免縮排造成整檔 diff；另外帶入本機已有、正式機還沒上線的 5 條路由與首件 2 條 API 型別。
- **改了哪裡**：`package.json`、`src/api/types.generated.ts`

## 8. 打頭單重改讀下限、上限（5ccbffb｜11/09）

- **項目類型**：功能開發
- **核心動作**：打頭單重檢查改為可只擋下限或只擋上限。
- **專業說明**：單重限制拆成兩項設定後，前端紅字只講超出的那一邊，避免誤導。五種語系文案與 e2e 測試同步更新。
- **改了哪裡**：`ReportModal.vue`、`src/locales/*.json`（5 種語系）、`working-unit-weight-range.e2e.js`、`CONTEXT.md`

## 9. 收掉 queryDetail 模組（bee179e｜11/06）

- **項目類型**：技術重構
- **核心動作**：移除查詢頁模組，舊網址導向 MES。
- **專業說明**：異常警示、站別日報表、目前生產、生產履歷都已搬到 MES，並用正式帳號登入。work 的查詢頁移除寫死共用帳密的登入門檻，舊書籤直接跳到 MES 報工狀態；prepare 當班報表原本借用的查詢與搜尋框，先搬進獨立元件。
- **改了哪裡**：`queryDetail` 模組整體、`BaseDatePicker.vue`、`queryClient.ts`、`CONTEXT.md`、`src/locales/*.json`

## 10. 記下查詢 API 維持免登入的決定（8b0c769｜11/06）

- **項目類型**：文件
- **核心動作**：補上報工限制、超產上限、WIP 打勾等詞條，並留下 ADR。
- **專業說明**：新增 ADR 0008，記錄 query-detail API 維持免登入是為了當班報表，之後不必重新討論。
- **改了哪裡**：`CONTEXT.md`、`docs/adr/0008-query-detail-api-stays-public-for-shift-report.md`

## 11. 已中斷分頁可匯出 Excel（4c7ef43｜11/06）

- **項目類型**：功能開發
- **核心動作**：已中斷分頁支援匯出 Excel。
- **專業說明**：匯出範圍為目前搜尋與站篩選下的全部資料，不只是畫面上的那一頁。
- **改了哪裡**：`QueryDetailAlertBoard.vue`、`useInterruptedTasksFlow.ts` 與其測試、`src/locales/*.json`

## 12. 查詢頁分頁改為「已移到 MES」告示（bd26f8e｜11/06）

- **項目類型**：技術重構
- **核心動作**：依工單/批號查詢分頁改為告示，按鈕直接前往 MES 報工狀態。
- **專業說明**：生產履歷比報工狀態多的只有「報工人員目前手上其他工作」，已補進 MES 報工狀態，不另搬一頁。告示可指定目的頁名稱，名稱不同時使用；「生產履歷」詞條改指向 MES 的「報工狀態」。
- **改了哪裡**：`QueryDetailMovedNotice.vue` 與測試、`CONTEXT.md`、`src/locales/*.json`

---

**備註**：本分支另有 3 筆同期的「查詢頁分頁改告示」commit（站別日報表、異常警示、目前生產），與第 12 筆同一套做法，未逐筆展開。
