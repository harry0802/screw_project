Status: ready-for-agent

# Prepare 掃描已進站辨識與機台顯示

Scope: `work/src/modules/prepare`（`PrepareMainTable.vue`、`PrepareTaskCard.vue`、`deriveCardAction.ts`、`constants.ts`、`usePrepare.ts`/`usePrepareScanner.ts`/`PrepareNewOrderZone.vue` 傳遞掃描狀態的部分）。不涉及 `work/src/modules/working`、`mes/`、`laravel/` 後端，不新增/修改任何 API 端點。

## Problem Statement

現場操作員的標準動作是「先掃自己的員工卡，再掃工單」。如果剛掃的這張工單其實已經掛在這個人名下（他本來就在做，或稍早已加入過），畫面目前仍然把它當成一張可以「加入」的卡片，逼操作員再確認一次「加入」，多一道不必要的互動；而且畫面上一堆卡片時，操作員也看不出「我剛剛掃到的到底是哪一張」。

另外，卡片目前只顯示狀態文字，不顯示機台號，現場常常需要對照機台實際佔用情形，卻要跳到別的畫面才查得到。

## Solution

單人掃描情境下（目前刷卡在場的員工只有一人），若剛掃到的工單底下有一張 task 的「進行中 Work」（`end_time` 為空）已經含有這位員工的 Work Personal 紀錄，代表他已經進站在做，卡片直接顯示「已進站」狀態、不再提供「加入」互動，並套用強化外框樣式讓它從卡片堆裡跳出來。同時，只要每次掃描（不論掃人或掃工單）判定出這樣一張「已進站」卡片，就自動把畫面捲動、置中定位到那張卡片，操作員不用自己在列表裡找。

多人同時在場（一次掃了不只一位員工）的情況維持現狀，不套用上述「已進站」判斷，仍走原本的「加入」互動流程與確認對話框。

此外，每張 task 卡片新增顯示「機台」欄位，取自該 task 目前進行中 Work 的機台號，緊接在狀態文字旁邊；沒有進行中 Work 或機台號為空時，整塊機台區塊不渲染。

## User Stories

1. As a 現場操作員, I want 只在場一人時，若剛掃的工單已經是我在做的，卡片直接顯示「已進站」而不是「加入」按鈕, so that 我不用再確認一次「要不要加入」這個我早就已經在做的工單
2. As a 現場操作員, I want 「已進站」的卡片不可點擊, so that 我不會誤觸重複觸發加入動作
3. As a 現場操作員, I want 「已進站」卡片有明顯的外框強化樣式, so that 我在一堆卡片裡能立刻認出這張就是我剛掃到的那張
4. As a 現場操作員, I want 「已進站」的視覺樣式沿用原本 in-progress 的狀態色系（只是外框加強）, so that 顏色語意跟「這張工單正在進行中」保持一致，不會被誤解成新的獨立狀態
5. As a 現場操作員, I want 每次掃描（不管掃人或掃工單）只要判定出一張「已進站」卡片，畫面就自動捲動並置中到那張卡片, so that 卡片很多時我不用自己在列表裡找
6. As a 現場操作員, I want 一次掃了多個人在場時，「已進站」的自動判定與捲動都不生效，卡片維持原本「加入」流程, so that 多人支援作業時，系統不會誤判成我已經進站而擋掉正常的加入確認（多人各自的加入資格仍需要走既有確認對話框個別判斷）
7. As a 現場操作員, I want 同一張工單底下若理論上有多筆 task 都符合「已進站」條件，畫面只需要捲動定位到第一張符合的卡片就好, so that 這種少見的資料情況不會讓畫面行為變得不可預期
8. As a 現場操作員, I want 每張 task 卡片在狀態文字旁邊看到機台號, so that 我不用切到別的畫面就能核對機台佔用狀況
9. As a 現場操作員, I want 機台號取自該 task 目前「進行中」的那筆 Work（跟「已進站」判斷用同一筆資料）, so that 顯示的機台跟我現在實際在用的機台一致，不會出現舊機台紀錄的誤導
10. As a 現場操作員, I want 一張 task 目前沒有進行中 Work、或該 Work 沒有機台號時，卡片上機台區塊直接不顯示（不留空白欄位、不顯示佔位符）, so that 卡片維持乾淨，沒有機台資訊時不會多一格看起來像壞掉的空欄位
11. As a QA/測試撰寫者, I want 「已進站」的判斷邏輯掛在既有 `deriveCardAction` 這個純函式的擴充欄位上, so that 這條新規則跟其他狀態組合（`enter`/`join`/`rework-*`/`complete`/`none`）一樣可以直接用單元測試覆蓋，不需要掛載元件
12. As a QA/測試撰寫者, I want 「單人掃描 + 該員工是否已在進行中 Work 名單內」這個判斷重用既有的 `deriveJoinEligibility`（`utils/joinEligibility.ts`）而不是另外重寫一套比對邏輯, so that 「加入確認 dialog 內部的已加入判斷」跟「卡片顯示已進站」兩處規則永遠一致，不會出現兩套邏輯各自演化到不同步的情況

## Implementation Decisions

- **`deriveCardAction` 新增動作類型 `already-entered`**：`CardAction` union 新增 `{ type: "already-entered" }`；`CardActionContext` 新增欄位 `isAlreadyEnteredByCurrentUser: boolean`（呼叫端算好傳入，函式本身不碰 `PrepareUser`/`work_personals` 細節，維持既有「純函式只吃扁平欄位」的風格）。判斷順序插在 `canJoin` 之前：`hasUsers && isAlreadyEnteredByCurrentUser` 成立時直接回傳 `already-entered`，不再往下判斷 `canJoin`。
- **`isAlreadyEnteredByCurrentUser` 的計算**：只在「目前在場員工人數剛好等於 1」時才可能為 `true`；多人在場時呼叫端一律傳 `false`（等同關閉這條判斷，行為退回現狀）。計算方式重用既有 `deriveJoinEligibility(users, work, stationCode)`（`utils/joinEligibility.ts`）：取 `findInProgressWork(task)` 找出該 task 目前進行中的 Work，若存在則以 `[唯一在場員工]` 呼叫 `deriveJoinEligibility`，`alreadyJoinedUsers.length > 0` 即為 `true`；找不到進行中 Work 時視為 `false`。
- **`CARD_ACTION_UI` 新增 `already-entered` 項目**：`clickable: false`（不 emit `joinExisting`，不開任何確認對話框），`labelKey` 指向新增的 i18n key（顯示「已進站」語意文字，非「加入」），`className` 沿用 `IN_PROGRESS` 既有狀態色的 class 為基礎再疊加一個強化外框的 modifier class（不是全新配色），對應到本次的視覺需求（沿用狀態色、外框加強）。
- **`PrepareMainTable.vue` 新增 prop 接收目前唯一在場員工**：新增 `currentUserId?: string`，只有「在場員工人數恰好為 1」時父層才帶值，否則為 `undefined`；`buildTaskCard` 內用它 + `findInProgressWork`/`deriveJoinEligibility` 算出 `isAlreadyEnteredByCurrentUser` 傳進 `deriveCardAction`。
- **`PrepareMainTable.vue` 新增 prop 接收掃描觸發訊號**：新增 `scanTick?: number`（每次 `usePrepareScanner.parseScan` 被呼叫時遞增，不論解析成人員碼或工單碼），由 `usePrepare.ts` 維護、經 `PrepareNewOrderZone.vue` 往下傳。`PrepareMainTable.vue` `watch` 這個 tick，每次變動時在目前算好的卡片清單（`taskCards`/`stationGroups` 攤平後的卡片）裡找第一張 `actionType === "already-entered"` 的卡片，若存在就對其對應的 DOM 節點呼叫 `scrollIntoView({ behavior: "smooth", block: "center" })`；找不到則不動作。DOM 節點透過現有 `v-for` 卡片清單建立 `ref` 陣列（依卡片 `id` 索引）取得。
- **多重命中不特別處理**：若攤平後的卡片清單裡有超過一張 `already-entered`（正常資料不會發生），一律取陣列中第一個符合的卡片捲動，不額外排序或提示。
- **`PrepareTaskCard.vue` 新增 `machine` prop**：`machine?: string | null`，緊接在既有 `statusLabel`/`statusClassName` 顯示的 status 區塊旁邊渲染；`v-if="machine"` 整塊不渲染（不顯示佔位符）。
- **機台資料來源**：`PrepareMainTable.vue` 的 `buildTaskCard` 用同一筆 `findInProgressWork(task)` 取 `.machine` 欄位往下傳給 `PrepareTaskCard`（跟「已進站」判斷共用同一筆進行中 Work，不另外查詢）。
- **`joinEligibility.ts` 不新增/修改函式**：`deriveJoinEligibility` 與 `findInProgressWork` 均已是 exported 純函式，直接重用；不把 `isActiveInWork` 另外 export 出去，避免同一件事有兩條呼叫路徑。

## Testing Decisions

好的測試只驗證對外可觀察的行為（給定狀態組合 → 回傳值），不驗證元件內部實作或 DOM 結構，比照 `.claude/rules/vitest-testing-principle.md`；沿用既有的 `deriveCardAction.test.ts` 測試風格。

- **`deriveCardAction.test.ts` 擴充（唯一新增的核心測試層級）**：涵蓋 `isAlreadyEnteredByCurrentUser: true` 時：
  - `hasUsers: true` 且 `isAlreadyEnteredByCurrentUser: true` → 回傳 `already-entered`，且不論 `task.status`/`reworkStatus` 為何組合（含 `IN_PROGRESS` 一般在製與重工在製）都應該優先於 `join`/`rework-*` 判斷
  - `isAlreadyEnteredByCurrentUser: true` 但 `hasUsers: false`（理論上不該同時發生，但函式仍要防禦）→ 不回傳 `already-entered`
  - `isAlreadyEnteredByCurrentUser: false` 時，既有 `enter`/`join`/`rework-same`/`rework-diff`/`rework-source-badge`/`complete`/`none` 各種組合行為保持不變（既有測試案例應全數通過，不需要改寫既有斷言）
- **計算 `isAlreadyEnteredByCurrentUser` 的呼叫端邏輯**（多人在場時關閉判斷、單人在場時呼叫 `deriveJoinEligibility` 取 `alreadyJoinedUsers`）如果落在一個獨立的純函式裡（建議抽成一個小 helper，而不是直接寫在 `buildTaskCard` 內部），該 helper 也應該有對應單元測試，覆蓋：「在場人數為 1 且已在進行中 Work 名單」「在場人數為 1 但不在名單」「在場人數為 0 或大於 1」「task 沒有進行中 Work」四種情況。
- **`scrollIntoView` 自動捲動與機台顯示不列入自動化測試範圍**，改用人工驗證：
  - 掃一位員工卡，再掃他已在做的工單，確認對應卡片顯示「已進站」、不可點擊、外框強化樣式、畫面自動捲動置中到該卡片
  - 同一位員工掃到別人的工單（非本人已進站）時卡片仍走原本 `join` 流程
  - 掃兩位以上員工卡後掃同一張工單，確認不觸發「已進站」判斷、不觸發自動捲動，卡片維持原本「加入」互動
  - 有進行中 Work 且該 Work 有機台號的卡片，狀態旁正確顯示機台號；沒有進行中 Work 或機台為空的卡片，機台區塊不出現

## Out of Scope

- 多人同時在場時的「已進站」判斷與自動捲動——本次只處理在場員工恰好 1 人的情境，多人情境維持現狀（走既有 `join` 流程與確認對話框裡的 `alreadyJoinedUsers` 邏輯）。
- 同一張 task 同時存在多筆「進行中 Work」（不同機台平行生產）——沿用既有 `findInProgressWork` 只取第一筆的既有限制（ADR-0010 已記錄此限制），本次不重新設計選擇邏輯。
- `isStationView`（多工單同工序唯讀查閱模式）——維持現狀不動，不套用「已進站」判斷、機台顯示、自動捲動這幾項本次變更。
- 機台佔用狀態（例如是否顯示「這台機台被其他工單佔用」的提示）——本次只單純顯示機台號文字，不做佔用檢查或警示樣式。
- 「已進站」卡片以外的其他自動捲動情境（例如頁面首次載入、篩選切換）——本次只在掃描判定出「已進站」卡片時觸發捲動，不處理其他捲動時機。

## Further Notes

- `findInProgressWork`/`deriveJoinEligibility`（`work/src/modules/prepare/utils/joinEligibility.ts`）已是本次「已進站」判斷與機台資料來源共用的既有純函式，實作前建議先讀過現有測試 `joinEligibility.test.ts` 了解其既有涵蓋案例，避免重工既有規則。
- `ADR-0010`（`work/docs/adr/0010-prepare-join-existing-work-bypasses-machine-and-qr.md`）記錄了「加入既有工單」跳過機台選擇與 QR 驗證的既有取捨，本次「已進站」屬於再往前一步的優化（連加入確認都省略），實作時可一併確認是否需要在該 ADR 補一段記錄這個新分支，或另開一份簡短補充說明。
- `scanTick` 這個訊號命名與型別（`number` 遞增 vs 其他形式，例如改傳最近一次掃描的原始字串）留給實作者依現有 `usePrepareScanner`/`usePrepare.ts` 的既有寫法選擇最自然的整合方式，只要語意滿足「每次掃描都會變動，讓 `PrepareMainTable.vue` 能 watch 到」即可，不強制沿用本文的命名。
