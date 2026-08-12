# 02 — 批號查詢

**What to build:** WorkStatus.vue 查詢區塊新增批號輸入框，與既有工單號碼輸入框並列，共用一個查詢按鈕；填哪個查哪個，兩者互不影響、可同時或分別帶值。後端 `PrepareController::index` 新增 `batch_no` 查詢參數，獨立於既有 `filter=field:value` 字串解析機制之外，比照 `QueryDetailController` 的 `->when()` 寫法（`sfb_file` join 已存在，不需改 join）。

**Blocked by:** None — can start immediately.

**Status:** ready-for-agent

- [ ] `PrepareController::index` 用 `$request->validate(['batch_no' => 'nullable|string'])` 新增驗證
- [ ] 用 `->when($batchNo, fn($q) => $q->where('sfb_file.ta_sfb001', $batchNo))` 加進既有 query chain，不修改 `filter=` 解析邏輯本身
- [ ] 前端查詢區塊新增批號輸入框，跟工單號碼並列，`batch_no` 作為獨立 query param 送出
- [ ] Feature test：帶 `batch_no` 能正確篩出對應資料，且不影響原本 `filter=sfb01:` 查詢的行為
- [ ] 人工驗證：查批號能查到正確資料，且既有工單號碼查詢方式不受影響
