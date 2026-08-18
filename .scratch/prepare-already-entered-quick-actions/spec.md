# prepare-already-entered-quick-actions

Status: ready-for-agent

Follow-up to `prepare-scan-already-entered`（掃描辨識「已進站」卡片、機台顯示、掃描後自動捲動任務卡列表）。這次是兩個微調：讓「已進站中」清單也跟著捲動，並讓「已進站」卡片可以直接點進報工頁。

## Problem Statement

操作員在 `prepare` 頁面掃描員工卡、再掃工單後，畫面現在只有右側「任務卡」列表會自動捲動到對應項目；左側「已進站中」清單（`PrepareActiveWorkings.vue`，顯示這批在場人員目前正在做的所有 Work）不會跟著捲動，操作員還是得自己在這份清單裡找，掃描的即時定位效果打了折扣。

另外，當掃到的工單判定為「這個人自己已經在做」（`already-entered`）時，卡片目前只顯示唯讀的「已進站」標籤、不能點——操作員如果就是想針對這筆已在做的工單直接報工（送出生產數量、關掉這筆 Work、開下一筆），得先跳出目前畫面，改去左側清單找到同一筆工單再點，多繞一層。

## Solution

1. 掃描觸發的自動捲動範圍擴大到左側「已進站中」清單：只要這次掃描結果對應到清單裡的項目，清單也會在自己的捲動容器內捲到（並置中）第一筆對應項目，跟右側任務卡同一顆訊號觸發、同時發生。
2. 「已進站」卡片改成可點擊：只要能判斷出對應的機台號，點擊後直接呼叫既有的報工導頁邏輯（`enterWorking`），跳轉到 `/working` 頁面，不跳任何確認 Dialog——效果等同直接點左側清單裡同一筆工單。判斷不出機台號的邊界情況維持不可點擊。

## User Stories

1. As an operator (現場操作員), I want the "已進站中" list to scroll to the matching work order after I scan, so that I don't have to manually hunt through a long list of active workings to find the one I just scanned.
2. As an operator, I want both the right-side task card list and the left-side "已進站中" list to reposition on the same scan, so that I get one consistent, simultaneous visual confirmation of what my scan matched.
3. As an operator, I want the list to still scroll to the first matching item when I scan the same work order repeatedly (even if nothing about the data changed), so that a repeat scan always gives me visible feedback that it registered.
4. As an operator, when multiple active workings match the same scanned batch number (same `ta_sfb001`, different machines), I want the list to scroll to the first match only, so that behaviour is predictable and consistent with how the right-side task cards already handle multiple matches.
5. As an operator, when a task card shows "已進站" (meaning I'm the sole person present and I'm already working this task), I want to be able to tap the card and go straight into the reporting screen (`/working`), so that I don't have to leave this screen and hunt for the same order in the left-side list just to report progress.
6. As an operator, I want tapping an "已進站" card to skip any confirmation dialog, so that reporting my own in-progress work is a single tap, consistent with tapping the same order in the "已進站中" list.
7. As an operator, if the system can't determine which machine my in-progress work is on, I want the "已進站" card to stay non-clickable (as it is today), so that I'm never sent into the reporting screen without a machine selected.
8. As an operator, I want the clickable "已進站" card to look and feel like the other clickable cards (hover highlight, chevron arrow), so that its interactivity is visually obvious without needing a special new visual treatment.
9. As a developer maintaining this module, I want the "first matching active working" lookup used for scroll-targeting to be a pure, independently testable function, so that its edge cases (no match, one match, multiple matches, empty/undefined match set) are locked down without needing a browser.
10. As a developer, I want the already-entered card's clickable/machine logic to reuse the same `findInProgressWork` derivation already used to render the machine badge (issue 04 of `prepare-scan-already-entered`), so that the displayed machine and the machine actually used for navigation can never disagree.
11. As a developer, I want the new "已進站 → 報工" navigation to reuse the existing `usePrepare.enterWorking` entry point (already used by `PrepareActiveWorkings`'s `@enter`), so that there is a single place that sets the schedule/task/machine store state and pushes to `/working`.

## Implementation Decisions

### 1. 左側清單同步捲動（`PrepareActiveWorkings.vue`）

- 新增 `scanSignal?: number` prop，接收與 `PrepareMainTable.vue` 相同的那顆訊號（`usePrepare.ts` 的 `scanSignal`，由 `PrepareNewOrderZone.vue` 同時往下傳給兩個元件）。
- 新增一個純函數 `findFirstMatchedWorking(workings, matchedTaSfb001s)`，回傳第一筆 `ta_sfb001` 存在於 `matchedTaSfb001s` 的 working（找不到回傳 `undefined`）。這個函數同時取代目前逐筆算 `isMatchedScan` 的邏輯的查找部分（现有逐筆 `.has()` 標色邏輯不變，只是新增這個「找第一筆」的查找）。
- 捲動時機比照 `PrepareMainTable.vue` 既有作法（`prepare-scan-already-entered` issue 03 定案的模式）：`scanSignal` 變動時，先用當下的 `workingItems` 立即嘗試捲動一次（涵蓋資料沒有變化的重複掃描）；捲動目標的 DOM 節點透過 `:ref` 依 `working` 的既有 `:key`（`work_machine`-`task_id`）索引。找到目標時對其呼叫 `scrollIntoView({ behavior: "smooth", block: "center" })`，在既有 `.working-scroll` 捲動容器內捲動（不影響整頁捲動位置）；找不到則不動作。
- 不需要額外的 `isFetching`-對齊校正：`workings` 資料來自使用者/工單掃描時同步寫入 `resources.value.workings`（`usePreparePersonnel.ts` 的 `addUserToResources`），不像 `prepareListQuery` 走 `placeholderData` 佔位查詢，資料到位與 `scanSignal` 遞增之間沒有 `prepare-scan-already-entered` issue 03 修好的那種非同步時間差問題。

### 2. 「已進站」卡片可點擊直接報工

- `CARD_ACTION_UI["already-entered"].clickable`（`lib/constants.ts`）維持型別上的靜態預設，但 `PrepareMainTable.vue` 的 `buildTaskCard` 在組出 `TaskCardViewModel.clickable` 時，對 `actionType === "already-entered"` 這個分支改成依卡片動態判斷：`Boolean(findInProgressWork(task)?.machine)`（跟卡片上顯示機台號用的同一次 `findInProgressWork` 呼叫結果，避免顯示的機台與實際導頁用的機台不一致）。找不到機台號時 `clickable` 維持 `false`，其餘 actionType 不受影響、沿用 `CARD_ACTION_UI` 既有的靜態值。
- `PrepareMainTable.vue` 新增一個 emit（例如 `enterExisting: [scheduleId: number, taskId: number, machine: string]`，命名可在實作時對齊既有 `PrepareActiveWorkings` 的 `enter` emit 簽名），`CARD_ACTION_HANDLERS.already-entered` 從目前的 no-op 改為在 `clickable` 為真時 emit 這個事件（帶上 `schedule.id`、`task.id`、`findInProgressWork(task)!.machine`）。
- `PrepareNewOrderZone.vue` 監聽這個新 emit，直接呼叫 `usePrepare().enterWorking(scheduleId, taskId, machine)`——與目前 `PrepareActiveWorkings` 的 `@enter="enterWorking"` 走同一個函式，不新增額外的 mutation 或確認流程，也不呼叫 `setOperationTag`（跟 `PrepareActiveWorkings` 現有的 `@enter` 行為完全對齊，不新增它原本沒有的行為）。
- 視覺不需要改動：`clickable: true` 已經會讓 `PrepareTaskCard.vue` 套用既有的 `task-card--clickable` class（hover 高亮、chevron 箭頭），文字仍是既有的「已進站」標籤（`CARD_ACTION_UI["already-entered"].labelKey` 不變）。

## Testing Decisions

好的測試只鎖「使用者/呼叫者拿到的承諾」，不鎖實作細節（見 `.claude/rules/vitest-testing-principle.md`）。這次唯一新增、值得獨立單元測試的是一個新的純函數：

- **新增測試**：`findFirstMatchedWorking`（新檔案，例如 `utils/findFirstMatchedWorking.ts` + `findFirstMatchedWorking.test.ts`）。涵蓋情境：
  - 多筆 workings 中有一筆 `ta_sfb001` 命中 `matchedTaSfb001s` → 回傳該筆
  - 有多筆同時命中（同批號不同機台）→ 只回傳陣列中第一筆命中的
  - 沒有任何一筆命中 → 回傳 `undefined`
  - `matchedTaSfb001s` 是空集合或 `undefined` → 回傳 `undefined`
  - Prior art：同模組已有多個「純函數 + `.test.ts`」的既有案例可參照，包括 `lib/deriveCardAction.ts` / `deriveCardAction.test.ts`（卡片動作判斷）與 `utils/joinEligibility.ts` / `joinEligibility.test.ts`（`isAlreadyEnteredByCurrentUser` 等判斷）。

- **不新增測試（維持既有慣例）**：
  - `PrepareActiveWorkings.vue` 與 `PrepareMainTable.vue` 兩者的捲動觸發（`watch` + `scrollIntoView`）與新的點擊導頁 emit 鏈路本身，都是 DOM/路由層級的整合行為，跟 `prepare-scan-already-entered` issue 03（掃描自動捲動）、issue 04（機台顯示）採同一慣例：不寫元件層測試（jsdom 對 `scrollIntoView` 只能 mock 掉，斷言不到「使用者真的看到了什麼」，屬於鎖實作細節），改採人工驗證。
  - `buildTaskCard` 內 `clickable` 的機台判斷（`Boolean(findInProgressWork(task)?.machine)`）本身只是一行布林轉換，沒有獨立分支邏輯值得抽成新的純函數；正確性由既有 `findInProgressWork`（已有 `joinEligibility.test.ts` 覆蓋）與新的人工驗證清單共同把關。

## Out of Scope

- 不改變「加入既有工單 (Join Existing Work)」（`join` actionType）的確認 Dialog 流程——這次只調整 `already-entered` 這一種 actionType 的可點擊性，`join` 維持現有的 `joinConfirmation` 確認機制不變。
- 不新增「已進站」卡片點擊後的額外視覺狀態（例如 loading spinner）；沿用既有 `clickable` 卡片樣式。
- 不處理「一個 Task 同時有多筆 `IN_PROGRESS` Work」的情境——`findInProgressWork` 目前規則就是取第一筆，這次沿用既有規則，不重新設計（見 ADR-0010 Consequences 提到的既有限制）。
- 不調整右側任務卡列表既有的掃描自動捲動邏輯（`prepare-scan-already-entered` issue 03 已完成並修過競態問題），這次只是把同一套時機訊號（`scanSignal`）也接到左側清單。

## Further Notes

- `scanSignal` 目前由 `usePrepare.ts` 維護、經 `PrepareNewOrderZone.vue` 往下傳。這次新增的左側清單訂閱，跟既有右側任務卡訂閱是兩個獨立的 `watch`，分別掛在 `PrepareActiveWorkings.vue` 與 `PrepareMainTable.vue` 各自元件內——不集中成一個共用 composable，因為兩邊的捲動容器、資料來源（`workings` vs. 卡片清單）、以及是否需要等非同步查詢穩定，都不一樣，硬併成一個共用邏輯反而會把兩種情境的差異隱藏起來。
- 「已進站」點擊後導頁到 `/working`，後續在報工頁怎麼呈現/送出，不在這次範圍內，沿用 `/working` 頁面既有邏輯。
