# 03 — 前端：精抽工單/爐號行內編輯 UI

**What to build:** 工作紀錄表格的精抽工單、精抽爐號兩欄從純顯示改成可編輯，串接 [[02-fine-drawn-edit-backend]] 新增的 `PATCH work-amendment/work/{work}/fine-drawn` 端點。

- `#cell(fine_drawn_work_orders)` / `#cell(fine_drawn_heat_nos)` 兩個既有的顯示用 cell 模板擴充成「顯示/編輯」雙態：預設渲染 `formatFineDrawnList()` 文字 + hover 才淡入的鉛筆 icon；點擊後該儲存格內容原地換成 multiselect（`:multiple="true" :close-on-select="false"`，比照補報工 Modal 裡同名欄位的設定），不使用 Popover 或額外浮動容器——沿用機台欄「儲存格內建 multiselect + teleport 下拉」已驗證過的技術路線。
- `row.item.end_time` 為空（進行中）時不顯示鉛筆 icon、儲存格維持純文字顯示且不可點擊進入編輯，比照現有 `start_time`/`end_time` 輸入框 `:disabled` + `:title` 的處理方式給出原因提示。
- 存檔時機：點擊編輯區塊外部（含切到別欄）視為隱含確認並送出 PATCH；編輯區塊內另外提供一顆小「確認」按鈕明確送出，兩種觸發方式皆有效。
- 送出成功：呼叫既有 `refreshSchedule` 更新資料、`highlightWork` 高亮該列，跟 `setWork`/`updateWorkTime` 現有的成功回饋模式一致。
- 送出失敗（後端 422，通常是爐號不合法）：編輯區塊不關閉，錯誤訊息（`error.response?.data?.message`）就地顯示在編輯區塊內，不用 toast——跟補報工 Modal 的 `errorMessage` / `BAlert` 同一種處理邏輯。
- 不需要前端預檢（不多打一次 `available-heat-no`）——這裡只有單一 PATCH 請求，後端 422 的回應已經足夠當下回饋。

**Blocked by:** [[02-fine-drawn-edit-backend]]

**Status:** done

- [x] 已結案列的精抽工單/爐號儲存格 hover 顯示鉛筆 icon，點擊切換成 multiselect（可複選）
- [x] 進行中（`end_time` 為空）的列不顯示鉛筆 icon、無法進入編輯，有 `:title` 提示原因
- [x] 點擊編輯區塊外部會送出 PATCH（隱含確認）
- [x] 編輯區塊內「確認」按鈕可明確送出 PATCH
- [x] 送出成功後呼叫 `refreshSchedule` + `highlightWork`，儲存格切回純文字顯示
- [x] 送出 422 失敗時編輯區塊不關閉，錯誤訊息就地顯示在編輯區塊內，不觸發 toast
- [x] 精抽工單、精抽爐號兩欄各自獨立編輯，互不影響
- [x] 未新增前端預檢請求（沒有多打 `available-heat-no`）
