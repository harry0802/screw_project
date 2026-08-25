# 02 — 統計卡片

**What to build:** 在 `WorkStatus.vue` 主表格上方新增一列統計卡片，範圍限縮到「目前查詢到的這張工單」（不是全域跨工單統計）。查詢工單成功後，卡片即時反映查詢結果裡所有 schedule 底下、所有 task 的狀態分布：

- Total（該工單全部 task 數）
- 未生產（`status === null`）
- 生產中（`status === 'P'`）
- 已中斷（`status === 'I'`）
- 已完工（`status === 'Y'`）

共 5 張卡，套用票 01 建立的狀態色 token（未生產＝中性、生產中＝主色、已中斷＝danger、已完工＝success）。不做趨勢箭頭（↑12% 之類）、不做 sparkline、不做 Target/Done 進度條——這些都需要歷史快照或目標數量資料，目前資料模型沒有，不能顯示假資料。

還沒查詢或查無資料（`resources.items.length === 0`）時不顯示這排卡片，跟現有「重設欄位」按鈕的顯示條件一致。

**Blocked by:** 01（套用其狀態色 token）

**Status:** done

- [x] 查詢一張工單後，主表格上方出現 5 張卡片，數字正確反映該工單所有 schedule 的 task 狀態分布
- [x] 5 張卡片顏色套用票 01 的狀態色 token，未生產／生產中／已中斷／已完工分別對應正確語意色
- [x] 沒有趨勢箭頭、sparkline、進度條等需要不存在資料源的元素
- [x] `resources.items.length === 0` 時卡片不顯示
- [x] 切換查詢工單、或補報工/刪除工作紀錄後數量變動，卡片數字會跟著更新（沿用現有 `refreshSchedule`/`getPrepare` 的資料流）

**Note:** computed 直接算在 `resources.value.items` 上（`refreshSchedule`/`getPrepare` 都是替換該陣列或其中元素，非 mutate class instance），所以天然響應式更新，沒有另外接事件。

樣式最終版（v2）：白底卡片＋陰影＋邊框＋右上角狀態色模糊光暈裝飾，貼近使用者提供的 mockup（`tmp/stitch_production_control_dashboard`）結構，光暈色沿用票 01 token，不用 mockup 自己的第二支藍，也沒有 mockup 的趨勢箭頭。
