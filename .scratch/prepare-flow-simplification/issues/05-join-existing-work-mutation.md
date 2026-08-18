# 05 — 「加入既有工單」mutation + 串接

**What to build:** 一張拆單已經是 `IN_PROGRESS`（不論一般在製或重工在製）時，目前刷卡在場的人員可以直接點卡片「加入」，不需要重新選機台、不需要透過 QR 掃描新增人員——系統直接把目前 `hasUsers` 這批人掛進該拆單當下那筆進行中 Work 的 Work Personal 名單（詳見 [ADR-0010](../../work/docs/adr/0010-prepare-join-existing-work-bypasses-machine-and-qr.md)）。點擊後不彈出 `PrepareEntryModal.vue`，直接觸發 mutation 並導頁至 `/working`，跟一般進站/重工的完成體驗一致。

**Blocked by:** 04（需要一卡一 Task 的攤平資料與已可渲染「加入」按鈕的卡片 UI 才能串接點擊事件）

- [x] 新增 `useJoinEntryMutation`（放在 `usePrepareMutations.ts`），介面比照 `useNormalEntryMutation`（`task`/`schedule`/`machine`/`users`）：從 `task.works` 找出 `end_time` 為 `null` 的那一筆（目前進行中的 Work），對其 `id` 呼叫 `Promise.all(users.map(u => createWorkPersonal(u.id, workId, "Y")))`；不呼叫 `createWork`、不呼叫 `updateTaskStatus`
- [x] 找不到進行中 Work（防禦性情境）時中止並回報錯誤（沿用 `onError: logError` 既有模式），不建立新 Work
- [x] `onSuccess` 行為與 `useNormalEntryMutation` 一致：設定 `scheduleStore`/`taskStore`/`machineStore`、`queryClient.invalidateQueries({ queryKey: prepareKeys.all })`、導頁 `/working`；machine 直接取該筆進行中 Work 本身的 `machine` 欄位，不經使用者選擇
- [x] `PrepareNewOrderZone.vue` 串接票 03 新增的 `joinExisting` emit：點擊卡片「加入」直接觸發 `useJoinEntryMutation`，不開啟 `PrepareEntryModal`
- [x] `useJoinEntryMutation` 測試比照 `usePrepareEntry.test.ts` 既有的 MSW + `VueQueryPlugin` 測試模式（不掛載元件，直接呼叫 composable），涵蓋：正常情境（找到 `end_time === null` 的 Work，`users` 每人各呼叫一次 `createWorkPersonal`）、找不到進行中 Work 時不呼叫 `createWorkPersonal` 並回報錯誤、`onSuccess` 後正確設定三個 store 並 `invalidateQueries`
- [ ] 人工驗證：一張 `IN_PROGRESS` 拆單（含重工中的情境）點「加入」不彈窗、直接導頁到 `/working`；查無進行中 Work 的防禦情境有錯誤回報
