# 02 — 卡片動作判斷純函式 `deriveCardAction` + 單元測試

**What to build:** 一個不依賴元件掛載的純函式，輸入一筆拆單（Task）狀態與情境（`hasUsers`/`isTargetStage`），輸出「這張卡目前該顯示哪一個動作」的 discriminated union。這是收斂既有 `canEnter`/`canRework`/`reworkStatus` 四種並排按鈕成單一動作的核心規則，也是新增 `canJoin`（加入既有工單）判斷邏輯所在，之後的卡片 UI（票 03、04）與加入功能（票 05）都直接消費這個函式的回傳值，不用各自重新判斷一次。

**Blocked by:** None — can start immediately

- [x] 新增純函式（例如 `deriveCardAction(task, context)`，`context` 帶 `hasUsers`/`isTargetStage`），回傳 `{ type: 'enter' } | { type: 'join' } | { type: 'rework-same' } | { type: 'rework-diff' } | { type: 'rework-source-badge' } | { type: 'complete' } | { type: 'none' }`
- [x] 判斷優先序（互斥，依序判斷即可）：`canEnter` → `enter`；`hasUsers && status === IN_PROGRESS`（`canJoin`，不分是否重工）→ `join`；`canRework && reworkStatus === SAME_STATION` → `rework-same`；`canRework && reworkStatus === DIFF_STATION_TARGET` → `rework-diff`；`reworkStatus === DIFF_STATION_SOURCE` → `rework-source-badge`；`status === COMPLETE` → `complete`；其餘（如 `!hasUsers`）→ `none`
- [x] 既有 `canEnter` 六合一條件、`canRework` 三合一條件收斂後行為不變（覆蓋測試：逐條件翻轉驗證分支正確切換）
- [x] `canJoin` 與 `canEnter` 互斥驗證（`canEnter` 已排除 `IN_PROGRESS`，兩者不會同時成立）
- [x] `canJoin` 與重工分流的互動驗證：`IN_PROGRESS` 且 `reworkStatus !== NONE` 時仍回傳 `join`（不是被重工分流吃掉、也不是略過)
- [x] 涵蓋 `TASK_STATUS` × `reworkStatus` × `hasUsers` × `isTargetStage` 的關鍵組合矩陣（測試名稱描述意圖，不描述實作），比照 `.claude/rules/vitest-testing-principle.md`
