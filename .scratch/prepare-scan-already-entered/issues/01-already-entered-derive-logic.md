# 01 — 已進站判斷邏輯層（純函式 + 測試）

**What to build:** `deriveCardAction`（`work/src/modules/prepare/lib/deriveCardAction.ts`）新增一個 `already-entered` 動作類型，代表「這位（唯一在場的）員工已經在這張 task 的進行中 Work 名單裡」。同時提供一個獨立的純函式 helper，計算「目前在場員工是否恰好 1 人、且該員工已經在此 task 進行中 Work 的 Work Personal 名單裡」，重用既有 `work/src/modules/prepare/utils/joinEligibility.ts` 的 `findInProgressWork`/`deriveJoinEligibility`，不重寫比對邏輯。這張票純粹是邏輯 + 測試層，不接任何元件，不是使用者可見的行為，供 Ticket 02 直接消費。

**Blocked by:** None — can start immediately

- [x] `CardAction` union 新增 `{ type: "already-entered" }`
- [x] `CardActionContext` 新增 `isAlreadyEnteredByCurrentUser: boolean` 欄位
- [x] `deriveCardAction` 判斷順序：`hasUsers && isAlreadyEnteredByCurrentUser` 成立時回傳 `already-entered`，順序插在 `canJoin` 判斷之前（優先於 `join`/`rework-*`）
- [x] 新增獨立 helper 函式：輸入在場員工清單 + task，輸出 `isAlreadyEnteredByCurrentUser` boolean；在場人數不等於 1 時一律回傳 `false`；task 沒有進行中 Work（`findInProgressWork` 回傳 `undefined`）時回傳 `false`；在場恰好 1 人且該員工在進行中 Work 的 `deriveJoinEligibility(...).alreadyJoinedUsers` 裡時回傳 `true`
- [x] `deriveCardAction.test.ts` 擴充：涵蓋 `isAlreadyEnteredByCurrentUser: true` 時不論 `task.status`/`reworkStatus`（含一般在製與重工在製）都優先回傳 `already-entered`；`isAlreadyEnteredByCurrentUser: true` 但 `hasUsers: false` 時不回傳 `already-entered`；`isAlreadyEnteredByCurrentUser: false` 時既有 `enter`/`join`/`rework-same`/`rework-diff`/`rework-source-badge`/`complete`/`none` 案例全數維持原行為
- [x] 新 helper 的獨立單元測試：涵蓋「在場 1 人且已在名單」「在場 1 人但不在名單」「在場 0 人或大於 1 人」「task 沒有進行中 Work」四種情況

## Comments

實作時 `CardActionContext`/`CardAction` 型別擴充會強制既有唯一呼叫端 `PrepareMainTable.vue` 補上欄位才能通過型別檢查，因此該檔案有最小幅度的佔位接線（`isAlreadyEnteredByCurrentUser: false` 寫死、`CARD_ACTION_UI`/`CARD_ACTION_HANDLERS` 補上 `already-entered` 佔位項），皆標註 `// TODO: Ticket 02` 待該票補上真實邏輯與樣式，不影響現有行為。
