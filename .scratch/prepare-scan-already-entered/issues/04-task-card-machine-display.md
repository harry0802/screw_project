# 04 — 卡片顯示機台號

**What to build:** 每張 task 卡片在狀態文字旁邊顯示機台號，取自該 task 目前「進行中」Work（`end_time` 為空）的機台欄位。沒有進行中 Work、或該 Work 沒有機台號時，機台區塊整塊不渲染（不留空欄位、不顯示佔位符）。與 Ticket 01-03 的「已進站」判斷無關，可獨立平行進行。

**Blocked by:** None — can start immediately

- [x] `PrepareTaskCard.vue` 新增 `machine?: string | null` prop，緊接在既有 `statusLabel`/`statusClassName` 顯示的 status 區塊旁邊渲染
- [x] `machine` 為空（`null`/`undefined`/空字串）時整塊機台區塊 `v-if` 不渲染
- [x] `PrepareMainTable.vue` 的 `buildTaskCard` 用 `findInProgressWork(task)?.machine` 算出機台號往下傳給 `PrepareTaskCard`
- [x] 人工驗證：有進行中 Work 且該 Work 有機台號的卡片，狀態旁正確顯示機台號；沒有進行中 Work 或機台為空的卡片，機台區塊不出現，版面不留空白（環境限制未跑瀏覽器，靠 code trace 確認 `v-if="machine"` 對 null/undefined/空字串皆為 falsy）
