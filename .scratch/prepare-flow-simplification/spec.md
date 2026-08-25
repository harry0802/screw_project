Status: ready-for-agent

# Prepare 進站流程單手化重設計

Scope: `work/src/modules/prepare`（元件、composables、lib、services 皆可能異動）。`work/src/modules/shared/lib/stationRegistry.ts` 只讀取（`STATION_CORE_NAME_MAP`），不修改。不涉及 `work/src/modules/working`、`mes/`、`laravel/` 後端。`work/CONTEXT.md`、`work/docs/adr/0010-*` 已於 grilling 階段更新完成，非本次待辦。

## Problem Statement

`Prepare.vue`「進新工單」分頁目前有兩個現場痛點：

1. `PrepareWorkstationControls.vue`（人員卡片底部的「工作站」下拉選單）選的其實是 Operation（`operation_number`/`operation_name`，如 A01/冷鍛），跟 `schedules.workstation_number` 完全無關，命名本身就在誤導人；且這個下拉選單目前是操作員篩資料的主要手段之一，佔用畫面版位卻不是現場最常用的路徑——現場真正常用的是掃工單號（`usePrepareScanner.ts` 已支援，但藏在浮動掃描按鈕裡）。
2. `PrepareMainTable.vue` 是一張十幾欄的 `BTable`（工單號、生產數量/重量、大中小桶數…），操作員要單手操作（現場常一手扶料、一手點螢幕）時，欄位太多、按鈕太小（`btn-hmi--enter`/`--rework-same`/`--rework-diff` 三顆並排），點擊精準度要求高。同時，工單如果已經有別人在做（`task.status === IN_PROGRESS`），畫面上完全不給任何動作，逼現場人力支援時要先找到本人才能處理，沒有「我也要加入做」的路徑。

## Solution

移除 `PrepareWorkstationControls.vue`（工作站/Operation 篩選面板）在本頁的顯示位置（元件與相關 composable 邏輯不刪除，僅移出本頁掛載點，供之後其他頁面使用），原本人員卡片底部空出來的版位改放「這個人底下的工作」清單——即整合既有的 `PrepareActiveWorkings.vue`（目前獨立於 `#workings` 卡片區塊），讓畫面少一個獨立區塊。

`PrepareMainTable.vue` 放棄 `BTable`，改成單欄或雙欄卡片式列表（比照 `PrepareActiveWorkings.vue` 的觸控卡片視覺語言），每張卡固定攤平成一筆「拆單（Task）」（不再是一筆 schedule 底下巢狀多筆 task 需要展開），只顯示三個關鍵欄位：**製程工序**（打頭/夾尾/輾牙等中文分類，取自 `STATION_CORE_NAME_MAP`，不顯示 A01 這類代碼）、**狀態**、**批號**（`ta_sfb001` + `task_no`，多拆單時比照 `PrepareActiveWorkings.vue` 的 `批號-task_no` 格式）。每張卡整塊可點擊，右側/卡內顯示依現有判斷邏輯（`canEnter`/`canRework`/`reworkStatus`）算出的唯一動作，判斷邏輯本身不簡化，只是把「進站/同站重工/不同站重工/重工來源徽章」四種並排按鈕收斂成一個動作。

新增「加入既有工單」動作：當一張拆單已經是 `IN_PROGRESS`（不論一般在製或重工在製），目前刷卡在場的人員可以直接點卡片「加入」，不需要重新選機台、不需要透過 QR 掃描新增人員——系統直接把目前 `hasUsers` 這批人掛進該拆單當下那筆進行中 Work 的 Work Personal 名單（詳見 [ADR-0010](../../work/docs/adr/0010-prepare-join-existing-work-bypasses-machine-and-qr.md)）。原本表格砍掉的欄位（工單號、生產數量/重量、大中小桶數）不會消失，繼續由既有的 `PrepareEntryModal.vue`（進站確認框，本身已顯示 `sfb01`/`sfb05`/`task_no`/`assigned_qty`）承接顯示，卡片與清單不重複呈現這些數字。分頁（`BasePagination`）、`sticky-header`、刷新遮罩等 table 專屬機制全部拿掉——新設計預期資料來源永遠是掃描單一工單後的窄篩選結果（通常 < 10 筆），`isStationView`（多工單同工序唯讀查閱）這個既有模式維持現狀不動，不在本次範圍內。

## User Stories

1. As a 現場操作員, I want 人員卡片底部原本「工作站」下拉選單的位置改顯示我（已刷卡人員）目前有哪些正在進行的工作, so that 我不用先透過工作站篩選，可以直接點自己正在做的工單繼續操作
2. As a 現場操作員, I want 「工作站」下拉選單從這個頁面移除, so that 版面不會被一個名字容易誤會、現場不常用的篩選工具佔掉
3. As a 現場操作員, I want 主列表每一筆只顯示製程工序、狀態、批號三個欄位, so that 我單手操作時一眼就能看懂這張卡在講什麼，不用在滿版欄位裡找重點
4. As a 現場操作員, I want 製程工序顯示中文分類（打頭/夾尾/輾牙）而不是代碼（A01）, so that 我不用記代碼對照表
5. As a 現場操作員, I want 每筆拆單各自是一張獨立的卡片, so that 我不用先展開一筆工單才能看到底下每張拆單各自的狀態與可執行動作
6. As a 現場操作員, I want 每張卡整塊可以點擊（不用精準點中一顆小按鈕）, so that 我戴手套、單手操作時也能準確觸發動作
7. As a 現場操作員, I want 每張卡在同一時間只顯示一個動作（進站／加入／同站重工／不同站重工／完工狀態）, so that 我不會在多顆按鈕裡選錯
8. As a 現場操作員, I want 一張拆單已經有人在做時，卡片顯示「加入」而不是完全沒有動作, so that 我人力支援時可以直接加入，不用先去找到本人請他幫我加
9. As a 現場操作員, I want 點「加入」不用重新選一次機台, so that 我人已經站在那台機台旁邊，不用再選一次已經很明顯的資訊
10. As a 現場操作員, I want 「加入」不需要額外掃 QR 卡, so that 我本來就已經刷卡在場（`hasUsers`），不用因為要加入別人的工單而重新走一次身份驗證
11. As a 現場操作員, I want 一張拆單正在重工中且已有人處理時，也能用同樣的「加入」動作支援, so that 重工任務不會因為單手化改版反而少了支援彈性
12. As a 現場操作員, I want 已完工的拆單只顯示狀態文字、沒有任何按鈕, so that 我不會誤觸已經結案的任務
13. As a 現場操作員, I want 重工來源（`DIFF_STATION_SOURCE`）的拆單維持唯讀徽章、不可點擊, so that 我不會誤以為這張卡可以再次操作
14. As a 現場操作員, I want 進站或加入時，工單號、生產數量/重量、大中小桶數等細節資訊仍然可以在確認框裡核對到, so that 這些數字不會因為簡化主列表而整個消失，需要核對時還是找得到
15. As a 現場操作員, I want 一張工單掃描篩選後通常筆數很少（多半個位數），畫面不需要分頁與捲動骨架, so that 整張單的拆單狀態一次看完，不用來回翻頁
16. As a QA/測試撰寫者, I want 「這張卡目前該顯示哪一個動作」的判斷邏輯拆成一個不依賴元件掛載的純函式, so that 每種狀態組合（可進站/可加入/同站重工/不同站重工/重工來源/完工/皆不可）都能被單元測試直接覆蓋，之後改動判斷規則能立刻發現行為被破壞
17. As a QA/測試撰寫者, I want 「加入既有工單」的 mutation（找出該拆單唯一一筆 `IN_PROGRESS` Work、把 `hasUsers` 批次寫入 Work Personal）比照現有 `usePrepareEntry.test.ts` 的 MSW 測試模式撰寫測試, so that 這個新流程的 API 呼叫序列與邊界情況（例如查無進行中 Work）有自動化保障

## Implementation Decisions

- **`PrepareWorkstationControls.vue` 移出本頁**：`PrepareNewOrderZone.vue` 的 `#personnel` footer 不再掛載 `PrepareWorkstationControls`；元件本身、`usePrepare.ts` 裡 `currentOperation`/`getPrepare(operation)` 的選單篩選分支、`prepareStore.setOperation`/`operation` 欄位維持原樣不刪除（供未來其他頁面沿用），只是本頁不再呼叫進入這個分支。`onRestoreWorkstationUI` 回呼、`workstationRef` 相關程式碼隨掛載點移除一併拿掉。
- **版位替換**：`PrepareNewOrderZone.vue` 的 `#personnel` footer 改掛載 `PrepareActiveWorkings.vue`（原本掛在獨立的 `#workings` 卡片區塊），`#workings` 這個獨立卡片區塊整個移除，`BasePrepareLayout.vue` 的對應 slot 若因此變成空 slot 需一併檢視是否移除該 slot 定義。`PrepareActiveWorkings` 的 props/emits（`workings`、`enter`）與行為（`enterWorking` 導頁到 `/working`）不變。
- **卡片列表元件**：`PrepareMainTable.vue` 內部從 `BTable` 改為 CSS grid／flex 卡片佈局，元件對外 props（`items`/`isPending`/`isFetching`/`hasUsers`）與既有 emits（`enter`/`sameRework`/`diffRework`）維持相容，新增 `joinExisting`（或同語意命名）emit 供父層 `PrepareNewOrderZone.vue` 呼叫新的加入 mutation。`currentPage`/`v-model:current-page` 這個 defineModel 連同 `BasePagination`、`sticky-header`、`prepare-table-guard` 遮罩一併移除；`isFetching` 狀態改用卡片列表整體的簡單 loading 覆蓋（不需要維持背景刷新資料不消失的複雜度，因為資料量已經很小）。
- **資料攤平：一筆卡片 = 一筆 Task**：現有 `pagedItems`/`transformSchedules` 是以 schedule（`PrepareItem`）為列，`processedTasks` 掛在底下；改版後改成直接把所有 schedule 底下的 `processedTasks` `flatMap` 攤平成一個陣列，每個元素即一張卡片的資料來源（需同時保留其所屬 schedule 的 `operation_number`/`ta_sfb001` 供卡片顯示）。`PrepareTaskRowDetails.vue`（原本的 row-details 多拆單展開元件）與 `show_details`/`_showDetails` 這條展開機制在本頁失去用途，移除呼叫，元件檔案本身是否整個刪除留給實作者依 grep 結果判斷（若無其他頁面引用則可刪）。
- **製程工序顯示**：卡片的「製程工序」欄位透過 `STATION_CORE_NAME_MAP[schedule.operation_number]` 轉換成中文分類（打頭/夾尾/輾牙/割邊/割尾/夾翅/滲碳熱處理/輾溝），對照表已存在於 `shared/lib/stationRegistry.ts`，本次只讀取、不新增映射規則。
- **卡片單一動作判斷（核心新邏輯，見 Testing Decisions 的 seam）**：在現有 `canEnter`/`canRework`/`reworkStatus` 的基礎上新增一個 `canJoin` 判斷欄位：`hasUsers && task.status === TASK_STATUS.IN_PROGRESS`（不再區分是否為重工——重工中同樣走 `canJoin`，`reworkStatus` 只影響「進站」時彈出的 modal 標題/mutation 分支，跟「加入」是否可用無關）。卡片動作的顯示優先序（同一時間只會有一個成立，直接依現有互斥的狀態機順序判斷即可，不需要額外優先權設計）：`canEnter` → 進站；`canJoin` → 加入；`canRework && reworkStatus === SAME_STATION` → 同站重工；`canRework && reworkStatus === DIFF_STATION_TARGET` → 不同站重工；`reworkStatus === DIFF_STATION_SOURCE` → 唯讀徽章；`status === COMPLETE` → 純狀態文字；其餘（如 `!hasUsers`）→ 無動作。
- **加入既有工單的 mutation**：新增 `useJoinEntryMutation`（放在 `usePrepareMutations.ts`），介面比照 `useNormalEntryMutation`（`task`/`schedule`/`machine`/`users`），但不呼叫 `createWork`、不呼叫 `updateTaskStatus`（狀態已經是 `IN_PROGRESS`，不用重複寫入）；改為從 `task.works` 找出 `end_time` 為 `null` 的那一筆（即目前進行中的 Work），對其 `id` 呼叫 `Promise.all(users.map(u => createWorkPersonal(u.id, workId, "Y")))`；找不到進行中 Work（理論上不該發生，但要防禦）時中止並回報錯誤，不建立新 Work。`onSuccess` 行為與 `useNormalEntryMutation` 一致（設定 schedule/task/machine store、`invalidateQueries`、導頁 `/working`）。
- **不彈窗選機台**：「加入」動作不開啟 `PrepareEntryModal.vue`，點擊卡片後直接觸發 `useJoinEntryMutation`（machine 取自該筆進行中 Work 本身的 `machine` 欄位，不經使用者選擇）。
- **既有被砍欄位的顯示位置維持不變**：`PrepareEntryModal.vue` 目前顯示的 `sfb01`/`sfb05`/`task_no`/`assigned_qty` 不變動；生產數量/重量/桶數這幾個原表格欄位若現場後續反應仍需要在某處核對，不在本次範圍內新增顯示位置（見 Out of Scope）。

## Testing Decisions

好的測試只驗證對外可觀察的行為（給定狀態組合 → 回傳的動作／API 呼叫序列），不驗證元件內部實作細節或 DOM 結構，比照 `.claude/rules/vitest-testing-principle.md`。

- **Seam（唯一新增的核心測試層級）**：把卡片動作判斷邏輯抽成一個不依賴元件掛載的純函式（例如 `deriveCardAction(task, context)`，`context` 帶 `hasUsers`/`isTargetStage`），輸入拆單狀態組合、輸出一個 discriminated union（`{ type: 'enter' } | { type: 'join' } | { type: 'rework-same' } | { type: 'rework-diff' } | { type: 'rework-source-badge' } | { type: 'none' }`）。這是本次改版風險最高、規則最多的邏輯，也是唯一需要新建的測試層級，涵蓋：
  - 各種 `TASK_STATUS` × `reworkStatus` × `hasUsers` × `isTargetStage` 組合對應到預期的動作
  - 「維持判斷功能」的既有規則（`canEnter` 六合一條件、`canRework` 三合一條件）在收斂成單一動作後行為不變
  - 新增的 `canJoin` 規則：`IN_PROGRESS` 且 `hasUsers` 時回傳 `join`，且與 `canEnter`（互斥，`canEnter` 已排除 `IN_PROGRESS`）、重工分流（`reworkStatus !== NONE` 時即使 `IN_PROGRESS` 也回傳 `join` 而非略過）正確互動
- **`useJoinEntryMutation` 測試**：比照 `usePrepareEntry.test.ts` 既有的 MSW + `VueQueryPlugin` 測試模式（不掛載元件，直接呼叫 composable），涵蓋：
  - 正常情境：`task.works` 內找到 `end_time === null` 的那一筆，對其 `id` 呼叫 `createWorkPersonal`，`users` 陣列每人各呼叫一次
  - 找不到進行中 Work 時：不呼叫 `createWorkPersonal`，回報錯誤（沿用 `onError: logError` 既有模式）
  - `onSuccess` 後正確設定 `scheduleStore`/`taskStore`/`machineStore` 並 `invalidateQueries`（沿用 `useNormalEntryMutation` 既有測試若有的驗證方式；若 `useNormalEntryMutation` 目前尚無測試，`useJoinEntryMutation` 作為本次唯一新增的 mutation 測試補上這個覆蓋即可，不需要回頭補現有 `useNormalEntryMutation` 的測試）
- **卡片列表元件（`PrepareMainTable.vue`）本身的 DOM 渲染、CSS grid 版面、觸控尺寸不列入自動化測試範圍**，改用人工驗證：掃描一張多拆單工單後，確認每張卡的製程工序/狀態/批號正確、單一動作正確對應狀態、點擊「加入」不彈窗且直接導頁到 `/working`、已完工卡片無按鈕、重工來源卡片為唯讀徽章。
- **`PrepareActiveWorkings.vue` 搬移位置不需要新增測試**：元件本身邏輯未變動，只是掛載位置從 `#workings` 改到 `#personnel` footer，屬於樣板層變動，人工驗證即可。

## Out of Scope

- `PrepareWorkstationControls.vue`／Operation 篩選面板未來要放在哪個頁面、以什麼形式重新呈現——本次只負責從 `prepare` 新進站頁移除掛載，不負責重新設計它的下一個歸屬（grilling 階段已確認「移動到開發模式用，之後再討論」）。
- `isStationView`（多工單同工序唯讀查閱模式）——維持現狀不動，不套用卡片化或任何本次的 UI 變更。
- 原表格砍掉的生產數量/重量/大中小桶數欄位，若現場後續認為 `PrepareEntryModal.vue` 承接的顯示不夠用，需要另外設計呈現位置——這次僅維持現有承接方式，不新增顯示介面。
- 「加入既有工單」支援同一拆單同時有多筆進行中 Work（不同機台平行生產）的情境——本次假設一個 Task 同時間只有一筆 `IN_PROGRESS` Work，不做選擇 Work 的 UI。若之後要開放同工單多機台平行生產，`useJoinEntryMutation` 「取唯一一筆進行中 Work」的邏輯需要重新設計成明確選擇（ADR-0010 已記錄此限制）。
- 後端 API 變更——`createWorkPersonal`、`updateTaskStatus`、`fetchWorkingsByUser` 等既有端點的參數與行為已足夠支撐本次設計，不需要新增或修改後端路由。
- `work_delete_logs`／`work_amendment_history` 等留痕機制的擴充——「加入既有工單」目前不落任何額外的異動留痕，與現有「新增人員」的留痕範圍一致（現況本來就不記錄）。

## Further Notes

- ADR-0010（`work/docs/adr/0010-prepare-join-existing-work-bypasses-machine-and-qr.md`）記錄了「加入既有工單」刻意跳過機台選擇與 QR 驗證的取捨理由，實作前建議先讀過。
- `CONTEXT.md` 已新增「加入既有工單 (Join Existing Work)」與「站 (Category)」補充說明兩個詞條，實作時若發現新的邊界情境（例如同一 Task 真的出現多筆進行中 Work），應回頭更新 ADR-0010 的 Consequences 段落，而不是默默在程式碼裡加特例分支。
- `PrepareActiveWorkings.vue` 目前的批號顯示格式（`ta_sfb001` + `-task_no`）與空狀態（`prepare.label.noActiveOrders`）可以直接沿用在卡片列表的批號欄位，維持全站一致的格式慣例。
- 本次不改動 `PrepareEntryModal.vue` 既有的機台佔用 disabled 邏輯（`isMachineOccupied`）——那條邏輯服務的是「一般進站」情境（選一台**空**機台），跟「加入」刻意選一台**已佔用**機台是兩條不同路徑，不衝突也不需要合併。
