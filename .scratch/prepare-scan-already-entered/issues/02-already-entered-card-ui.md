# 02 — 卡片顯示「已進站」+ 不可點擊

**What to build:** 單人在場時，若剛掃的工單底下有一張 task 已經是這位員工在進行中的（Ticket 01 的判斷成立），對應卡片直接顯示「已進站」狀態、不可點擊、套用強化外框樣式（沿用既有 in-progress 狀態色，只是外框加強，不是新配色），不再提供「加入」互動。多人在場時維持現狀，走原本的「加入」流程與確認對話框。

**Blocked by:** 01

- [x] `PrepareMainTable.vue` 新增 `currentUserId?: string` prop
- [x] `usePrepare.ts`/`PrepareNewOrderZone.vue` 往下傳目前在場員工清單，恰好 1 人時把該員工 id 帶入 `currentUserId`，否則傳 `undefined`
- [x] `buildTaskCard` 用 `currentUserId` + Ticket 01 的 helper 算出 `isAlreadyEnteredByCurrentUser`，傳入 `deriveCardAction`
- [x] `CARD_ACTION_UI`（`lib/constants.ts`）新增 `already-entered` 項目：`clickable: false`、新增對應 i18n key 顯示「已進站」語意文字（非「加入」）、`className` 沿用 `IN_PROGRESS` 狀態色 class 再疊加外框強化的 modifier class
- [x] `already-entered` 卡片點擊不 emit `joinExisting`，也不開任何確認對話框
- [ ] 人工驗證：單人掃卡再掃他已在做的工單，對應卡片顯示「已進站」、不可點擊、外框強化樣式；同一位員工掃到別人的工單（非本人已進站）時卡片仍走原本 `join` 流程；兩位以上員工在場時掃同一張工單，卡片維持原本「加入」互動，不觸發「已進站」判斷

## Comments

- i18n key 重用既有 `prepare.label.entered`（五語系皆已翻好「已進站」語意），沒有另開新 key——語意與文字要求都滿足，且避免重複翻譯維護成本。
- `className` 用 `var(--color-primary)` token 直接沿用 in-progress 的顏色值，而不是疊加 `task-card__status--in-progress` 這個 class 本身；視覺結果等價（同一顏色），但實作上是「同色不同 class 依賴」。
- 不可點擊/不開對話框：`clickable: false` → `PrepareTaskCard.vue` 的按鈕 `:disabled="!clickable"`，原生 disabled button 不觸發 click，`CARD_ACTION_HANDLERS["already-entered"]` 也維持 no-op 防呆。
- 「人工驗證」這項需要實機掃描槍操作，無法在此自動完成；已在 `PrepareDevMockTable.vue` 新增情境 ⑨（`currentUserId` 對到進行中 Work 的 `work_personals`）方便之後人工用瀏覽器直接肉眼核對樣式與不可點擊狀態，但清單本身留給人工勾選。
