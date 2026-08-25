# 01 — 移除工作站篩選面板，個人工作清單搬到人員卡片

**What to build:** `Prepare.vue`「進新工單」分頁的人員卡片（`#personnel`）底部，原本顯示「工作站」下拉選單（`PrepareWorkstationControls.vue`）的位置，改成顯示目前已刷卡人員底下正在進行的工作（`PrepareActiveWorkings.vue`）。原本獨立存在的「工作中」卡片區塊（`#workings`）整個移除，畫面上少一個獨立區塊。操作員刷卡後不用先透過工作站篩選，可以直接在人員卡片底部看到自己正在做的工單並點擊繼續操作。

**Blocked by:** None — can start immediately

- [x] `PrepareNewOrderZone.vue` 的 `#personnel` footer 改掛載 `PrepareActiveWorkings`（取代 `PrepareWorkstationControls`），props/emits（`workings`、`enter` → `enterWorking`）與原本 `#workings` 卡片內的 loading skeleton 行為一併搬過去
- [x] 獨立的 `#workings` 卡片區塊（含 `workingsCount` badge、`isPending` skeleton）從 `PrepareNewOrderZone.vue` 移除
- [x] `BasePrepareLayout.vue` 的 `#workings` slot 定義若因此變成沒有使用者，一併移除
- [x] `workstationRef`、`onRestoreWorkstationUI` 回呼（`() => workstationRef.value?.reset()`／`(op) => workstationRef.value?.setOperation(op)`）、`PrepareWorkstationControls` 掛載與其 `ref`、`@select`/`@start-select`/`@start-scan`/`@close-scan` 綁定從 `PrepareNewOrderZone.vue` 移除；`handleStartScan` 內 `workstationRef.value?.reset()` 呼叫一併拿掉
- [x] `PrepareScanner` 的 `:active` 判斷式中 `!workstationRef?.operationSelectOpen` 條件移除（因為 `workstationRef` 已不存在）
- [x] `PrepareWorkstationControls.vue` 元件本身、`usePrepare.ts` 裡 `currentOperation`/`getPrepare(operation)` 的選單篩選分支、`prepareStore.setOperation`/`operation` 欄位維持原樣不刪除（供未來其他頁面沿用）
- [ ] 人工驗證：刷卡後人員卡片底部顯示個人工作清單而非工作站下拉選單；點清單項目導頁至 `/working`；頁面上不再有獨立的「工作中」卡片區塊
